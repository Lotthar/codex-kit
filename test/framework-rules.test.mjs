import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const script = fileURLToPath(
  new URL('../continuous-clean-code-refactor/scripts/inspect_framework_rules.py', import.meta.url)
);
const hasPython = spawnSync('python3', ['-c', 'import pathlib']).status === 0;
const options = { skip: !hasPython };

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'framework-rules-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, '.git'));
  const put = async (path, value) => {
    const absolute = join(root, path);
    await mkdir(join(absolute, '..'), { recursive: true });
    await writeFile(absolute, typeof value === 'string' ? value : JSON.stringify(value));
  };
  const run = (...args) =>
    spawnSync('python3', ['-B', script, ...args], { cwd: root, encoding: 'utf8' });
  const inspect = (...args) => {
    const response = run(...args);
    assert.equal(response.status, 0, response.stderr);
    return JSON.parse(response.stdout);
  };
  const packageData = {
    type: 'module',
    engines: { node: '>=20' },
    dependencies: { react: '^19.0.0' }
  };
  const lock = {
    lockfileVersion: 3,
    packages: {
      '': packageData,
      'node_modules/react': { version: '19.3.1' }
    }
  };
  await put('package.json', packageData);
  await put('package-lock.json', lock);
  await put('tsconfig.json', { compilerOptions: { strict: true } });
  await put('AGENTS.md', '# Repo instructions\n');
  return { root, put, run, inspect, packageData, lock };
}

const ruleDoc = (hash, extra = '') =>
  `# Project rules\nStack fingerprint: ${hash}\nReviewed: 2026-12-21\n\n## Design rationale\nKeep existing functional boundaries; introduce a port only at I/O.\n\n### RULE-1 — check\n${extra}\n`;

test(
  'locks exact versions, fingerprints stack evidence, and reuses offline without writes',
  options,
  async (t) => {
    const { root, put, inspect } = await fixture(t);
    const initial = inspect();
    assert.equal(initial.node.node_engine, '>=20');
    assert.equal(initial.node.module_type, 'module');
    assert.deepEqual(initial.node.packages.react, { declared: '^19.0.0', locked: '19.3.1' });
    assert.equal(initial.research, 'research-needed');
    assert.equal(inspect('--offline').research, 'offline-unverified');
    const content = ruleDoc(initial.stack_fingerprint, 'Use versioned evidence.');
    await put('CLEAN-CODE.md', content);
    const matched = inspect('--offline');
    assert.equal(matched.cache, 'matching');
    assert.equal(matched.research, 'reuse-matching-evidence');
    assert.equal(await readFile(join(root, 'CLEAN-CODE.md'), 'utf8'), content);
    await put('CLEAN-CODE.md', ruleDoc(initial.stack_fingerprint, 'Changed rule text'));
    const changedRules = inspect();
    assert.equal(changedRules.stack_fingerprint, matched.stack_fingerprint);
    assert.notEqual(changedRules.rule_sha256, matched.rule_sha256);
    await put('tsconfig.json', { compilerOptions: { strict: false } });
    const stale = inspect('--offline');
    assert.equal(stale.cache, 'stale');
    assert.equal(stale.research, 'offline-unverified');
    assert.notEqual(stale.stack_fingerprint, matched.stack_fingerprint);
  }
);

test(
  'ambiguous manager and declaration disagreement never yield exact trusted versions',
  options,
  async (t) => {
    const { put, inspect, packageData } = await fixture(t);
    await put('package.json', { ...packageData, dependencies: { react: '^18.0.0' } });
    let result = inspect();
    assert.equal(result.node.packages.react.locked, null);
    assert.match(result.issues.join(' '), /declaration and lock disagree/);
    await put('yarn.lock', '# second lock');
    result = inspect('--offline');
    assert.equal(result.node.package_manager, null);
    assert.match(result.issues.join(' '), /ambiguous/);
    assert.equal(result.research, 'offline-unverified');
  }
);

test(
  'invalid duplicate manifest keys and unsupported package-manager resolution remain unresolved',
  options,
  async (t) => {
    const { put, inspect, packageData } = await fixture(t);
    await put('package.json', '{"dependencies":{"react":"^19","react":"^18"}}');
    assert.match(inspect().issues.join(' '), /invalid or missing JSON/);
    await put('package.json', { ...packageData, packageManager: 'pnpm@9.0.0' });
    const result = inspect();
    assert.equal(result.node.package_manager, null);
    assert.equal(result.node.packages.react.locked, null);
    assert.match(result.issues.join(' '), /conflicts with lock/);
  }
);

