import { readFile, lstat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { codexHome, applyModelRoutingPlan } from '../src/global.mjs';
import { modelRoutingStatePath, renderPinnedAgent, resolveModelRouting } from '../src/model-routing.mjs';
import { pathHash } from '../src/transaction.mjs';

const execute = process.argv.slice(2).includes('--yes');
if (process.argv.slice(2).some((arg) => arg !== '--yes')) throw new Error('Use CODEX_HOME and optional --yes.');
const home = resolve(codexHome());
const state = JSON.parse(await readFile(modelRoutingStatePath(home), 'utf8'));
if (state.schemaVersion !== 1 || !Array.isArray(state.assets)) throw new Error('Expected Codex Kit model routing ownership state.');
const base = resolveModelRouting(null).assets;
const owned = new Map(state.assets.map(({ target, hash }) => [target, hash]));
if (owned.size !== state.assets.length || [...owned.keys()].some((target) => !base.some((a) => a.target === target))) {
  throw new Error('Unrecognized or duplicate owned asset; review manually.');
}
const assets = [];
let validatorSelection;
for (const a of base) {
  const file = join(home, a.target);
  const isOwned = owned.has(a.target);
  const info = await lstat(file).catch((err) => { if (err.code !== 'ENOENT') throw err; });
  if (!isOwned && ['implementation', 'plan_guard', 'clean_code', 'planning_acceptance', 'planning_architect', 'planning_reviewer'].includes(a.id) && !info) continue;
  if (!isOwned && a.id === 'validation' && !info) {
    if (!validatorSelection) throw new Error('Support role must precede validation.');
    assets.push(resolveModelRouting(validatorSelection).assets.find((item) => item.id === a.id));
    continue;
  }
  if (!isOwned || !info?.isFile() || await pathHash(file) !== owned.get(a.target)) {
    throw new Error('Not a byte-matched Kit-owned file: ' + a.target);
  }
  const installed = await readFile(file, 'utf8');
  if (!a.target.startsWith('agents/')) {
    assets.push({ ...a, content: installed, hash: owned.get(a.target) });
    continue;
  }
  const value = (text, key) => text.match(new RegExp('^' + key + ' = "([^"]+)"$', 'm'))?.[1];
  const model = value(installed, 'model');
  const effort = value(installed, 'model_reasoning_effort');
  const pinned = model ? [{ slug: model, supported_reasoning_levels: effort ? [{ effort }] : [] }] : null;
  if (a.id === 'support') validatorSelection = pinned ?? [];
  const rendered = renderPinnedAgent(a.id, model, effort);
  if (value(rendered.content, 'model') !== model || value(rendered.content, 'model_reasoning_effort') !== effort) {
    throw new Error('Would change installed model or effort: ' + a.target);
  }
  assets.push(rendered);
}
const changed = assets.filter((asset) => asset.hash !== owned.get(asset.target)).map((asset) => asset.target);
if (!execute || !changed.length) {
  console.log(JSON.stringify({ mode: execute ? 'unchanged' : 'preview', changed }));
} else {
  const result = await applyModelRoutingPlan({ home, routing: { assets } });
  console.log(JSON.stringify({ status: result.status, changed, transactionId: result.transactionId }));
  if (result.status !== 'ok') process.exitCode = 1;
}
