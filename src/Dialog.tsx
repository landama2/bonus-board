import { useEffect, useRef, useState } from 'react';

// In-app replacement for alert/confirm/prompt: call notify/ask/askText from anywhere, mount <DialogHost /> once.
// Each dialog pushes a history entry, so the phone's Back button cancels it instead of leaving the screen.
type Req = { message: string; ok: string; cancel: boolean; danger: boolean; input: string | null; numeric?: boolean; check?: (s: string) => string | null; done: (v: string | boolean | null) => void };
let show: ((r: Req) => void) | null = null;

type Toast = { message: string; action: string; run: () => void };
let showToast: ((t: Toast | null) => void) | null = null;
/** A short message with one action (e.g. Undo) above the tab bar; goes away after 10 s, not while hovered or focused. */
export const toast = (message: string, action: string, run: () => void) => showToast?.({ message, action, run });

const open = (r: Omit<Req, 'done'>) => new Promise<string | boolean | null>((done) => {
  history.pushState({ dialog: true }, '');
  show!({ ...r, done });
});

export const notify = (message: string) =>
  open({ message, ok: 'OK', cancel: false, danger: false, input: null }).then(() => {});
export const ask = (message: string, ok = 'OK', danger = false) =>
  open({ message, ok, cancel: true, danger, input: null }) as Promise<boolean>;
/** Resolves to the text, or null when cancelled. */
export const askText = (message: string, initial = '', ok = 'Save') =>
  open({ message, ok, cancel: true, danger: false, input: initial }) as Promise<string | null>;
/** Like askText, with the phone's number keypad. `check` returns an error to show, keeping the dialog and what was typed. */
export const askNumber = (message: string, ok = 'Add', check?: (s: string) => string | null) =>
  open({ message, ok, cancel: true, danger: false, input: '', numeric: true, check }) as Promise<string | null>;

export function DialogHost() {
  const [queue, setQueue] = useState<Req[]>([]);
  const [text, setText] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const top = useRef<Req | undefined>(undefined);
  const answer = useRef<string | boolean | null | undefined>(undefined); // set by a button; undefined = Back was pressed
  const [error, setError] = useState<string | null>(null);
  const [t, setT] = useState<Toast | null>(null);
  const [held, setHeld] = useState(false); // hovered or focused: the toast stays
  useEffect(() => { showToast = setT; return () => { showToast = null; }; }, []);
  useEffect(() => { if (!t || held) return; const h = setTimeout(() => setT(null), 10000); return () => clearTimeout(h); }, [t, held]);
  useEffect(() => { show = (r) => setQueue((q) => [...q, r]); return () => { show = null; }; }, []);
  const req = queue[0];
  top.current = req;
  // Every close goes through history.back(); the dialog resolves once its entry is gone, so the caller's
  // next navigation (go(...)) can't race with that Back.
  useEffect(() => {
    const onPop = () => {
      const r = top.current;
      if (!r) return;
      top.current = undefined; // a second popstate before re-render must not drop the next queued dialog
      const v = answer.current !== undefined ? answer.current : r.input != null ? null : false;
      answer.current = undefined;
      setQueue((q) => q.slice(1));
      r.done(v);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => { setText(req?.input ?? ''); setError(null); if (req?.input != null) field.current?.focus(); }, [req]);
  const toastEl = t && (
    <div className="toast" role="status" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <span>{t.message}</span>
      <button onClick={() => { setT(null); setHeld(false); t.run(); }}>{t.action}</button>
    </div>
  );
  if (!req) return toastEl;
  const close = (v: string | boolean | null) => {
    if (answer.current !== undefined) return; // a double tap must not go Back twice
    answer.current = v;
    history.back();
  };
  const cancel = () => close(req.input != null ? null : false);
  const ok = () => {
    const err = req.input != null ? req.check?.(text) ?? null : null;
    if (err) { setError(err); field.current?.focus(); return; }
    close(req.input != null ? text : true);
  };
  return (
    <>
      {toastEl}
      <div className="dialog-backdrop" onClick={req.cancel ? cancel : undefined}>
        <form
          className="dialog" role={req.input != null ? 'dialog' : 'alertdialog'} aria-modal="true" aria-label={req.message}
          onClick={(e) => e.stopPropagation()}
          onSubmit={(e) => { e.preventDefault(); ok(); }}
          onKeyDown={(e) => { if (e.key === 'Escape') cancel(); }}
        >
          <p>{req.message}</p>
          {req.input != null && <input ref={field} aria-label={req.message} aria-invalid={!!error} aria-describedby={error ? 'dialog-error' : undefined} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} autoCapitalize="none" autoCorrect="off" inputMode={req.numeric ? 'decimal' : undefined} />}
          {error && <p id="dialog-error" className="field-error" role="alert">{error}</p>}
          <div className="actions">
            {/* A destructive dialog focuses Cancel, so Enter can't confirm it by accident. */}
            {req.cancel && <button type="button" className="secondary" autoFocus={req.danger} onClick={cancel}>Cancel</button>}
            <button type="submit" autoFocus={req.input == null && !req.danger} className={`secondary strong${req.danger ? ' danger-text' : ''}`}>{req.ok}</button>
          </div>
        </form>
      </div>
    </>
  );
}
