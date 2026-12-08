import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const script = join(root, 'scripts', 'consolidate-workflow-skills.py');
const enabled = spawnSync('python3', ['-c', 'import tomllib']).status === 0;
const shared = ['continuous-clean-code-refactor', 'debug-fix-with-subagents',
  'implement-plan-with-subagents', 'plan-with-subagents', 'qa-e2e-sweep'];
const names = [...shared, 'obsidian-project-brain', 'ruflo-orchestration'];

async function fixture(t) {
  const home = await mkdtemp(join(tmpdir(), 'skill-cutover-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const project = join(home, 'project');
  for (const name of names) {
    const src = name === shared[0] ? join(root, name) : join(root, 'workflow-skills', name);
    for (const dest of [join(project, '.agents/skills', name),
      join(home, shared.includes(name) ? '.agents/skills' : '.codex/skills', name)]) {
      await mkdir(dest, { recursive: true });
      await cp(src, dest, { recursive: true });
    }
  }
  const codex = join(home, '.codex');
  await mkdir(join(codex, '.codex-kit'));
  const playwright = join(codex, 'skills/playwright-interactive');
  await mkdir(join(playwright, 'agents'), { recursive: true });
  await writeFile(join(playwright, 'agents/openai.yaml'), 'interface:\n  display_name: "Legacy"\n');
  await writeFile(join(playwright, 'SKILL.md'), '---\nname: playwright-interactive\ndescription: legacy\n---\n# Playwright Interactive Skill\n\nOld procedure\n');
  const config = join(codex, 'config.toml');
  const original = '[features]\nhooks = true\n[skills]\ninclude_instructions = false\n';
  await writeFile(config, original);
  const invoke = (...args) => spawnSync('python3', ['-B', script, '--home', home, '--project', project, ...args], { encoding: 'utf8' });
  return { project, playwright, config, original, invoke };
}

test('skill migration previews, disables only exact project copies, and retains rollback bytes',
  { skip: !enabled }, async (t) => {
    const { project, playwright, config, original, invoke } = await fixture(t);
    const render = invoke();
    assert.equal(render.status, 0, render.stderr);
    const preview = JSON.parse(render.stdout);
    assert.equal(await readFile(config, 'utf8'), original);
    const failed = invoke('--apply', '--expected-plan', 'stale');
    assert.equal(failed.status, 1);
    assert.equal(await readFile(config, 'utf8'), original);
    const executed = invoke('--apply', '--expected-plan', preview.plan);
    assert.equal(executed.status, 0, executed.stderr);
    const { backup } = JSON.parse(executed.stdout);
    const entries = JSON.parse(await readFile(join(backup, 'restore.json'), 'utf8'));
    assert.equal(await readFile(join(backup, entries.find((e) => e.path === config).backup), 'utf8'), original);
    const updated = await readFile(config, 'utf8');
    assert.ok(updated.startsWith(original));
    assert.equal((updated.match(/\[\[skills.config\]\]/g) ?? []).length, 7);
    for (const name of names) assert.ok(updated.includes(join(project, '.agents/skills', name, 'SKILL.md')));
    assert.match(await readFile(join(playwright, 'agents/openai.yaml'), 'utf8'), /allow_implicit_invocation: false/);
    assert.deepEqual(JSON.parse(invoke().stdout).changed, []);
  });

test('skill migration refuses an existing enabled path selector without writes', { skip: !enabled }, async (t) => {
  const { project, config, original, invoke } = await fixture(t);
  const conflicted = original + `[[skills.config]]\npath = ${JSON.stringify(join(project, '.agents/skills/qa-e2e-sweep/SKILL.md'))}\nenabled = true\n`;
  await writeFile(config, conflicted);
  const result = invoke();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Conflicting explicit selector/);
  assert.equal(await readFile(config, 'utf8'), conflicted);
});
