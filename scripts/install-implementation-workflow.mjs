import { copyFile, lstat, mkdtemp, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { applyModelRoutingPlan } from '../src/global.mjs';
import { modelRoutingStatePath, parseModelCatalog, renderPinnedAgent, resolveModelRouting } from '../src/model-routing.mjs';
import { pathHash } from '../src/transaction.mjs';
import { atomicWrite } from '../src/util.mjs';

const [mode] = process.argv.slice(2);
if (process.argv.length > 3 || (mode && mode !== '--yes')) throw new Error('Use optional --yes.');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const home = resolve(process.env.CODEX_HOME ?? join(homedir(), '.codex'));
const userAssets = resolve(process.env.CODEX_KIT_USER_HOME ?? homedir());
const roleIds = new Set(['implementation', 'worker', 'reviewer', 'plan_guard', 'clean_code']);
const catalogRun = spawnSync('codex', ['debug', 'models'], { encoding: 'utf8', env: { ...process.env, CODEX_HOME: home }, maxBuffer: 8 * 1024 * 1024 });
const catalog = catalogRun.status === 0 ? parseModelCatalog(catalogRun.stdout) : null;
if (!catalog?.length) throw new Error('The Codex model catalog was unavailable; no files changed.');
const value = (text, key) => text.match(new RegExp('^' + key + ' = "([^"]+)"$', 'm'))?.[1];

const state = JSON.parse(await readFile(modelRoutingStatePath(home), 'utf8'));
if (state.schemaVersion !== 1 || !Array.isArray(state.assets)) throw new Error('Unexpected routing state; no files changed.');
const known = resolveModelRouting(catalog).assets;
const knownByPath = new Map(known.map((asset) => [asset.target, asset]));
const owned = new Map(state.assets.map(({ target, hash }) => [target, hash]));
if (owned.size !== state.assets.length || [...owned.keys()].some(target => !knownByPath.has(target))) throw new Error('Unrecognized routing ownership; no files changed.');

const preserved = [];
const pinned = new Map();
for (const { target, hash } of state.assets) {
  const file = join(home, target);
  if (!(await lstat(file)).isFile() || await pathHash(file) !== hash) throw new Error('Routing file drift; no files changed: ' + target);
  const content = await readFile(file, 'utf8');
  const asset = knownByPath.get(target);
  if (asset.id === 'worker' || asset.id === 'reviewer') {
    const model = value(content, 'model');
    const active = catalog.find(row => row.slug === model);
    if (!active) throw new Error('Installed model is not in the visible catalog: ' + asset.id);
    const effort = value(content, 'model_reasoning_effort');
    if (effort && !active.supported_reasoning_levels?.some(row => row.effort === effort)) {
      throw new Error('Installed reasoning effort is unavailable: ' + asset.id);
    }
    pinned.set(asset.id, { model, effort });
  }
  if (!roleIds.has(asset.id)) preserved.push({ ...asset, hash, content });
}
if (pinned.size !== 2 || pinned.get('worker').model === pinned.get('reviewer').model) {
  throw new Error('Existing worker and reviewer do not have two distinct catalog models.');
}
const roles = known.filter(asset => roleIds.has(asset.id)).map(asset => {
  const pin = pinned.get(asset.id);
  return pin ? renderPinnedAgent(asset.id, pin.model, pin.effort) : asset;
});
for (const asset of roles.filter(row => !owned.has(row.target))) {
  const occupied = await lstat(join(home, asset.target)).catch(err => { if (err.code !== 'ENOENT') throw err; });
  if (occupied) throw new Error('Existing unmanaged asset; no files changed: ' + asset.target);
}
const skillRel = 'workflow-skills/implement-plan-with-subagents/SKILL.md';
const skill = await readFile(join(root, skillRel), 'utf8');
const skillPath = join(userAssets, '.agents/skills/implement-plan-with-subagents/SKILL.md');
const policyPath = join(home, 'AGENTS.md');
const originals = await Promise.all([skillPath, policyPath].map(async file => {
  if (!(await lstat(file)).isFile()) throw new Error('Expected a regular file: ' + file);
  return readFile(file,'utf8');
}));
if (!originals[0].startsWith('---\nname: implement-plan-with-subagents\n')) throw new Error('Unexpected active skill; no changes.');
const marker = '- Approved-plan implementation uses the four mandatory roles defined by $implement-plan-with-subagents.';
const policy = originals[1].includes(marker) ? originals[1] : originals[1].replace(/^- Delegate only when independently answerable work[^\n]*$/m, '$&\n' + marker + ' Only the dedicated implementation profile allows one explicitly authorized read-only leaf per required role; ordinary sessions retain one level.');
if (policy === originals[1] && !policy.includes(marker)) throw new Error('Could not find the managed delegation policy.');
const changedRoles = roles.filter(row => owned.get(row.target) !== row.hash);
const changes = [skillPath,policyPath].filter((_,index)=>[skill,policy][index] !== originals[index]);
const summary = { mode: mode ? 'apply' : 'preview', roleChanges: changedRoles.map(row => row.target), changes, models: roles.map(({id,model,effort})=>({id,model,effort})) };
if (!mode || (!changedRoles.length && !changes.length)) console.log(JSON.stringify(summary));
else {
  const backup = await mkdtemp(join(home,'.codex-kit','implementation-workflow-'));
  for (const [source,name] of [[skillPath,'SKILL.md'],[policyPath,'AGENTS.md']]) await copyFile(source,join(backup,name));
  const result = changedRoles.length ? await applyModelRoutingPlan({ home, routing:{ assets:[...preserved,...roles] } }) : { status:'ok' };
  if (result.status !== 'ok') throw new Error('Routing installation returned a conflict; inspect its transaction.');
  for (const [index,file] of [skillPath,policyPath].entries()) {
    if (!changes.includes(file)) continue;
    if (await readFile(file,'utf8') !== originals[index]) throw new Error('Concurrent change; preserved ' + file);
    await atomicWrite(file,[skill,policy][index]);
  }
  console.log(JSON.stringify({ ...summary, backup, transactionId: result.transactionId }));
}
