import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { installModelHook } from '../src/model-hook.mjs';
import { promptHookOutput, promptRoute } from '../src/prompt-routing.mjs';

test('routes clear prompts and keeps ambiguous or compound work on the default', () => {
  for (const [prompt, route] of [
    ['Summarize the test logs', 'focused'],
    ['Could you please summarize the test logs?', 'focused'],
    ['Compare screenshots for layout regressions', 'visual'],
    ['Investigate a cross-service race condition', 'deep'],
    ['Review the architecture and accessibility tradeoffs', 'deep'],
    ['Implement pagination', 'orchestrator'],
    ['Sažmi rezultate testova', 'focused'],
    ['Molim te pregledaj layout', 'visual'],
    ['Istraži gubitak podataka', 'deep'],
    ['Check the layout and deploy', 'orchestrator'],
    ['Check the layout; deploy', 'orchestrator'],
    ['Verify layout, then please publish', 'orchestrator'],
    ['Investigate a race condition and push the fix', 'orchestrator'],
    ['Check the layout\nDeploy it', 'orchestrator'],
    ['Check the layout, not accessibility', 'orchestrator'],
    ['Pregledaj raspored i objavi', 'orchestrator'],
    ['Provjeri raspored, pa pokreni testove', 'orchestrator'],
    ['Pregledaj raspored, ali nemoj objaviti', 'orchestrator'],
    ['Sažmi rezultate\nUkloni stare fajlove', 'orchestrator'],
    ['Sažmi rezultate i troškove', 'focused'],
    ['Summarize failures and fix the underlying bug', 'orchestrator'],
    ['Summarize failures\nImplement the fix', 'orchestrator'],
    ['Summarize ' + 'a'.repeat(420) + ' and fix the failures', 'orchestrator']
  ]) assert.equal(promptRoute(prompt), route, prompt);
});

test('hook emits bounded fixed context and ignores malformed or routine inputs', () => {
  assert.equal(promptHookOutput({ prompt: 'Analyze the repo' }), undefined);
  const hook = (prompt) => promptHookOutput({ hook_event_name: 'UserPromptSubmit', prompt });
  assert.equal(hook(null), undefined);
  assert.equal(hook('Implement pagination'), undefined);
  const output = hook('Diagnose a race condition in SECRET_MARKER');
  assert.match(output.hookSpecificOutput.additionalContext, /codex_kit_escalation/);
  assert.doesNotMatch(JSON.stringify(output), /SECRET_MARKER/);
});

test('workflow coaching nudges only recognizably mismatched requests in English and BCMS', () => {
  const hook = (prompt, options = {}) => promptHookOutput({ hook_event_name: 'UserPromptSubmit', prompt, ...options });
  const examples = [
    ['Help me decide how to implement TV discovery', '/plan'],
    ['Pomozi mi da odlučim kako da implementiram otkrivanje TV uređaja', '/plan'],
    ['Keep fixing the flaky test until the focused tests pass', '/goal'],
    ['Nastavi da popravljaš build dok svi testovi ne prođu', '/goal'],
    ['Check publication status every morning', 'scheduled task'],
    ['Provjeri status objave svako jutro', 'scheduled task'],
    ['Use four subagents to fix one typo', 'one agent'],
    ['Koristi 4 subagenta da ispraviš jednu grešku u kucanju', 'one agent']
  ];
  for (const [prompt, expected] of examples) {
    const result = hook(prompt);
    assert.ok(result, prompt);
    assert.deepEqual(Object.keys(result), ['hookSpecificOutput']);
    assert.deepEqual(Object.keys(result.hookSpecificOutput), ['hookEventName', 'additionalContext']);
    const hint = result.hookSpecificOutput.additionalContext;
    assert.ok(hint.includes(expected), prompt);
    assert.ok(hint.length < 700);
    assert.match(hint, /use the suggested workflow or proceed as requested/);
    assert.match(hint, /End the turn and wait for their explicit answer/);
    assert.match(hint, /do not call tools, inspect files, delegate, draft a plan/);
    assert.ok(!hint.includes(prompt));
  }
});

