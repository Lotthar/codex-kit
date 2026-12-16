import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyGlobal, applyModelRoutingPlan, globalPlan, modelRoutingStatus } from '../src/global.mjs';
import { modelRoutingStatePath, parseModelCatalog, renderPinnedAgent, resolveModelRouting } from '../src/model-routing.mjs';

const catalog = [
  { slug: 'gpt-6.2-sol', supported_reasoning_levels: [{ effort: 'medium' }] },
  { slug: 'gpt-6.2-astra', supported_reasoning_levels: [{ effort: 'high' }] },
  { slug: 'gpt-6.1-terra', supported_reasoning_levels: [{ effort: 'medium' }] },
  { slug: 'gpt-6-luna', supported_reasoning_levels: [{ effort: 'low' }, { effort: 'medium' }] },
  { slug: 'gpt-5.6-sol', supported_reasoning_levels: [{ effort: 'high' }] },
  { slug: 'gpt-5.6-terra', supported_reasoning_levels: [{ effort: 'medium' }] },
  { slug: 'gpt-5.6-luna', supported_reasoning_levels: [{ effort: 'low' }] }
];

test('resolves current roles, older fallbacks, and unavailable catalog', () => {
  const { assets } = resolveModelRouting(catalog);
  assert.deepEqual(assets.map(({ id, model, effort }) => ({ id, model, effort })), [
    { id: 'orchestrator', model: 'gpt-6.2-sol', effort: 'medium' },
    { id: 'implementation', model: 'gpt-6.2-sol', effort: 'medium' },
    { id: 'focused', model: 'gpt-6-luna', effort: 'low' },
    { id: 'visual', model: 'gpt-6.1-terra', effort: 'medium' },
    { id: 'deep', model: 'gpt-6.2-astra', effort: 'high' },
    { id: 'mapper', model: 'gpt-6-luna', effort: 'medium' },
    { id: 'worker', model: 'gpt-6.1-terra', effort: 'medium' },
    { id: 'reviewer', model: 'gpt-6.2-sol', effort: 'medium' },
    { id: 'plan_guard', model: 'gpt-6.2-sol', effort: 'medium' },
    { id: 'clean_code', model: 'gpt-6-luna', effort: 'medium' },
    { id: 'planning_acceptance', model: 'gpt-6-luna', effort: 'medium' },
    { id: 'planning_architect', model: 'gpt-6.2-sol', effort: null },
    { id: 'planning_reviewer', model: 'gpt-6.2-astra', effort: 'high' },
    { id: 'support', model: 'gpt-6-luna', effort: 'low' },
    { id: 'escalation', model: 'gpt-6.2-astra', effort: 'high' },
    { id: 'validation', model: 'gpt-6-luna', effort: 'low' }
  ]);
  assert.match(assets.find(({ id }) => id === 'deep').content, /service_tier = "default"/);
  assert.match(assets.find(({ id }) => id === 'escalation').content, /sandbox_mode = "read-only"/);
  assert.match(assets.find(({ id }) => id === 'escalation').content, /Keep your work read-only/);

  assert.match(assets.find(({ id }) => id === 'validation').content, /name = "validation_runner"/);
  assert.match(assets.find(({ id }) => id === 'validation').content, /exact command, exit status/);
  assert.match(assets.find(({ id }) => id === 'support').content, /Do not execute a reproduction/);
  assert.match(assets.find(({ id }) => id === 'worker').content, /outside your assignment/);
  assert.match(assets.find(({ id }) => id === 'reviewer').content, /severity, path and line/);

  const legacy = resolveModelRouting(catalog.filter(({ slug }) => slug.startsWith('gpt-5.')));
  const { model, effort } = legacy.assets.find(({ id }) => id === 'orchestrator');
  assert.equal(model, 'gpt-5.6-sol');
  assert.equal(effort, null);
  assert.equal(legacy.assets.find(({ id }) => id === 'focused').model, 'gpt-5.6-luna');
  assert.ok(resolveModelRouting(null).assets.every((asset) => asset.model === null && asset.effort === null));
});

test('excludes hidden models using the runtime catalog visibility field', () => {
  const models = [
    { ...catalog[0], visibility: 'hide' },
    { ...catalog[1], visibility: 'hidden' },
    { ...catalog[2], visibility: 'list' }
  ];
  assert.deepEqual(parseModelCatalog(JSON.stringify({ models })), [models[2]]);
  assert.equal(parseModelCatalog('not JSON'), null);
});

