import { useSyncExternalStore } from 'react';
import { type Data, EMPTY, behind, migrate, monthOf } from './logic';

// The whole data set is one JSON document in localStorage; small enough to rewrite on every change.
const KEY = 'goals.data';
const LAST = 'goals.lastExport';

let cache: Data | null = null;
const listeners = new Set<() => void>();

export function load(): Data {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const stored = raw ? JSON.parse(raw) : null;
    // Before an upgrade changes the stored format, keep the old document as it was (once per version).
    if (stored && stored.version !== EMPTY.version && !localStorage.getItem(`${KEY}.v${stored.version}`)) localStorage.setItem(`${KEY}.v${stored.version}`, raw!);
    cache = stored ? migrate({ ...EMPTY, ...stored }) : EMPTY; // older versions are upgraded on read
  } catch { cache = EMPTY; }
  return cache!;
}

let persistAsked = false;

export function save(next: Data) {
  cache = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  // Ask the browser not to clear this data under storage pressure (granted silently for installed apps).
  if (!persistAsked) { persistAsked = true; navigator.storage?.persist?.().catch(() => {}); }
  listeners.forEach((l) => l());
  updateBadge();
}

/** Apply a change to the current data. */
export const update = (fn: (d: Data) => Data) => save(fn(load()));

export const useData = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, load);

// Another tab (or the installed app beside the browser) changed the data.
addEventListener('storage', (e) => { if (e.key === KEY) { cache = null; listeners.forEach((l) => l()); updateBadge(); } });

/** App icon badge with the number of goals behind (Badging API, installed app only on most browsers). */
export function updateBadge() {
  const n = behind(load(), monthOf(new Date()), new Date()).length;
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  (n ? nav.setAppBadge?.(n) : nav.clearAppBadge?.())?.catch(() => {});
}

export const lastExport = (): number | null => Number(localStorage.getItem(LAST)) || null;

/** Share sheet where available, else a download. Resolves false when the share sheet was closed. */
export async function shareFile(file: File): Promise<boolean> {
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

export async function exportBackup(): Promise<boolean> {
  const file = new File([JSON.stringify(load(), null, 1)], `goals-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  if (!(await shareFile(file))) return false;
  localStorage.setItem(LAST, String(Date.now()));
  return true;
}
