import { createHash } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { action, readJson } from './util.mjs';
import { beginTransaction, finishTransaction, rollbackTransaction, withLock, writeTracked } from './transaction.mjs';

const event = 'UserPromptSubmit';
const statusMessage = 'Applying Codex Kit model routing';
const scriptPrefix = 'codex-kit-prompt-routing-';
const quote = (value) => "'" + value.replaceAll("'", "'\"'\"'") + "'";
const quotePowerShell = (value) => "'" + value.replaceAll("'", "''") + "'";

export async function installModelHook({ home, execute = false }) {
  home = resolve(home);
  const configPath = join(home, 'hooks.json');
  const content = await readFile(new URL('./prompt-routing.mjs', import.meta.url), 'utf8');
  // A script update changes the command that Codex asks the user to trust.
  const digest = createHash('sha256').update(content).digest('hex');
  const directory = join(home, 'hooks');
  const script = join(directory, scriptPrefix + digest + '.mjs');
  const windows = process.platform === 'win32';
  const quotePath = windows ? quotePowerShell : quote;
  const command = `${windows ? '& ' : ''}${quotePath(process.execPath)} ${quotePath(script)}`;
  const managedScript = quotePath(join(directory, scriptPrefix)).slice(0, -1);
  const group = { hooks: [{ type: 'command', command, timeout: 3, statusMessage }] };
  const apply = async () => {
    const config = await readJson(configPath, {});
    if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid Codex hooks.json.');
    if (config.hooks === undefined) config.hooks = {};
    if (!config.hooks || typeof config.hooks !== 'object' || Array.isArray(config.hooks)) throw new Error('Invalid Codex hooks.json hooks object.');
    const groups = config.hooks[event] ?? [];
    if (!Array.isArray(groups) || groups.some((item) => !Array.isArray(item?.hooks))) throw new Error('Invalid UserPromptSubmit hook groups.');
    const matches = groups.filter((item) => item.hooks.some((handler) => handler?.statusMessage === statusMessage));
    const previous = matches[0];
    if (matches.length > 1 || (previous && (Object.keys(previous).length !== 1 || previous.hooks.length !== 1
      || Object.keys(previous.hooks[0]).length !== 4 || previous.hooks[0].type !== 'command'
      || previous.hooks[0].timeout !== 3 || typeof previous.hooks[0].command !== 'string'
      || !previous.hooks[0].command.includes(managedScript)))) {
      throw new Error('An existing hook uses the Codex Kit routing label. Review it before installing.');
    }
    const getStat = async (path) => lstat(path).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    const directoryStat = await getStat(directory);
    const scriptStat = await getStat(script);
    if ((directoryStat && !directoryStat.isDirectory()) || (scriptStat && !scriptStat.isFile())) {
      throw new Error('The Codex Kit hook requires a regular script in a regular hooks directory.');
    }
    const installed = await readFile(script, 'utf8').catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (installed !== null && installed !== content) throw new Error('The Codex Kit hook script path contains modified content.');
    const configChanged = previous?.hooks[0].command !== command;
    const changed = configChanged || installed === null;
    const actions = [action(changed ? (execute ? 'changed' : 'planned') : 'unchanged', 'register Codex Kit UserPromptSubmit hook', configPath),
      action('recommended', 'review the hook in Codex', 'Use /hooks in CLI or Settings > Hooks in desktop.')];
    if (!execute || !changed) return { status: 'ok', actions };

    const tx = await beginTransaction(home, 'global');
    try {
      if (installed === null) await writeTracked(tx, script, content);
      if (configChanged) {
        config.hooks[event] = previous ? groups.map((item) => item === previous ? group : item) : [...groups, group];
        await writeTracked(tx, configPath, JSON.stringify(config, null, 2) + '\n');
      }
      const receipt = await finishTransaction(tx);
      return { status: 'ok', transactionId: receipt.id, actions };
    } catch (error) {
      const receipt = await finishTransaction(tx, 'failed');
      await rollbackTransaction(home, receipt.id);
      throw error;
    }
  };
  return execute ? withLock(home, apply) : apply();
}
