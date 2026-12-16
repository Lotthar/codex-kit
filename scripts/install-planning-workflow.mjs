import { lstat, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { codexHome } from '../src/global.mjs';
import { modelRoutingStatePath, parseModelCatalog, resolveModelRouting } from '../src/model-routing.mjs';
import { beginTransaction, finishTransaction, rollbackTransaction, withLock, writeTracked } from '../src/transaction.mjs';
import { isWithin } from '../src/platform.mjs';

const [mode, ...extra] = process.argv.slice(2);
if (extra.length || (mode && mode !== '--yes')) throw new Error('Use optional --yes.');
const userHome = resolve(process.env.CODEX_KIT_USER_HOME ?? homedir());
const home = resolve(codexHome());
if (!isWithin(userHome, home) || userHome === home) throw new Error('Expected Codex home within the selected user home.');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const readRegular = async (file, optional = false) => {
  const info = await lstat(file).catch((error) => {
    if (optional && error.code === 'ENOENT') return null;
    throw error;
  });
  if (!info) return null;
  if (!info.isFile()) throw new Error('Expected a regular file: ' + file);
  return readFile(file);
};
const statePath = modelRoutingStatePath(home);
const roleIds = ['planning_acceptance', 'planning_architect', 'planning_reviewer'];
const routing = spawnSync('codex', ['debug', 'models'], { encoding: 'utf8', env: { ...process.env, CODEX_HOME: home }, maxBuffer: 8 * 1024 * 1024 });
const catalog = routing.status === 0 ? parseModelCatalog(routing.stdout) : null;
if (!catalog?.length) throw new Error('Codex model catalog unavailable; no files changed.');
const resolved = resolveModelRouting(catalog).assets;
const roles = roleIds.map((id) => resolved.find((asset) => asset.id === id));
if (roles.some((role) => !role.model) || roles[1].model === roles[2].model) {
  throw new Error('Required catalog models or cross-model review unavailable; no files changed.');
}
const priorSkill = {
  'SKILL.md': '2e6094f0e11a552c4340a2dbbd8b40718c900658cd61d04472040ba4c86c8c88',
  'agents/openai.yaml': 'b9a31e552374ac17c821650dc07295c558fd95bbb76a8f47d66372fa866437eb'
};
const policyLine = '- Non-trivial planning through $plan-with-subagents requires the mapper, acceptance specialist, architect, and independent reviewer. Normal bounded work can stay direct.';
const policyAnchor = /^- Approved-plan implementation uses the four mandatory roles[^\n]*$/gm;

async function plan() {
  const state = JSON.parse((await readRegular(statePath)).toString());
  if (state.schemaVersion !== 1 || !Array.isArray(state.assets)) throw new Error('Unexpected routing ownership state.');
  const knownTargets = new Set(resolved.map((asset) => asset.target));
  const owned = new Map(state.assets.map((asset) => [asset.target, asset.hash]));
  if (owned.size !== state.assets.length || state.assets.some(({ target, hash }) => !knownTargets.has(target) || !/^[a-f0-9]{64}$/.test(hash))) {
    throw new Error('Unrecognized or duplicate routing ownership.');
  }
  const mapper = resolved.find((asset) => asset.id === 'mapper');
  const mapperBytes = await readRegular(join(home, mapper.target));
  if (owned.get(mapper.target) !== sha(mapperBytes) || !catalog.some(({ slug }) => mapperBytes.toString().includes('model = ' + JSON.stringify(slug) + '\n'))) {
    throw new Error('The existing mapper must be managed and use a visible model.');
  }
  const pending = [];
  for (const role of roles) {
    const path = join(home, role.target);
    const before = await readRegular(path, true);
    if ((before ? sha(before) : undefined) !== owned.get(role.target)) throw new Error('Unmanaged or drifted planning role: ' + role.target);
    if (owned.get(role.target) !== role.hash) pending.push([path, role.content]);
    owned.set(role.target, role.hash);
  }
  for (const [rel, oldHash] of Object.entries(priorSkill)) {
    const path = join(userHome, '.agents/skills/plan-with-subagents', rel);
    const desired = await readFile(fileURLToPath(new URL('../workflow-skills/plan-with-subagents/' + rel, import.meta.url)));
    const current = await readRegular(path);
    if (!current.equals(desired)) {
      if (sha(current) !== oldHash) throw new Error('The active planning skill has user edits: ' + rel);
      pending.push([path, desired]);
    }
  }
  const policyPath = join(home, 'AGENTS.md');
  const policy = (await readRegular(policyPath)).toString();
  if (!policy.split('\n').includes(policyLine)) {
    const hits = [...policy.matchAll(policyAnchor)];
    if (hits.length !== 1) throw new Error('Could not locate the existing managed workflow rule.');
    pending.push([policyPath, policy.replace(policyAnchor, (line) => policyLine + '\n' + line)]);
  }
  const assets = [...owned].map(([target, hash]) => ({ target, hash }));
  if (JSON.stringify(state.assets) !== JSON.stringify(assets)) pending.push([statePath, JSON.stringify({ ...state, assets }, null, 2) + '\n']);
  return pending;
}

async function run() {
  const pending = await plan();
  const summary = { mode: mode ? 'apply' : 'preview', paths: pending.map(([path]) => path), roles: roles.map(({ id, model, effort }) => ({ id, model, effort })) };
  if (!mode || !pending.length) return summary;
  const transaction = await beginTransaction(userHome, 'global');
  try {
    for (const [path, bytes] of pending) await writeTracked(transaction, path, bytes);
    return { ...summary, transactionId: (await finishTransaction(transaction)).id };
  } catch (error) {
    const receipt = await finishTransaction(transaction, 'failed');
    await rollbackTransaction(userHome, receipt.id);
    throw error;
  }
}

console.log(JSON.stringify(await (mode ? withLock(home, run) : run())));
