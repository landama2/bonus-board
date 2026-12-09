import { useState } from 'react';
import Icon from '../Icon';
import { toast } from '../Dialog';
import { accountCurrencies, addDays, conditionCurrency, countsTowards, currencySymbol, dayLabel, dayOf, formatMoney, logPayment, parseAmount, progress } from '../logic';
import { go, leave } from '../route';
import { SubScreen } from '../Shell';
import { load, save, update, useData } from '../store';

const LAST = 'goals.lastCard'; // the card logged last is picked first next time

/** Log one real payment: card, how many, optional amount, date; it counts for every goal on that card at once. */
export default function Log({ accountId }: { accountId: number | null }) {
  const d = useData();
  const today = dayOf(new Date());
  // Cards that some running goal counts payments or spend on.
  const cards = d.accounts.filter((a) => !a.archived && countsTowards(d, a.id, today).length);
  const [card, setCard] = useState(() => accountId ?? cards.find((a) => a.id === Number(localStorage.getItem(LAST)))?.id ?? cards[0]?.id);
  const [count, setCount] = useState(1);
  const [amountText, setAmountText] = useState('');
  const [day, setDay] = useState(today);
  const [off, setOff] = useState<Set<number>>(new Set()); // conditions left out by the user
  const [error, setError] = useState<string | null>(null);

  const acc = d.accounts.find((a) => a.id === card);
  const items = card != null ? countsTowards(d, card, day) : [];
  const amount = amountText.trim() ? parseAmount(amountText) : null;
  const cur = accountCurrencies(acc)[0]!;
  // Spend counts only in the card's currency the amount is typed in (its main one).
  const counts = (c: (typeof items)[number]['c']) => !off.has(c.id) && (c.kind === 'count' || (amount != null && conditionCurrency(c) === cur));
  const chosen = items.filter((x) => counts(x.c));

  const submit = () => {
    if (amountText.trim() && amount == null) return setError(`Enter the amount in ${cur}, e.g. 1 250 or 99,90, or leave it empty.`);
    if (!chosen.length) return setError('Pick at least one goal it counts for.');
    const { data, txId } = logPayment(load(), chosen, day, count, amount);
    save(data);
    localStorage.setItem(LAST, String(card));
    const goals = new Set(chosen.map((x) => x.g.id)).size;
    toast(`${count === 1 ? 'Payment' : `${count} payments`} logged · counts for ${goals} ${goals === 1 ? 'goal' : 'goals'}`, 'Undo',
      () => update((x) => ({ ...x, entries: x.entries.filter((e) => e.txId !== txId) })));
    leave('/now');
  };

  if (!cards.length) {
    return (
      <SubScreen title="Log a payment" back="/now">
        <p className="empty">No running goal counts card payments or spend yet.</p>
        <button className="secondary" onClick={() => go('/goal/new')}><Icon name="plus" />Add a goal</button>
      </SubScreen>
    );
  }

  const chips: [string, string][] = [[today, 'Today'], [addDays(today, -1), 'Yesterday'], [addDays(today, -2), dayLabel(addDays(today, -2))]];
  return (
    <SubScreen title="Log a payment" back="/now" footer={<button className="primary" onClick={submit}>Log {count === 1 ? 'payment' : `${count} payments`}</button>}>
      <label className="field">
        <span className="field-label">Card</span>
        <select className="input" value={card ?? ''} onChange={(e) => { setCard(Number(e.target.value)); setOff(new Set()); }}>
          {cards.map((a) => <option key={a.id} value={a.id}>{a.name}{a.bank ? ` (${a.bank})` : ''}</option>)}
        </select>
      </label>
      <div className="row two">
        <div className="field">
          <span className="field-label" id="count-label">Payments</span>
          <div className="stepper" role="group" aria-labelledby="count-label">
            <button className="icon-btn small" aria-label="One fewer" disabled={count <= 1} onClick={() => setCount(count - 1)}>−</button>
            <output aria-live="polite">{count}</output>
            <button className="icon-btn small" aria-label="One more" onClick={() => setCount(count + 1)}>+</button>
          </div>
        </div>
        <label className="field">
          <span className="field-label">Amount, all together (optional)</span>
          <span className="suffixed">
            <input className="input" inputMode="decimal" value={amountText} aria-invalid={amountText.trim() !== '' && amount == null} onChange={(e) => { setAmountText(e.target.value); setError(null); }} />
            <span aria-hidden>{currencySymbol(cur)}</span>
          </span>
        </label>
      </div>
      <div className="field">
        <span className="field-label">When</span>
        <div className="pills" role="group" aria-label="Date">
          {chips.map(([v, l]) => <button key={v} aria-pressed={day === v} onClick={() => setDay(v)}>{l}</button>)}
          <input className="input date-pill" type="date" aria-label="Another date" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} />
        </div>
      </div>

      <h2 className="section-label">Counts towards</h2>
      {items.length === 0 && <p className="empty">No goal counts payments with {acc?.name} on {dayLabel(day, true)}.</p>}
      {items.map(({ g, c }) => {
        const p = progress(d, g, c, day.slice(0, 7));
        const add = c.kind === 'count' ? count : amount ?? 0;
        const ok = counts(c);
        const usable = c.kind === 'count' || conditionCurrency(c) === cur;
        const after = p.done + add;
        const fmt = (n: number) => (c.kind === 'count' ? String(n) : formatMoney(n, conditionCurrency(c)));
        return (
          <label key={c.id} className={'toggle counts' + (ok ? '' : ' off')}>
            <input type="checkbox" checked={ok} disabled={!usable || (c.kind === 'spend' && amount == null)}
              onChange={(e) => { const n = new Set(off); if (e.target.checked) n.delete(c.id); else n.add(c.id); setOff(n); }} />
            <span>
              <strong>{g.title}</strong>
              <span className="sub">{
                !usable ? `Spend in ${conditionCurrency(c)}: log it from the goal`
                  : c.kind === 'spend' && amount == null ? 'Spend: add an amount to count it'
                    : `${fmt(p.done)} → ${fmt(ok ? after : p.done)} of ${fmt(p.target)}${ok && after >= p.target && !p.met ? ' · met ✓' : ''}`
              }</span>
            </span>
          </label>
        );
      })}
      {amount != null && !items.some((x) => x.c.kind === 'spend') && <p className="hint">No spend targets on this card, so the amount isn’t kept.</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </SubScreen>
  );
}