test('provisions owned role files, preserves collisions, and is idempotent', async () => {
  const home = await mkdtemp(join(tmpdir(), 'codex-kit-routing-'));
  const routing = resolveModelRouting(catalog);
  const first = await applyModelRoutingPlan({ home, routing });
  assert.equal(first.status, 'ok');
  assert.match(await readFile(join(home, 'agents', 'codex_kit_mapper.toml'), 'utf8'), /gpt-6-luna/);
  const second = await applyModelRoutingPlan({ home, routing });
  assert.ok(second.actions.every((item) => item.state === 'unchanged'));

  const worker = join(home, 'agents', 'codex_kit_worker.toml');
  await writeFile(worker, '# User customisation\n');
  const refreshed = await applyModelRoutingPlan({ home, routing });
  assert.equal(refreshed.status, 'partial');
  assert.match(await readFile(worker, 'utf8'), /User customisation/);
});

test('global setup provisions its policy and status reports installed role state', async () => {
  const home = await mkdtemp(join(tmpdir(), 'codex-kit-routing-global-'));
  const plan = await globalPlan({ home, modelRouting: true, catalog });
  const applied = await applyGlobal(plan);
  assert.equal(applied.status, 'ok');
  const policy = await readFile(join(home, 'AGENTS.md'), 'utf8');
  assert.match(policy, /Optional model routing/);
  assert.match(policy, /fork_turns="none"/);
  assert.match(policy, /actual agent type/);
  assert.ok((await modelRoutingStatus({ home, catalog })).actions.every((item) => item.state === 'unchanged'));
  const older = await modelRoutingStatus({ home, catalog: catalog.slice(4) });
  assert.equal(older.status, 'partial');
  assert.ok(older.actions.some((item) => item.detail.includes('refresh to update')));
});

test('rejects a state target that escapes Codex home before reading it', async () => {
  const home = await mkdtemp(join(tmpdir(), 'codex-kit-routing-state-'));
  await mkdir(join(home, '.codex-kit'));
  await writeFile(modelRoutingStatePath(home), JSON.stringify({ assets: [{ target: '../outside', hash: 'x' }] }));
  await assert.rejects(() => applyModelRoutingPlan({ home, routing: resolveModelRouting(catalog) }), /Invalid model-routing state target/);
});


test('isolates nesting to the implementation profile and avoids same-model reviewer fallbacks', () => {
  const assets = resolveModelRouting(catalog).assets;
  const asset = (id) => assets.find((row) => row.id === id);
  assert.match(asset('implementation').content, /max_depth = 2/);
  assert.match(asset('orchestrator').content, /max_depth = 1/);
  for (const id of ['reviewer', 'plan_guard', 'clean_code']) {
    assert.match(asset(id).content, /sandbox_mode = "read-only"/);
    assert.match(asset(id).content, /at most one read-only/);
  }
  assert.match(asset('worker').content, /sandbox_mode = "workspace-write"/);
  assert.match(asset('support').content, /Do not spawn children/);
  const constrained = resolveModelRouting(catalog.filter(({ slug }) => slug === 'gpt-6.2-sol')).assets;
  assert.equal(constrained.find(({ id }) => id === 'worker').model, 'gpt-6.2-sol');
  assert.equal(constrained.find(({ id }) => id === 'reviewer').model, null);
  assert.equal(renderPinnedAgent('reviewer', 'gpt-6.2-sol', 'medium').model, 'gpt-6.2-sol');
});

test('planning roles are read-only leaves and fail closed when no distinct reviewer model exists', async () => {
  const current = resolveModelRouting(catalog).assets;
  const get = (assets, id) => assets.find((asset) => asset.id === id);
  const roleIds = ['mapper', 'planning_acceptance', 'planning_architect', 'planning_reviewer'];
  assert.notEqual(get(current, 'planning_architect').model, get(current, 'planning_reviewer').model);
  for (const id of roleIds) {
    assert.match(get(current, id).content, /sandbox_mode = "read-only"/);
    assert.match(get(current, id).content, /Do not spawn children/);
  }
  const onlySol = resolveModelRouting([catalog[0]]).assets;
  assert.equal(get(onlySol, 'planning_architect').model, 'gpt-6.2-sol');
  assert.equal(get(onlySol, 'planning_reviewer').model, null);
  const names = ['../workflow-skills/', '../.agents/skills/'];
  const [source, project] = await Promise.all(names.map((base) => readFile(
    new URL(base + 'plan-with-subagents/SKILL.md', import.meta.url), 'utf8'
  )));
  assert.equal(source, project);
  for (const id of roleIds) assert.ok(source.includes('codex_kit_' + id), id);
  assert.match(source, /stale review/);
  assert.match(source, /No generic substitutes/);
  assert.match(source, /review incomplete/);
});
