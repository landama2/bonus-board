import { useState } from 'react';
import { notify, toast } from './Dialog';
import Icon from './Icon';
import { type Entry, conditionCurrency, dayLabel, editEntry, formatMoney, isDay, isMoney, parseAmount } from './logic';
import { update } from './store';

/** One logged entry: tap it to change its amount, date or note. `inPeriod` says whether a date still counts for the goal shown. */
export default function EntryRow({ e, inPeriod }: { e: Entry; inPeriod: (date: string) => boolean }) {
  const [editing, setEditing] = useState(false);
  const money = !!e.kind && isMoney(e.kind);
  const cur = conditionCurrency({ id: 0, kind: 'spend', currency: e.currency });
  const text = money ? formatMoney(e.value, cur) : '1 payment';
  const remove = () => {
    update((d) => ({ ...d, entries: d.entries.filter((x) => x.id !== e.id) }));
    toast('Entry deleted', 'Undo', () => update((d) => (d.entries.some((x) => x.id === e.id) ? d : { ...d, entries: [...d.entries, e] })));
  };

  const save = (form: FormData) => {
    const date = String(form.get('date'));
    const value = money ? parseAmount(String(form.get('amount')), e.kind === 'balance') : e.value;
    if (value == null) return notify(`Enter an amount in ${cur}, e.g. 1 250 or 99,90.`);
    if (!isDay(date)) return notify('Pick the date.');
    update((d) => editEntry(d, e.id, { value, date, note: String(form.get('note')) }));
    setEditing(false);
    // It would otherwise just vanish from the list.
    if (!inPeriod(date)) toast(`Moved to ${dayLabel(date, true)}`, 'Undo', () => update((d) => editEntry(d, e.id, e)));
  };

  if (!editing) {
    return (
      <li>
        <button className="entry-text" aria-label={`Edit ${text}, ${dayLabel(e.date)}`} onClick={() => setEditing(true)}>
          <span>{dayLabel(e.date)}</span>
          <span className="entry-value">{text}{e.note && <small>{e.note}</small>}</span>
        </button>
        <button className="icon-btn small" aria-label="Delete entry" onClick={remove}><Icon name="trash" size={18} /></button>
      </li>
    );
  }
  return (
    <li>
      <form className="entry-form" onSubmit={(ev) => { ev.preventDefault(); save(new FormData(ev.currentTarget)); }}>
        <div className={money ? 'row two' : undefined}>
          {money && <label className="field"><span className="field-label">Amount ({cur})</span><input className="input" name="amount" inputMode="decimal" defaultValue={String(e.value).replace('.', ',')} /></label>}
          <label className="field"><span className="field-label">Date</span><input className="input" name="date" type="date" defaultValue={e.date} /></label>
        </div>
        <label className="field"><span className="field-label">Note (optional)</span><input className="input" name="note" defaultValue={e.note ?? ''} maxLength={100} /></label>
        <div className="row two">
          <button type="button" className="secondary" onClick={() => setEditing(false)}>Cancel</button>
          <button type="submit" className="primary">Save</button>
        </div>
      </form>
    </li>
  );
}
