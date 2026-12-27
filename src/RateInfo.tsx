import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon';
import { dayLong, dayShort, sourceLabel } from './offers';
import { type SavingsAccount, SAVINGS } from './savings';

const Ext = ({ href, children }: { href: string; children: ReactNode }) => (
  <a className="ext" href={href} target="_blank" rel="noopener noreferrer">{children}<Icon name="external" size={14} /></a>
);

/** The bank's own page and rate list, for checking a rate. */
export function BankLinks({ a }: { a: SavingsAccount }) {
  return (
    <span className="bank-links">
      <Ext href={a.links.product}>{a.bank} website</Ext>
      <Ext href={a.links.rates}>Rate list (sazebník)</Ext>
    </span>
  );
}

/**
 * An (i) button with a tooltip saying where an account's rates come from. It opens on hover with a mouse, and on a tap or
 * Enter it stays open, so its links can be used on a phone and with a keyboard. `children` share its line; with `links`
 * those are the bank's links, otherwise the tooltip holds them.
 */
export default function RateInfo({ a, links, children }: { a: SavingsAccount; links?: boolean; children?: ReactNode }) {
  const [open, setOpen] = useState<'hover' | 'pinned' | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(null); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (box.current?.contains(document.activeElement)) button.current?.focus();
      setOpen(null);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div className="rate-info" ref={box} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen((o) => (o === 'hover' ? null : o)); }}>
      <div className="rate-line">
        {links ? <BankLinks a={a} /> : children}
        <button
          ref={button} type="button" className="info-btn" aria-label={`Where the ${a.bank} rate comes from`} aria-expanded={!!open} aria-controls={id}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOpen((o) => o ?? 'hover'); }}
          onClick={() => setOpen((o) => (o === 'pinned' ? null : 'pinned'))}
        ><Icon name="info" size={18} /></button>
      </div>
      {open && (
        <div className="tooltip" id={id} role="group" aria-label={`Source of the ${a.bank} rate`}>
          <strong>{a.bank} · {a.product}</strong>
          <p>{a.confidence === 'confirmed'
            ? 'Read in the bank’s own documents.'
            : 'Taken from comparison sites; not yet checked in the bank’s own documents.'} Last checked {dayLong(SAVINGS.updated)}.</p>
          {!links && <><span className="tooltip-label">Check it with the bank</span><BankLinks a={a} /></>}
          <span className="tooltip-label">Where we read it</span>
          <ul>{a.sources.map((s) => <li key={s.url}><Ext href={s.url}>{sourceLabel(s)}</Ext> <span className="muted">{dayShort(s.checked)}</span></li>)}</ul>
          {a.notes && <p>{a.notes}</p>}
        </div>
      )}
    </div>
  );
}