test(
  'nearest workspace resolves own package before hoist and isolates scoped rule cache',
  options,
  async (t) => {
    const { put, inspect, lock } = await fixture(t);
    const child = { dependencies: { react: '^18.0.0' } };
    await put('packages/child/package.json', child);
    lock.packages['packages/child'] = child;
    lock.packages['packages/child/node_modules/react'] = { version: '18.3.1' };
    await put('package-lock.json', lock);
    const result = inspect('--scope', 'packages/child');
    assert.equal(result.scope, 'packages/child');
    assert.equal(result.rule_path, 'packages/child/CLEAN-CODE.md');
    assert.equal(result.node.packages.react.locked, '18.3.1');
    await put('packages/child/CLEAN-CODE.md', ruleDoc(result.stack_fingerprint));
    assert.equal(inspect('--scope', 'packages/child').cache, 'matching');
    await put('packages/child/src/AGENTS.md', 'local instructions');
    const nested = inspect('--scope', 'packages/child/src');
    assert.equal(nested.scope, 'packages/child');
    assert.equal(nested.rule_path, 'packages/child/src/CLEAN-CODE.md');
    assert.equal(nested.cache, 'missing');
    assert.equal(inspect('--scope', 'packages/child').cache, 'matching');
  }
);

test(
  'unknown and invalid cache never present as successful verified research',
  options,
  async (t) => {
    const { root, put, inspect, run } = await fixture(t);
    await rm(join(root, 'package.json'));
    await rm(join(root, 'package-lock.json'));
    await put('pyproject.toml', '[project]\nname = "example"\n');
    await put('CLEAN-CODE.md', 'broken metadata');
    const result = inspect('--offline');
    assert.equal(result.node, null);
    assert.equal(result.cache, 'invalid');
    assert.equal(result.research, 'offline-unverified');
    assert.match(result.issues.join(' '), /manual verification/);
    assert.notEqual(run('--scope', '..').status, 0);
  }
);

test(
  'matching legacy or empty rationale requires contextual design review, not a fixed recipe',
  options,
  async (t) => {
    const { put, inspect } = await fixture(t);
    const hash = inspect().stack_fingerprint;
    const legacy = `# Project rules\nStack fingerprint: ${hash}\nReviewed: 2026-12-21\n\n### RULE-1 — check\n`;
    await put('CLEAN-CODE.md', legacy);
    const matching = inspect();
    assert.equal(matching.cache, 'matching');
    assert.equal(matching.design_rationale, 'missing');
    assert.equal(matching.research, 'research-needed');
    assert.equal(inspect('--offline').research, 'offline-unverified');
    await put('CLEAN-CODE.md', legacy.replace('### RULE-1', '## Design rationale\n\n### RULE-1'));
    assert.equal(inspect().design_rationale, 'missing');
    await put('CLEAN-CODE.md', ruleDoc(hash));
    const reviewed = inspect();
    assert.equal(reviewed.design_rationale, 'present');
    assert.equal(reviewed.research, 'reuse-matching-evidence');
    assert.equal(reviewed.stack_fingerprint, hash);
    assert.ok(!('recommended_pattern' in reviewed));
  }
);

test('canonical workflow, mirrors and role policy require contextual design evidence', async () => {
  const root = new URL('../', import.meta.url);
  const read = (name) => readFile(new URL(name, root), 'utf8');
  const reference = await read('continuous-clean-code-refactor/references/framework-rules.md');
  assert.match(reference, /not a pattern lookup/);
  assert.match(reference, /SOLID as design reasoning/);
  assert.match(reference, /including leaving it alone/);
  assert.equal(
    await read('.agents/skills/continuous-clean-code-refactor/references/framework-rules.md'),
    reference
  );
  assert.equal(
    await read('.agents/skills/continuous-clean-code-refactor/scripts/inspect_framework_rules.py'),
    await read('continuous-clean-code-refactor/scripts/inspect_framework_rules.py')
  );
  for (const name of ['plan-with-subagents', 'implement-plan-with-subagents']) {
    const canonical = await read(`workflow-skills/${name}/SKILL.md`);
    assert.match(canonical, /design rationale/);
    assert.equal(await read(`.agents/skills/${name}/SKILL.md`), canonical);
  }
  assert.match(await read('policies/global.md'), /not a fixed framework-to-pattern mapping/);
  assert.match(
    await read('src/model-routing.mjs'),
    /Do not require a pattern by framework name alone/
  );
});
