import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, relative, resolve, join } from 'node:path';
import { applyGlobal, globalPlan } from '../src/global.mjs';

const skill = 'higgsfield-creative-director';
const resources = [
  'SKILL.md',
  'agents/openai.yaml',
  'references/creative-styles.md',
  'references/commercial-styles.md',
  'references/industry-styles.md',
  'references/production.md',
  'references/upstream-map.md'
];

function localMarkdownLinks(root, resource, content) {
  return [...content.matchAll(/\]\(([^)\s]+)(?:\s+[^)]*)?\)/g)]
    .map((match) => match[1])
    .filter((target) => !/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(target))
    .map((target) => {
      const path = resolve(root, dirname(resource), target.split('#', 1)[0]);
      assert.notEqual(relative(root, path).startsWith('..'), true, `${resource} links outside the skill: ${target}`);
      return path;
    });
}

test('creative director bundles its explicit policy and production references', async () => {
  const source = join('workflow-skills', skill);
  for (const resource of resources) await access(join(source, resource));

  assert.match(await readFile(join(source, 'SKILL.md'), 'utf8'), new RegExp(`name: ${skill}`));
  assert.match(await readFile(join(source, 'agents', 'openai.yaml'), 'utf8'), /allow_implicit_invocation: false/);

  const links = [];
  for (const resource of resources.filter((resource) => resource.endsWith('.md'))) {
    links.push(...localMarkdownLinks(source, resource, await readFile(join(source, resource), 'utf8')));
  }
  assert.ok(links.length > 0, 'creative director documents must link their local references');
  for (const link of links) await access(link);
});

test('creative director remains available as source without a duplicate global install', async () => {
  const home = await mkdtemp(join(tmpdir(), 'codex-kit-creative-director-'));
  const result = await applyGlobal(await globalPlan({ home, preset: 'minimal' }));
  assert.equal(result.status, 'ok');
  await assert.rejects(access(join(home, 'skills', skill, 'SKILL.md')), { code: 'ENOENT' });
  const receipt = JSON.parse(await readFile(join(home, '.codex-kit', 'global-assets.json'), 'utf8'));
  assert.ok(!receipt.assets.some((asset) => asset.target === 'skills/' + skill));
});
