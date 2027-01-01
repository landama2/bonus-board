import { useState } from 'react';
import Icon from '../Icon';
import { ask } from '../Dialog';
import {
  type Condition, type ConditionKind, type Goal, type Schedule,
  accountCurrencies, addDays, addMonths, conditionCurrency, currencySymbol, dayLabel, dayOf, daysBetween, goalError,
  isDay, isFinished, isMoney, isMonth, monthLabel, monthOf, needsAccount, nextId, openAccount, parseAmount, NEW_ACCOUNT,
} from '../logic';
import { addToCalendar } from '../addToCalendar';
import { DATA, goalFromOffer, offerOf } from '../offers';
import { PAY_DAYS, paysMonthly } from '../rewards';
import { go, leave } from '../route';
import { COLORS, SubScreen } from '../Shell';
import { load, update, useData } from '../store';

const KINDS: { id: ConditionKind; label: string; hint: string }[] = [
  { id: 'count', label: 'Payments', hint: 'Number of card payments' },
  { id: 'spend', label: 'Spend', hint: 'Minimum spend' },
  { id: 'deposit', label: 'Deposit', hint: 'Minimum incoming amount' },
  { id: 'balance', label: 'Balance', hint: 'Minimum balance at the end of the month or period' },
  { id: 'check', label: 'Checkbox', hint: 'Something to do once' },
];

const SCHEDULES: { id: Schedule; label: string }[] = [
  { id: 'monthly', label: 'Every month' },
  { id: 'once', label: 'One month' },
  { id: 'window', label: 'Date range' },
];

// Condition ids are unique across all goals, since checkbox entries point at them.
const freshId = (draft: Condition[]) => nextId([...load().goals.flatMap((g) => g.conditions), ...draft]);

const num = (s: string) => { const t = s.replace(/\s/g, ''); return /^\d+$/.test(t) ? Number(t) : undefined; };

