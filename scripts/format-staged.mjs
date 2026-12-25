import { execFileSync } from 'node:child_process';
import { lstat, readFile, realpath, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { format } from 'prettier';

// Read from the index, never from the unstaged worktree. Do not download tools.
const options = process.argv.slice(2);
if (options.length > 1 || (options.length === 1 && options[0] !== '--check')) {
  throw new Error('Use format:staged or format:staged:check.');
}
const checkOnly = options.includes('--check');
const git = (...args) => gitInput(undefined, ...args);
const gitInput = (input, ...args) =>
  execFileSync('git', ['--literal-pathspecs', ...args], {
    input,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024
  });
const root = await realpath(git('rev-parse', '--show-toplevel').trim());
process.chdir(root);
const paths = git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
  .split('\0')
  .filter(Boolean);
const supported = /\.(?:[cm]?js|jsx|[cm]?ts|tsx|json|css|scss|html)$/i;
const settings = JSON.parse(
  await readFile(new URL('../.prettierrc.json', import.meta.url), 'utf8')
);

function unstagedPaths() {
  return new Set(git('diff', '--name-only', '-z').split('\0'));
}

async function prepare(path) {
  const mode = git('ls-files', '--stage', '--', path).slice(0, 6);
  if (mode !== '100644' && mode !== '100755') {
    throw new Error('Refusing to format non-regular staged path: ' + path);
  }
  const original = git('show', ':' + path);
  const formatted = await format(original, { ...settings, filepath: path, endOfLine: 'lf' });
  return { path, mode, original, formatted };
}

async function guardApply(change) {
  const file = resolve(root, change.path);
  if (
    file !== join(root, change.path) ||
    (await realpath(file)) !== file ||
    !(await lstat(file)).isFile() ||
    unstagedPaths().has(change.path) ||
    git('show', ':' + change.path) !== change.original
  ) {
    throw new Error(
      'Preserved partial or concurrent changes; format and stage deliberately: ' + change.path
    );
  }
}

const changes = [];
for (const path of paths.filter((path) => supported.test(path))) {
  const candidate = await prepare(path);
  if (candidate.original !== candidate.formatted) changes.push(candidate);
}
if (checkOnly && changes.length) {
  throw new Error('Unformatted staged files: ' + changes.map(({ path }) => path).join(', '));
}
// Validate every candidate before any modification, then recheck immediately before writing.
// If the working copy has a conflicting edit, stop without overwriting it.
for (const change of changes) await guardApply(change);
for (const change of changes) {
  await guardApply(change);
  await writeFile(change.path, change.formatted);
  // Stage precisely the formatter's bytes, never a later worktree edit via git add.
  const objectId = gitInput(change.formatted, 'hash-object', '-w', '--stdin').trim();
  if (git('show', ':' + change.path) !== change.original) {
    throw new Error('Concurrent index change; preserved staged content: ' + change.path);
  }
  git('update-index', '--cacheinfo', change.mode, objectId, change.path);
  if (git('show', ':' + change.path) !== change.formatted) {
    throw new Error('Index differs from expected formatted content: ' + change.path);
  }
}
console.log(
  `Staged formatter: ${changes.length} file(s) formatted; ${paths.filter((path) => supported.test(path)).length} checked.`
);
