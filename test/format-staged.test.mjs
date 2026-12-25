import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const formatter = fileURLToPath(new URL('../scripts/format-staged.mjs', import.meta.url));
async function fixture(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'codex-kit-format-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
  const run = (...args) =>
    spawnSync(process.execPath, [formatter, ...args], { cwd, encoding: 'utf8' });
  git('init', '-q');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'core.autocrlf', 'false');
  await writeFile(join(cwd, 'source.mjs'), 'export const value = 1;\n');
  git('add', 'source.mjs');
  git('-c', 'core.hooksPath=.git/no-hooks', 'commit', '-qm', 'Initial');
  return { cwd, git, run };
}

test('staged formatting changes only the staged source and is idempotent', async (t) => {
  const { cwd, git, run } = await fixture(t);
  await writeFile(join(cwd, 'source.mjs'), 'export const value=2\n');
  await writeFile(join(cwd, 'untouched.mjs'), 'export const other=3\n');
  git('add', 'source.mjs');
  assert.notEqual(run('--check').status, 0);
  assert.equal(run().status, 0);
  assert.equal(git('show', ':source.mjs'), 'export const value = 2;\n');
  assert.equal(await readFile(join(cwd, 'untouched.mjs'), 'utf8'), 'export const other=3\n');
  assert.equal(run('--check').status, 0);
  assert.equal(git('diff', '--cached', '--name-only'), 'source.mjs\n');
});

test('partial staged source needing formatting blocks without touching either copy', async (t) => {
  const { cwd, git, run } = await fixture(t);
  await writeFile(join(cwd, 'source.mjs'), 'export const value=2\n');
  git('add', 'source.mjs');
  const unstaged = 'export const value=3;\n';
  await writeFile(join(cwd, 'source.mjs'), unstaged);
  const outcome = run();
  assert.notEqual(outcome.status, 0);
  assert.match(outcome.stderr, /Preserved partial or concurrent changes/);
  assert.equal(git('show', ':source.mjs'), 'export const value=2\n');
  assert.equal(await readFile(join(cwd, 'source.mjs'), 'utf8'), unstaged);
});

test('invalid staged source stops before rewriting other files', async (t) => {
  const { cwd, git, run } = await fixture(t);
  await writeFile(join(cwd, 'source.mjs'), 'export const value=2\n');
  await writeFile(join(cwd, 'z-broken.mjs'), 'export let = ;\n');
  git('add', 'source.mjs', 'z-broken.mjs');
  assert.notEqual(run().status, 0);
  assert.equal(git('show', ':source.mjs'), 'export const value=2\n');
  assert.equal(await readFile(join(cwd, 'source.mjs'), 'utf8'), 'export const value=2\n');
});
