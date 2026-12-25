import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  applyProject,
  initProject,
  modifyProject,
  projectDiff,
  projectPlan,
  rollbackProject
} from '../src/project.mjs';
import { pathHash } from '../src/transaction.mjs';
import { run } from '../src/util.mjs';

const home = await mkdtemp(join(tmpdir(), 'codex-kit-test-home-'));
const sharedSkills = join(home, '.agents', 'skills');
const previousEnv = Object.fromEntries(
  ['HOME', 'USERPROFILE', 'CODEX_HOME'].map((key) => [key, process.env[key]])
);
process.env.HOME = home;
process.env.USERPROFILE = home;
process.env.CODEX_HOME = join(home, '.codex');
test.after(async () => {
  for (const [key, value] of Object.entries(previousEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await rm(home, { recursive: true, force: true });
});
const isolated = {
  home: process.env.CODEX_HOME,
  sharedSkills,
  inventory: async () => ({ skills: [], errors: [] })
};

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'codex-kit-project-'));
  assert.equal(run('git', ['-C', root, 'init']).status, 0);
  await writeFile(join(root, 'package.json'), '{}');
  await writeFile(join(root, 'AGENTS.md'), '# Human rules\n\nAfter stays.\n');
  return root;
}

test('project plan previews, applies idempotently, and rolls back', async () => {
  const root = await fixture();
  const preview = await initProject({ ...isolated, root });
  assert.equal(preview.actions[1].state, 'planned');
  const applied = await initProject({ ...isolated, root, execute: true });
  assert.equal(applied.status, 'ok');
  const agents = await readFile(join(root, 'AGENTS.md'), 'utf8');
  assert.match(agents, /# Human rules/);
  assert.match(agents, /After stays/);
  assert.equal(
    (await import('node:fs')).existsSync(
      join(root, '.agents', 'skills', 'prompt-enhancer', 'SKILL.md')
    ),
    true
  );
  assert.equal(
    (await import('node:fs')).existsSync(
      join(root, '.agents', 'skills', 'plan-with-subagents', 'SKILL.md')
    ),
    true
  );
  assert.equal(
    (await import('node:fs')).existsSync(
      join(root, '.agents', 'skills', 'implement-plan-with-subagents', 'SKILL.md')
    ),
    true
  );
  assert.equal(
    (await import('node:fs')).existsSync(join(root, 'tools', 'promptx', 'promptx.mjs')),
    true
  );
  const diff = await projectDiff(await projectPlan({ ...isolated, root }));
  assert.ok(typeof diff.diff === 'string');
  await rollbackProject(root, applied.transactionId);
  assert.equal(await readFile(join(root, 'AGENTS.md'), 'utf8'), '# Human rules\n\nAfter stays.\n');
  assert.equal(
    (await import('node:fs')).existsSync(join(root, '.agents', 'skills', 'plan-with-subagents')),
    false
  );
});

test('preserves a colliding user-owned skill', async () => {
  const root = await fixture();
  const skill = join(root, '.agents', 'skills', 'plan-with-subagents', 'SKILL.md');
  await mkdir(join(root, '.agents', 'skills', 'plan-with-subagents'), { recursive: true });
  await writeFile(skill, '# User-owned workflow\n');
  const result = await initProject({ ...isolated, root, execute: true });
  assert.equal(result.status, 'partial');
  assert.match(
    result.actions.find((item) => item.label.includes('plan-with-subagents'))?.state ?? '',
    /conflict/
  );
  assert.equal(await readFile(skill, 'utf8'), '# User-owned workflow\n');
});

test('always recommends Graphify and uses complexity only for emphasis', async () => {
  const root = await fixture();
  const plan = await projectPlan({ ...isolated, root });
  const recommendation = plan.actions.find((item) => item.label === 'use Graphify');
  assert.equal(recommendation.state, 'recommended');
  assert.match(recommendation.detail, /recommended/);
});

test('removes only unmodified assets owned by a deselected component', async () => {
  const root = await fixture();
  await initProject({ ...isolated, root, execute: true });
  const planSkill = join(root, '.agents', 'skills', 'plan-with-subagents');
  const implementationSkill = join(
    root,
    '.agents',
    'skills',
    'implement-plan-with-subagents',
    'SKILL.md'
  );
  await writeFile(implementationSkill, '# User customization\n');
  const removed = await modifyProject({
    root,
    home: isolated.home,
    component: 'workflow-skills',
    remove: true,
    execute: true
  });
  assert.equal(removed.status, 'partial');
  assert.equal((await import('node:fs')).existsSync(planSkill), false);
  assert.equal(await readFile(implementationSkill, 'utf8'), '# User customization\n');
});

test('re-enables a previously excluded component', async () => {
  const root = await fixture();
  await initProject({ ...isolated, root, execute: true });
  await modifyProject({
    root,
    home: isolated.home,
    component: 'workflow-skills',
    remove: true,
    execute: true
  });
  const added = await modifyProject({ root, home: isolated.home, component: 'workflow-skills' });
  assert.equal(added.components.includes('workflow-skills'), true);
  assert.equal(added.config.components.exclude.includes('workflow-skills'), false);
});

test('tracks and removes the optional Graphify adapter with its component', async () => {
  const root = await fixture();
  const initial = await projectPlan({ ...isolated, root });
  initial.config.tools.graphify.install = true;
  await applyProject(await projectPlan({ ...isolated, root, requestedConfig: initial.config }));
  const adapter = join(root, '.codex-kit', 'tools', 'setup-graphify-codex.mjs');
  assert.equal((await import('node:fs')).existsSync(adapter), true);
  const removed = await modifyProject({
    root,
    home: isolated.home,
    component: 'graphify',
    remove: true,
    execute: true
  });
  assert.equal(removed.config.tools.graphify.install, false);
  assert.equal((await import('node:fs')).existsSync(adapter), false);
});

test('upgrades an unchanged Kit-owned skill while preserving ownership', async () => {
  const root = await fixture();
  await initProject({ ...isolated, root, execute: true });
  const stateFile = join(root, '.codex-kit', 'state.json');
  const state = JSON.parse(await readFile(stateFile, 'utf8'));
  const target = '.agents/skills/plan-with-subagents';
  const destination = join(root, target);
  await writeFile(join(destination, 'SKILL.md'), '# Simulated older bundled version\n');
  state.assets.find((asset) => asset.target === target).hash = await pathHash(destination);
  await writeFile(stateFile, `${JSON.stringify(state, null, 2)}\n`);
  const refreshed = await applyProject(await projectPlan({ ...isolated, root }));
  assert.equal(refreshed.status, 'ok');
  assert.match(
    await readFile(join(destination, 'SKILL.md'), 'utf8'),
    /^---\r?\nname: plan-with-subagents/m
  );
});

test('project commands require Git', async () => {
  const root = await mkdtemp(join(tmpdir(), 'codex-kit-no-git-'));
  await assert.rejects(() => initProject({ ...isolated, root }), /Git repository/);
});

test('personal preset provisions a portable Obsidian brain key and skill', async () => {
  const root = await fixture();
  assert.equal(
    run('git', ['-C', root, 'remote', 'add', 'origin', 'git@github.com:Example/Portable-Brain.git'])
      .status,
    0
  );
  const preview = await projectPlan({ ...isolated, root, preset: 'personal' });
  assert.equal(preview.components.includes('obsidian-brain'), true);
  assert.match(preview.config.tools.obsidian.projectKey, /^portable-brain-[a-f0-9]{10}$/);
  const applied = await applyProject(preview);
  assert.equal(applied.status, 'ok');
  const skill = await readFile(
    join(root, '.agents', 'skills', 'obsidian-project-brain', 'SKILL.md'),
    'utf8'
  );
  assert.match(skill, /Before the final response on every validated non-trivial task/);
  assert.match(skill, /remembered: true/);
  const refreshed = await projectPlan({ ...isolated, root, preset: 'developer' });
  assert.equal(
    refreshed.config.tools.obsidian.projectKey,
    preview.config.tools.obsidian.projectKey
  );
});

test('empty repository previews a pending brain namespace and allocates it once on apply', async () => {
  const root = await fixture();
  const first = await projectPlan({ ...isolated, root, preset: 'personal' });
  const second = await projectPlan({ ...isolated, root, preset: 'personal' });
  assert.equal(first.config.tools.obsidian.projectKey, undefined);
  assert.equal(second.config.tools.obsidian.projectKey, undefined);
  const applied = await applyProject(first);
  assert.match(applied.config.tools.obsidian.projectKey, /^[a-z0-9-]+-[a-f0-9]{10}$/);
  const refreshed = await projectPlan({ ...isolated, root, preset: 'personal' });
  assert.equal(
    refreshed.config.tools.obsidian.projectKey,
    applied.config.tools.obsidian.projectKey
  );
});

test('project setup prefers a verified enabled user skill without deleting existing copies', async () => {
  const root = await fixture();
  const sharedSkills = await mkdtemp(join(tmpdir(), 'codex-kit-shared-'));
  const home = await mkdtemp(join(tmpdir(), 'codex-kit-home-'));
  const portable = { root, sharedSkills, home };
  const plan = await projectPlan(portable);
  const asset = plan.assets.find(({ target }) => target === '.agents/skills/plan-with-subagents');
  const local = join(root, asset.target, 'SKILL.md');
  const user = join(sharedSkills, 'plan-with-subagents');
  const entry = join(user, 'SKILL.md');
  const { cp, stat, access, rm } = await import('node:fs/promises');
  await applyProject(plan);
  await cp(new URL('../workflow-skills/plan-with-subagents/', import.meta.url), user, {
    recursive: true
  });
  const scope = {
    ...portable,
    inventory: async () => ({
      skills: [{ name: 'plan-with-subagents', path: entry, scope: 'user', enabled: true }],
      errors: []
    })
  };
  const preferred = await projectPlan(scope);
  assert.equal(
    preferred.skillPlacements.find(({ target }) => target === asset.target).state,
    'skipped'
  );
  const old = await readFile(local, 'utf8');
  await applyProject(preferred);
  assert.equal(await readFile(local, 'utf8'), old);
  const receipt = JSON.parse(await readFile(join(root, '.codex-kit', 'state.json'), 'utf8'));
  assert.ok(receipt.assets.some(({ target }) => target === asset.target));
  // Model an approved removal inside this disposable test fixture, then refresh.
  await rm(join(root, asset.target), { recursive: true });
  await applyProject(await projectPlan(scope));
  await assert.rejects(stat(local), /ENOENT/);
  const current = await projectPlan(scope);
  await writeFile(entry, '# User customization\n');
  await assert.rejects(() => applyProject(current), /Canonical user skill changed since preview/);
  const drifted = await projectPlan(scope);
  assert.equal(
    drifted.skillPlacements.find(({ target }) => target === asset.target).state,
    'warning'
  );
  await applyProject(drifted);
  await assert.rejects(access(local), /ENOENT/);
  const disabled = await projectPlan({
    ...scope,
    inventory: async () => ({
      skills: [{ name: 'plan-with-subagents', path: entry, scope: 'user', enabled: false }],
      errors: []
    })
  });
  assert.equal(
    disabled.skillPlacements.some(({ target }) => target === asset.target),
    false
  );
  await applyProject(disabled);
  assert.match(await readFile(local, 'utf8'), /name: plan-with-subagents/);
});

test('unavailable native discovery does not add or erase a candidate mirror', async () => {
  const root = await fixture();
  const sharedSkills = await mkdtemp(join(tmpdir(), 'codex-kit-shared-'));
  const home = await mkdtemp(join(tmpdir(), 'codex-kit-home-'));
  const dir = join(sharedSkills, 'plan-with-subagents');
  await mkdir(dir);
  await writeFile(join(dir, 'SKILL.md'), '# Existing user copy\n');
  const plan = await projectPlan({
    ...isolated,
    root,
    sharedSkills,
    home,
    inventory: async () => {
      throw new Error('Native inventory unavailable.');
    }
  });
  assert.equal(
    plan.skillPlacements.find(({ target }) => target.endsWith('/plan-with-subagents')).state,
    'warning'
  );
  await applyProject(plan);
  await assert.rejects(
    readFile(join(root, '.agents/skills/plan-with-subagents/SKILL.md')),
    /ENOENT/
  );
});