test('workflow coaching is quiet on ambiguous, explicit, risky and ordinary prompts', () => {
  const hook = (prompt, options = {}) => promptHookOutput({ hook_event_name: 'UserPromptSubmit', prompt, ...options });
  for (const prompt of [
    'Fix one typo in README.md',
    'Implement the approved plan',
    'Help me decide how to implement TV discovery. Planning only.',
    'Proceed as requested',
    'Use Plan',
    'Use the suggested workflow',
    'Continue',
    'Keep fixing the app until it feels better',
    'Check what the daily job found this morning',
    'Check the volume every few seconds in this unit test',
    'Help me decide what to have for dinner',
    'Help me decide how to choose an appliance',
    'Help me decide how to implement TV discovery and push it',
    'Help me decide how to implement TV discovery, no workflow tips',
    'Check publication status every morning without a schedule',
    'Check publication status every morning. Then publish it.',
    '"Use four subagents to fix one typo"',
    '> Help me decide how to implement TV discovery',
    'Use four subagents to fix one typo\nExample only',
    '/plan Implement TV discovery',
    '/goal Keep fixing the flaky test until the focused tests pass',
    'Check publication status every morning using $release-check',
    'What does /goal do?',
    'For example, use four subagents to fix one typo',
    '`Check publication status every morning`'
  ]) assert.equal(hook(prompt), undefined, prompt);
  assert.equal(hook('Help me decide how to implement TV discovery', { permission_mode: 'plan' }), undefined);
});

test('installer previews, preserves other hooks, and installs the same handler only once', async (t) => {
  const home = await mkdtemp(join(tmpdir(), "codex kit's hook-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const path = join(home, 'hooks.json');
  const original = { description: 'Local hooks', hooks: {
    UserPromptSubmit: [{ hooks: [{ type: 'command', command: 'existing' }] }],
    Stop: [{ hooks: [{ type: 'command', command: 'stop' }] }]
  } };
  await writeFile(path, JSON.stringify(original));
  assert.equal((await installModelHook({ home })).actions[0].state, 'planned');
  assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), original);

  assert.equal((await installModelHook({ home, execute: true })).actions[0].state, 'changed');
  const updated = JSON.parse(await readFile(path, 'utf8'));
  assert.equal(updated.description, original.description);
  assert.deepEqual(updated.hooks.Stop, original.hooks.Stop);
  assert.deepEqual(updated.hooks.UserPromptSubmit[0], original.hooks.UserPromptSubmit[0]);
  const handler = updated.hooks.UserPromptSubmit[1].hooks[0];
  if (process.platform !== 'win32') {
    const output = execFileSync('/bin/sh', ['-c', handler.command], {
      input: JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'Summarize the logs' }),
      encoding: 'utf8'
    });
    assert.match(JSON.parse(output).hookSpecificOutput.additionalContext, /codex_kit_support/);
    assert.equal(execFileSync('/bin/sh', ['-c', handler.command], { input: 'invalid', encoding: 'utf8' }), '');
  }
  assert.equal((await installModelHook({ home, execute: true })).actions[0].state, 'unchanged');

  handler.command = 'customized';
  await writeFile(path, JSON.stringify(updated));
  await assert.rejects(installModelHook({ home, execute: true }), /existing hook uses/);
  assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), updated);
});

test('the launcher forwards the selected profile and original prompt to Codex', { skip: process.platform === 'win32' }, async (t) => {
  const home = await mkdtemp(join(tmpdir(), 'codex-kit-launch-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  await writeFile(join(home, 'codex-kit-focused.config.toml'), 'model = "gpt-6-luna"\n');
  await writeFile(join(home, 'codex'), '#!/bin/sh\nprintf "%s\\n" "$CODEX_HOME" "$@"\n', { mode: 0o700 });
  const bin = fileURLToPath(new URL('../bin/codex-kit.mjs', import.meta.url));
  const prompt = 'Summarize the literal $(printf unsafe)';
  const stdout = execFileSync(process.execPath, [bin, 'models', 'run', '--home', home, '--', prompt], {
    env: { ...process.env, PATH: home + ':' + process.env.PATH },
    encoding: 'utf8'
  });
  assert.deepEqual(stdout.trimEnd().split('\n'), [home, '--profile', 'codex-kit-focused', '--', prompt]);
});