export default function GoalEdit({ id, month, offer }: { id: number | null; month: string; offer?: string | null }) {
  const d = useData();
  const existing = id != null ? d.goals.find((g) => g.id === id) : undefined;
  const [g, setG] = useState<Goal>(() => {
    if (existing) return existing;
    // From the Offers screen: prefilled from the offer. The account is a new one, unless there is one at that bank to pick.
    const promo = offer ? DATA.promos.find((p) => p.id === offer) : undefined;
    let next = freshId([]);
    const fromOffer = promo && goalFromOffer(promo, new Date(), () => next++);
    if (fromOffer) {
      const bank = promo.bank.toLowerCase();
      if (d.accounts.some((a) => !a.archived && `${a.bank ?? ''} ${a.name}`.toLowerCase().includes(bank))) return fromOffer;
      return { ...fromOffer, conditions: fromOffer.conditions.map((c) => (needsAccount(c.kind) ? { ...c, accountId: NEW_ACCOUNT } : c)) };
    }
    return { id: 0, title: '', conditions: [{ id: freshId([]), kind: 'count', target: 5, accountId: d.accounts.find((a) => !a.archived)?.id }], schedule: 'monthly', month, order: 0 };
  });
  const [targets, setTargets] = useState<Record<number, string>>(() =>
    Object.fromEntries(g.conditions.map((c) => [c.id, c.target != null ? String(c.target).replace('.', ',') : ''])));
  // Schedule fields kept as typed text until Save.
  const [fixed, setFixed] = useState(!!g.months);
  const [months, setMonths] = useState(String(g.months ?? 3));
  const [required, setRequired] = useState(g.required != null ? String(g.required) : '');
  const [perMonth, setPerMonth] = useState(!!g.perMonth);
  const [reward, setReward] = useState(g.reward != null ? String(g.reward).replace('.', ',') : '');
  const [payDays, setPayDays] = useState(g.payDays != null ? String(g.payDays) : '');
  const [start, setStart] = useState(() => g.start ?? dayOf(new Date()));
  const [byDays, setByDays] = useState(!g.end);
  const [days, setDays] = useState(g.start && g.end ? String(daysBetween(g.start, g.end)) : '30');
  const [end, setEnd] = useState(g.end ?? '');
  const [error, setError] = useState<string | null>(null);
  const now = monthOf(new Date());

  if (id != null && !existing) return <SubScreen title="Goal" back="/goals"><p className="empty">This goal no longer exists.</p></SubScreen>;

  const accounts = d.accounts.filter((a) => !a.archived || g.conditions.some((c) => c.accountId === a.id));
  const bank = offerOf(g)?.bank; // an account there can be added along with the goal
  const accountOf = (c: Condition) => d.accounts.find((a) => a.id === c.accountId);
  const setCond = (cid: number, patch: Partial<Condition>) => setG({ ...g, conditions: g.conditions.map((c) => (c.id === cid ? { ...c, ...patch } : c)) });
  // A new kind or currency gets a new id, so a checkbox's ticks don't carry over to what it became.
  const renew = (c: Condition, patch: Partial<Condition>, target?: string) => {
    const nid = freshId(g.conditions);
    setG({ ...g, conditions: g.conditions.map((x) => (x.id === c.id ? { ...x, ...patch, id: nid } : x)) });
    setTargets({ ...targets, [nid]: target ?? targets[c.id] ?? '' });
  };
  const setKind = (c: Condition, kind: ConditionKind) => {
    if (kind === c.kind) return;
    const currency = isMoney(kind) ? (c.currency ?? accountCurrencies(accountOf(c))[0]) : undefined;
    renew(c, { kind, accountId: needsAccount(kind) ? c.accountId : undefined, label: kind === 'check' ? c.label : undefined, currency, target: undefined }, kind === 'count' ? '5' : '');
  };
  const setAccount = (c: Condition, accountId: number | undefined) => {
    if (accountId === NEW_ACCOUNT) return setCond(c.id, { accountId }); // opened in the condition's currency
    const cur = accountCurrencies(d.accounts.find((a) => a.id === accountId));
    if (!isMoney(c.kind) || cur.includes(conditionCurrency(c))) return setCond(c.id, { accountId });
    renew(c, { accountId, currency: cur[0] }); // the new account doesn't hold the old currency
  };
  const addCond = () => {
    const nid = freshId(g.conditions);
    setG({ ...g, conditions: [...g.conditions, { id: nid, kind: 'count', accountId: g.conditions.some((c) => c.accountId === NEW_ACCOUNT) ? NEW_ACCOUNT : accounts[0]?.id }] });
    setTargets({ ...targets, [nid]: '5' });
  };

  const windowEnd = byDays ? (isDay(start) && num(days) != null ? addDays(start, num(days)!) : undefined) : end || undefined;

  const save = () => {
    const conditions = g.conditions.map((c) => {
      if (c.kind === 'check') return { ...c, target: undefined, currency: undefined, label: c.label?.trim() };
      const t = targets[c.id] ?? '';
      const target = c.kind === 'count' ? num(t) ?? (t.trim() ? NaN : undefined) : parseAmount(t, c.kind === 'balance') ?? (t.trim() ? NaN : undefined);
      return { ...c, target, label: undefined, currency: isMoney(c.kind) ? conditionCurrency(c) : undefined };
    });
    const base = {
      ...g, title: g.title.trim(), benefit: g.benefit?.trim() || undefined, conditions,
      reward: reward.trim() ? parseAmount(reward) ?? NaN : undefined,
      payDays: reward.trim() && payDays.trim() ? num(payDays) ?? NaN : undefined,
    };
    let next: Goal;
    if (g.schedule === 'window') {
      next = { ...base, start, end: windowEnd, month: isDay(start) ? start.slice(0, 7) : g.month, endMonth: undefined, months: undefined, required: undefined, perMonth: undefined };
    } else if (g.schedule === 'once') {
      next = { ...base, start: undefined, end: undefined, endMonth: undefined, months: undefined, required: undefined, perMonth: undefined };
    } else {
      const m = fixed ? num(months) ?? NaN : undefined;
      const r = fixed && required.trim() ? num(required) ?? NaN : undefined;
      next = { ...base, start: undefined, end: undefined, months: m, required: perMonth || r === m ? undefined : r, perMonth: perMonth || undefined, endMonth: fixed ? undefined : g.endMonth };
    }
    if (!isMonth(next.month)) return setError('Pick the month.');
    const err = goalError(next);
    if (err) return setError(err);
    update((old) => {
      const { data: x, goal } = openAccount(old, next, bank ?? '', COLORS[old.accounts.length % COLORS.length]!);
      const keep = new Set(x.goals.filter((y) => y.id !== next.id).flatMap((y) => y.conditions.map((c) => c.id)).concat(conditions.map((c) => c.id)));
      // Drop the ticks of removed checkboxes. Account activity stays: it belongs to the account, not to a goal.
      const entries = x.entries.filter((e) => e.conditionId == null || keep.has(e.conditionId));
      if (existing) return { ...x, entries, goals: x.goals.map((y) => (y.id === next.id ? goal : y)) };
      const order = Math.max(-1, ...x.goals.map((y) => y.order)) + 1;
      return { ...x, entries, goals: [...x.goals, { ...goal, id: nextId(x.goals), order }] };
    });
    leave('/goals');
  };

  const remove = async () => {
    if (!(await ask(`Delete “${g.title}”? Payments and amounts logged on its accounts are kept for other goals, and rewards received stay in History.`, 'Delete', true))) return;
    const ids = new Set(g.conditions.map((c) => c.id));
    update((x) => ({ ...x, goals: x.goals.filter((y) => y.id !== g.id), entries: x.entries.filter((e) => e.conditionId == null || !ids.has(e.conditionId)),
      // Ids are reused, so a payment must not point at a goal that is gone.
      ...(x.payouts && { payouts: x.payouts.map((p) => (p.goalId === g.id ? { ...p, goalId: undefined } : p)) }) }));
    go('/goals');
  };
  const openEnded = existing?.schedule === 'monthly' && !existing.months;
  const stopped = openEnded && existing.endMonth != null;
  const stop = () => {
    update((x) => ({ ...x, goals: x.goals.map((y) => (y.id === g.id ? { ...y, endMonth: stopped ? undefined : addMonths(now, 1) } : y)) }));
    leave('/goals');
  };

  return (
    <SubScreen title={existing ? 'Edit goal' : 'New goal'} back="/goals" footer={<button className="primary" onClick={save}>Save</button>}>
      {accounts.length === 0 && !bank && (
        <div className="banner warn"><Icon name="alert" /><span>Add a card or account first, so conditions can point at it. <button className="link" onClick={() => go('/account/new')}>Add one</button></span></div>
      )}
      <label className="field">
        <span className="field-label">Name</span>
        <input className="input" value={g.title} placeholder="e.g. ČSOB: free account" onChange={(e) => setG({ ...g, title: e.target.value })} />
      </label>
      <label className="field">
        <span className="field-label">What it gets you (optional)</span>
        <input className="input" value={g.benefit ?? ''} placeholder="e.g. Account fee waived, 1 % cashback" onChange={(e) => setG({ ...g, benefit: e.target.value })} />
      </label>

      <div className="field">
        <span className="field-label">When</span>
        <div className="segmented">
          {SCHEDULES.map((s) => <button key={s.id} aria-pressed={g.schedule === s.id} onClick={() => setG({ ...g, schedule: s.id })}>{s.label}</button>)}
        </div>
      </div>
      {g.schedule !== 'window' && (
        <label className="field">
          <span className="field-label">{g.schedule === 'once' ? 'Month' : 'Starts in'}</span>
          <input className="input" type="month" value={g.month} onChange={(e) => setG({ ...g, month: e.target.value })} />
        </label>
      )}
      {g.schedule === 'monthly' && (
        <>
          <div className="segmented">
            <button aria-pressed={!fixed} onClick={() => setFixed(false)}>Until stopped</button>
            <button aria-pressed={fixed} onClick={() => setFixed(true)}>For a number of months</button>
          </div>
          <label className="toggle">
            <input type="checkbox" checked={perMonth} onChange={(e) => setPerMonth(e.target.checked)} />
            <span>Each month met pays on its own (e.g. 500 Kč for every month with 10 payments)</span>
          </label>
          {fixed && !perMonth && (
            <div className="row two">
              <label className="field">
                <span className="field-label">Months</span>
                <input className="input" inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Must be met (optional)</span>
                <input className="input" inputMode="numeric" value={required} placeholder={`all ${num(months) ?? ''}`.trim()} onChange={(e) => setRequired(e.target.value)} />
              </label>
            </div>
          )}
          {fixed && perMonth && (
            <label className="field">
              <span className="field-label">Months</span>
              <input className="input" inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} />
            </label>
          )}
          {fixed && num(months) != null && num(months)! > 0 && isMonth(g.month) && (
            <p className="hint">{monthLabel(g.month)} – {monthLabel(addMonths(g.month, num(months)! - 1))}{perMonth ? '; each month met pays on its own.' : required.trim() && num(required) !== num(months) ? `; the reward needs ${required} of ${months} months met.` : '; every month must be met.'}</p>
          )}
        </>
      )}
      {g.schedule === 'window' && (
        <>
          <label className="field">
            <span className="field-label">Starts on (e.g. the day you signed up)</span>
            <input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <div className="segmented">
            <button aria-pressed={byDays} onClick={() => { setByDays(true); if (isDay(start) && end) setDays(String(daysBetween(start, end))); }}>Within days</button>
            <button aria-pressed={!byDays} onClick={() => { setByDays(false); if (windowEnd) setEnd(windowEnd); }}>Until a date</button>
          </div>
          {byDays ? (
            <label className="field">
              <span className="field-label">Days from the start</span>
              <input className="input" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} />
            </label>
          ) : (
            <label className="field">
              <span className="field-label">Ends on (included)</span>
              <input className="input" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
            </label>
          )}
          {isDay(start) && windowEnd && isDay(windowEnd) && windowEnd >= start && (
            <p className="hint">{dayLabel(start, true)} – {dayLabel(windowEnd, true)}. Everything logged in this period counts together.</p>
          )}
        </>
      )}

      <div className="row two">
        <label className="field">
          <span className="field-label">Reward{paysMonthly({ schedule: g.schedule, perMonth, months: fixed ? 1 : undefined }) ? ' per month' : ''} (Kč)</span>
          <input className="input" inputMode="decimal" value={reward} placeholder="e.g. 500" onChange={(e) => setReward(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Paid within (days)</span>
          <input className="input" inputMode="numeric" value={payDays} placeholder={String(PAY_DAYS)} disabled={!reward.trim()} onChange={(e) => setPayDays(e.target.value)} />
        </label>
      </div>
      {reward.trim() && <p className="hint">Days are counted from the end of the {g.schedule === 'window' ? 'period' : g.schedule === 'monthly' && fixed && !perMonth ? 'last month' : 'month'}. Once met, History shows the reward until you mark it as received.</p>}

      <h2 className="section-label">Conditions {g.conditions.length > 1 && '· all must be met'}</h2>
      {g.conditions.map((c, i) => {
        const curs = accountCurrencies(accountOf(c));
        const sym = currencySymbol(conditionCurrency(c));
        return (
          <div className="panel cond-edit" key={c.id}>
            <div className="cond-edit-head">
              <strong>Condition {i + 1}</strong>
              {g.conditions.length > 1 && (
                <button className="icon-btn small" aria-label={`Remove condition ${i + 1}`} onClick={() => setG({ ...g, conditions: g.conditions.filter((x) => x.id !== c.id) })}><Icon name="close" size={18} /></button>
              )}
            </div>
            <div className="pills" role="group" aria-label="Type">
              {KINDS.map((k) => <button key={k.id} aria-pressed={c.kind === k.id} title={k.hint} onClick={() => setKind(c, k.id)}>{k.label}</button>)}
            </div>
            {needsAccount(c.kind) && (
              <label className="field">
                <span className="field-label">{c.kind === 'count' || c.kind === 'spend' ? 'Card' : 'Account'}</span>
                <select className="input" value={c.accountId ?? ''} onChange={(e) => setAccount(c, e.target.value ? Number(e.target.value) : undefined)}>
                  <option value="">Choose…</option>
                  {bank && <option value={NEW_ACCOUNT}>New account: {bank}</option>}
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.bank ? ` (${a.bank})` : ''}</option>)}
                </select>
                {c.accountId === NEW_ACCOUNT && <span className="hint">Added to Accounts when you save.</span>}
              </label>
            )}
            {isMoney(c.kind) && curs.length > 1 && (
              <div className="pills" role="group" aria-label="Currency">
                {curs.map((x) => <button key={x} aria-pressed={conditionCurrency(c) === x} onClick={() => x !== conditionCurrency(c) && renew(c, { currency: x })}>{x}</button>)}
              </div>
            )}
            {c.kind === 'check' ? (
              <label className="field">
                <span className="field-label">What to do</span>
                <input className="input" value={c.label ?? ''} placeholder="e.g. Pay the statement in full" onChange={(e) => setCond(c.id, { label: e.target.value })} />
              </label>
            ) : (
              <label className="field">
                <span className="field-label">{
                  c.kind === 'count' ? 'Number of payments'
                    : c.kind === 'spend' ? `Spend at least (${sym})`
                      : c.kind === 'deposit' ? `Receive at least (${sym})`
                        : `Balance at least (${sym}) at the ${g.schedule === 'window' ? 'end of the period' : 'end of the month'}`
                }</span>
                <input className="input" inputMode={c.kind === 'count' ? 'numeric' : 'decimal'} value={targets[c.id] ?? ''} onChange={(e) => setTargets({ ...targets, [c.id]: e.target.value })} />
              </label>
            )}
          </div>
        );
      })}
      <button className="secondary" onClick={addCond}><Icon name="plus" />Add condition</button>
      {error && <p className="field-error" role="alert">{error}</p>}

      {existing && (
        <div className="panel">
          {!isFinished(existing, new Date()) && <button className="secondary" onClick={() => addToCalendar([existing])}><Icon name="calendar" />Remind me in my calendar</button>}
          {openEnded && (
            <>
              <p>{stopped ? `Stopped after ${monthLabel(addMonths(existing.endMonth!, -1))}.` : 'Stop repeating: it stays in this month and in history, and won’t appear from next month.'}</p>
              <button className="secondary" onClick={stop}>{stopped ? 'Repeat again' : 'Stop after this month'}</button>
            </>
          )}
          <button className="secondary danger-text" onClick={remove}><Icon name="trash" />Delete goal</button>
        </div>
      )}
    </SubScreen>
  );
}
