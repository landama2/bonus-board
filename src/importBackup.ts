import { ask, notify } from './Dialog';
import { parseBackup } from './logic';
import { save } from './store';

/** Replaces everything with a backup file, after asking. */
export async function importBackup(file: File | undefined) {
  if (!file) return;
  try {
    const next = parseBackup(await file.text());
    const msg = `Replace everything here with this backup? It has ${next.goals.length} goals, ${next.accounts.length} accounts and ${next.entries.length} logged entries.`;
    if (!(await ask(msg, 'Replace', true))) return;
    save(next);
    notify('Backup restored.');
  } catch (e) {
    notify(e instanceof Error ? e.message : "That file couldn't be read.");
  }
}
