import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/retire-legacy-clean-code-hooks.py', import.meta.url));
const python = spawnSync('python3', ['--version']).status === 0;
const legacy = (stem, statusMessage, matcher) => ({
  ...(matcher && { matcher }),
  hooks: [{ type: 'command', command: 'python3 ~/.codex/hooks/clean_code_' + stem + '.py', timeout: 10, statusMessage }],
});
const unrelated = { hooks: [{ type: 'command', command: 'other-hook' }] };
const fixture = () => ({
  description: 'Keep this metadata',
  hooks: {
    SessionStart: [legacy('session_start', 'Loading clean-code repo patterns', 'startup|resume')],
    SubagentStart: [legacy('subagent_start', 'Passing clean-code context to subagent')],
    PreToolUse: [legacy('pre_edit_context', 'Checking clean-code edit context', 'apply_patch|Edit|Write')],
    Stop: [unrelated, legacy('stop_continue', 'Checking clean-code completion state')],
    UserPromptSubmit: [unrelated],
  },
});
async function setup(t, config) {
  const home = await mkdtemp(join(tmpdir(), 'codex-legacy-hooks-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const path = join(home, 'hooks.json');
  const contents = JSON.stringify(config);
  await writeFile(path, contents);
  const run = (...args) => spawnSync('python3', ['-B', script, '--home', home, ...args], { encoding: 'utf8' });
  return { home, path, contents, run };
}

test('legacy retirement previews, backs up exact bytes, preserves unrelated hooks, and is repeatable',
  { skip: !python }, async (t) => {
    const { path, contents, run } = await setup(t, fixture());
    const events = ['SessionStart', 'SubagentStart', 'PreToolUse', 'Stop'];
    const preview = run();
    assert.equal(preview.status, 0, preview.stderr);
    assert.deepEqual(JSON.parse(preview.stdout).removed, events);
    assert.equal(await readFile(path, 'utf8'), contents);
    const applied = run('--apply');
    assert.equal(applied.status, 0, applied.stderr);
    assert.deepEqual(JSON.parse(applied.stdout).removed, events);
    assert.equal(await readFile(JSON.parse(applied.stdout).backup, 'utf8'), contents);
    assert.deepEqual(JSON.parse(await readFile(path, 'utf8')),
      { description: 'Keep this metadata', hooks: { Stop: [unrelated], UserPromptSubmit: [unrelated] } });
    assert.deepEqual(JSON.parse(run('--apply').stdout).removed, []);
  });

for (const [label, change] of [
  ['a customized registration', config => { config.hooks.Stop[1].hooks[0].timeout = 99; }],
  ['duplicate registrations', config => { config.hooks.Stop.push(config.hooks.Stop[1]); }],
  ['a following group whose Codex trust index would move', config => { config.hooks.Stop.push(unrelated); }],
  ['invalid hook groups', config => { config.hooks.Stop = {}; }],
]) {
  test('legacy retirement declines ' + label + ' and changes no bytes', { skip: !python }, async (t) => {
    const config = fixture();
    change(config);
    const { path, contents, run } = await setup(t, config);
    assert.equal(run('--apply').status, 1);
    assert.equal(await readFile(path, 'utf8'), contents);
  });
}

test('legacy retirement declines to replace a symlink', { skip: !python || process.platform === 'win32' }, async (t) => {
  const { home, path, contents, run } = await setup(t, fixture());
  const target = join(home, 'target.json');
  await writeFile(target, contents);
  await rm(path);
  await symlink(target, path);
  assert.equal(run('--apply').status, 1);
  assert.equal(await readFile(target, 'utf8'), contents);
});
