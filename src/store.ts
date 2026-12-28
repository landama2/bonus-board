import { useSyncExternalStore } from 'react';
import { type Data, EMPTY, behind, migrate, monthOf } from './logic';

// The whole data set is one JSON document in localStorage; small enough to rewrite on every change.
const KEY = 'goals.data';
const LAST = 'goals.lastExport';
const SNOOZE = 'goals.backupSnooze';

let cache: Data | null = null;
/** Stored data that couldn't be read. The app then shows only the Recovery screen, so nothing overwrites it unasked. */
export type Unreadable = { raw: string; newer: boolean };
let unreadable: Unreadable | null = null;
const listeners = new Set<() => void>();

export function load(): Data {
  if (cache) return cache;
  let raw: string | null = null;
  let version: unknown;
  unreadable = null;
  try {
    raw = localStorage.getItem(KEY);
    const stored = raw ? JSON.parse(raw) : null;
    version = stored?.version;
    cache = stored ? migrate({ ...EMPTY, ...stored }) : EMPTY; // older versions are upgraded on read
  } catch {
    cache = EMPTY;
    if (raw) unreadable = { raw, newer: typeof version === 'number' && version > EMPTY.version };
  }
  return cache!;
}

/** Replaces everything stored, unreadable data included; use `update` for changes. */
export function save(next: Data) {
  localStorage.setItem(KEY, JSON.stringify(next));
  cache = next;
  unreadable = null;
  listeners.forEach((l) => l());
  updateBadge();
}

/** Apply a change to the current data. */
export const update = (fn: (d: Data) => Data) => {
  const d = load();
  if (!unreadable) save(fn(d));
};

const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export const useData = () => useSyncExternalStore(subscribe, load);
export const useUnreadable = () => useSyncExternalStore(subscribe, () => { load(); return unreadable; });

// Another tab (or the installed app beside the browser) changed the data.
addEventListener('storage', (e) => { if (e.key === KEY) { cache = null; listeners.forEach((l) => l()); updateBadge(); } });

/** App icon badge with the number of goals behind (Badging API, installed app only on most browsers). */
export function updateBadge() {
  const n = behind(load(), monthOf(new Date()), new Date()).length;
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  (n ? nav.setAppBadge?.(n) : nav.clearAppBadge?.())?.catch(() => {});
}

export const lastExport = (): number | null => Number(localStorage.getItem(LAST)) || null;

/** The backup reminder stays away until this time (ms). */
export const backupSnooze = (): number | null => Number(localStorage.getItem(SNOOZE)) || null;
export const snoozeBackup = (days: number) => localStorage.setItem(SNOOZE, String(Date.now() + days * 86_400_000));

export async function exportBackup(): Promise<boolean> {
  const ok = await shareFile(JSON.stringify(load(), null, 1), 'goals-backup');
  if (ok) localStorage.setItem(LAST, String(Date.now()));
  return ok;
}

/** Share sheet where available, else a download. Resolves false when the share sheet was closed. */
export async function shareFile(text: string, name: string, ext = 'json', type = 'application/json'): Promise<boolean> {
  const file = new File([text], `${name}-${new Date().toISOString().slice(0, 10)}.${ext}`, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if ((e as Error).name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
