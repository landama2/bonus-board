import { useState } from 'react';
import Icon from '../Icon';
import { ask, askText, toast } from '../Dialog';
import {
  type Condition, type ConditionKind, type Goal, type Schedule,
  MAIN_CURRENCIES, accountCurrencies, addDays, cadenceOf, addMonths, conditionCurrency, currencySymbol, dayLabel, dayOf, daysBetween, goalError,
  isDay, isMoney, isMonth, monthLabel, monthOf, needsAccount, nextId, parseAmount,
} from '../logic';
import { DATA, goalFromOffer } from '../offers';
import { go, leave } from '../route';
import { SubScreen } from '../Shell';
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

// Condition ids are unique across all goals, since entries point at them.
const freshId = (draft: Condition[]) => nextId([...load().goals.flatMap((g) => g.conditions), ...draft]);

const num = (s: string) => { const t = s.replace(/\s/g, ''); return /^\d+$/.test(t) ? Number(t) : undefined; };

export default function GoalEdit({ id, month, offer, template }: { id: number | null; month: string; offer?: string | null; template?: string | null }) {
  const d = useData();
  const existing = id != null ? d.goals.find((g) => g.id === id) : undefined;
  const [g, setG] = useState<Goal>(() => {
    if (existing) return existing;
    // From the Offers screen: prefilled from the offer; the accounts are still to pick.
    const promo = offer ? DATA.promos.find((p) => p.id === offer) : undefined;
    let next = freshId([]);
    const fromOffer = promo && goalFromOffer(promo, new Date(), () => next++);
    if (fromOffer) return { ...fromOffer, offer: promo!.id };
    // A first-run template picks the kind of the first condition: count (default), deposit or balance.
    const kind: ConditionKind = template === 'deposit' || template === 'balance' ? template : 'count';
    return { id: 0, title: '', conditions: [{ id: freshId([]), kind, target: kind === 'count' ? 5 : undefined, accountId: d.accounts.find((a) => !a.archived)?.id }], schedule: 'monthly', month, order: 0 };
  });
  const [targets, setTargets] = useState<Record<number, string>>(() =>
    Object.fromEntries(g.conditions.map((c) => [c.id, c.target != null ? String(c.target).replace('.', ',') : ''])));
  // Schedule fields kept as typed text until Save.
  const [fixed, setFixed] = useState(!!g.months);
  const [months, setMonths] = useState(String(g.months ?? 3));
  const [required, setRequired] = useState(g.required != null ? String(g.required) : '');
  const [perMonth, setPerMonth] = useState(!!g.perMonth);
  const [start, setStart] = useState(() => g.start ?? dayOf(new Date()));
  const [byDays, setByDays] = useState(!g.end);
  const [days, setDays] = useState(g.start && g.end ? String(daysBetween(g.start, g.end)) : '30');
  const [end, setEnd] = useState(g.end ?? '');
  const [rewardText, setRewardText] = useState(g.reward ? String(g.reward.amount).replace('.', ',') : '');
  const [rewardCur, setRewardCur] = useState(g.reward?.currency ?? 'CZK');
  const [error, setError] = useState<string | null>(null);
  const [alsoPast, setAlsoPast] = useState(false); // changed targets: also for months before this one
  const now = monthOf(new Date());

  if (id != null && !existing) return <SubScreen title="Goal" back="/now"><p className="empty">This goal no longer exists.</p></SubScreen>;

  const accounts = d.accounts.filter((a) => !a.archived || g.conditions.some((c) => c.accountId === a.id));
  const accountOf = (c: Condition) => d.accounts.find((a) => a.id === c.accountId);
  const setCond = (cid: number, patch: Partial<Condition>) => setG({ ...g, conditions: g.conditions.map((c) => (c.id === cid ? { ...c, ...patch } : c)) });
  // A new kind or currency gets a new id, so entries logged under the old meaning don't count towards it.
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
    const cur = accountCurrencies(d.accounts.find((a) => a.id === accountId));
    if (!isMoney(c.kind) || cur.includes(conditionCurrency(c))) return setCond(c.id, { accountId });
    renew(c, { accountId, currency: cur[0] }); // the new account doesn't hold the old currency
  };
  const addCond = () => {
    const nid = freshId(g.conditions);
    setG({ ...g, conditions: [...g.conditions, { id: nid, kind: 'count', accountId: accounts[0]?.id }] });
    setTargets({ ...targets, [nid]: '5' });
  };

  // A recurring goal that ran before this month: a changed target applies from this month on unless asked otherwise.
  const parsedTarget = (c: Condition) => (c.kind === 'count' ? num(targets[c.id] ?? '') : parseAmount(targets[c.id] ?? '', c.kind === 'balance') ?? undefined);
  const retargeted = existing && existing.schedule === 'monthly' && existing.month < now
    ? existing.conditions.flatMap((old) => {
      const c = g.conditions.find((x) => x.id === old.id);
      const t = c && c.kind !== 'check' ? parsedTarget(c) : undefined;
      return c && t != null && t !== old.target ? [{ c, from: old.target, to: t }] : [];
    })
    : [];

  const windowEnd = byDays ? (isDay(start) && num(days) != null ? addDays(start, num(days)!) : undefined) : end || undefined;

  // Without accounts, create one here so the draft (often prefilled from an offer) isn't lost.
  const quickAccount = async () => {
    const promo = g.offer ? DATA.promos.find((p) => p.id === g.offer) : undefined;
    const name = (await askText('Name of the card or account, e.g. “ČSOB Visa”', promo?.bank ?? '', 'Add'))?.trim();
    if (!name) return;
    const aid = nextId(load().accounts);
    const currencies = [...new Set(['CZK', ...g.conditions.filter((c) => isMoney(c.kind)).map(conditionCurrency)])]; // ones the offer needs
    update((x) => ({ ...x, accounts: [...x.accounts, { id: aid, name, bank: promo?.bank, currencies }] }));
    setG({ ...g, conditions: g.conditions.map((c) => (needsAccount(c.kind) && c.accountId == null ? { ...c, accountId: aid } : c)) });
  };

  const save = async () => {
    const conditions = g.conditions.map((c) => {
      if (c.kind === 'check') return { ...c, target: undefined, currency: undefined, label: c.label?.trim() };
      const t = targets[c.id] ?? '';
      const target = c.kind === 'count' ? num(t) ?? (t.trim() ? NaN : undefined) : parseAmount(t, c.kind === 'balance') ?? (t.trim() ? NaN : undefined);
      return { ...c, target, label: undefined, currency: isMoney(c.kind) ? conditionCurrency(c) : undefined };
    });
    const base = { ...g, title: g.title.trim(), benefit: g.benefit?.trim() || undefined, conditions };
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
    const amount = rewardText.trim() ? parseAmount(rewardText) : undefined;
    if (amount === null) return setError('Enter the reward as an amount, e.g. 500, or leave it empty.');
    next = { ...next, reward: amount ? { amount, currency: rewardCur, cadence: cadenceOf(next) } : undefined };
    if (!isMonth(next.month)) return setError('Pick the month.');
    const err = goalError(next);
    if (err) return setError(err);
    // Entries of conditions removed or re-typed in this edit are deleted on save: say so first.
    const kept = new Set(conditions.map((c) => c.id));
    const lost = existing ? load().entries.filter((e) => existing.conditions.some((c) => c.id === e.conditionId && !kept.has(c.id))).length : 0;
    if (lost && !(await ask(`${lost} logged ${lost === 1 ? 'entry belongs' : 'entries belong'} to conditions you removed or changed (type, currency or account). Saving deletes ${lost === 1 ? 'it' : 'them'}.`, 'Save and delete', true))) return;
    if (retargeted.length && !alsoPast) {
      // Months before this one keep counting against the old targets (an earlier change for this month is kept).
      const prev = (next.pastTargets ?? []).filter((v) => v.until !== now);
      const kept = next.pastTargets?.find((v) => v.until === now)?.targets ?? {};
      next = { ...next, pastTargets: [...prev, { until: now, targets: { ...Object.fromEntries(retargeted.map((r) => [r.c.id, r.from])), ...kept } }] };
    }
    if (retargeted.length && alsoPast && next.pastTargets) {
      const ids = new Set(retargeted.map((r) => String(r.c.id)));
      next = { ...next, pastTargets: next.pastTargets.map((v) => ({ ...v, targets: Object.fromEntries(Object.entries(v.targets).filter(([k]) => !ids.has(k))) })) };
    }
    const newId = nextId(load().goals);
    update((x) => {
      const keep = new Set(x.goals.filter((y) => y.id !== next.id).flatMap((y) => y.conditions.map((c) => c.id)).concat(conditions.map((c) => c.id)));
      const entries = x.entries.filter((e) => keep.has(e.conditionId)); // drop entries of removed conditions
      if (existing) return { ...x, entries, goals: x.goals.map((y) => (y.id === next.id ? next : y)) };
      const order = Math.max(-1, ...x.goals.map((y) => y.order)) + 1;
      return { ...x, entries, goals: [...x.goals, { ...next, id: newId, order }] };
    });
    if (!existing) toast(`“${next.title}” added`, 'Open', () => go(`/goal/${newId}`));
    leave(existing ? `/goal/${existing.id}` : '/now');
  };

  const remove = async () => {
    if (!(await ask(`Delete “${g.title}” and everything logged for it, in every month?`, 'Delete', true))) return;
    const ids = new Set(g.conditions.map((c) => c.id));
    update((x) => ({ ...x, goals: x.goals.filter((y) => y.id !== g.id), entries: x.entries.filter((e) => !ids.has(e.conditionId)) }));
    location.replace('#/now'); // the detail screen behind it is gone too
  };
  const openEnded = existing?.schedule === 'monthly' && !existing.months;
  const stopped = openEnded && existing.endMonth != null;
  const stop = () => {
    update((x) => ({ ...x, goals: x.goals.map((y) => (y.id === g.id ? { ...y, endMonth: stopped ? undefined : addMonths(now, 1) } : y)) }));
    leave(`/goal/${g.id}`);
  };

  return (
    <SubScreen title={existing ? 'Edit goal' : 'New goal'} back={existing ? `/goal/${existing.id}` : '/now'} footer={<button className="primary" onClick={save}>Save</button>}>
      {accounts.length === 0 && (
        <div className="banner warn"><Icon name="alert" /><span>Add a card or account first, so conditions can point at it. <button className="link" onClick={quickAccount}>Add one</button></span></div>
      )}
      <label className="field">
        <span className="field-label">Name</span>
        <input className="input" value={g.title} placeholder="e.g. ČSOB: free account" onChange={(e) => setG({ ...g, title: e.target.value })} />
      </label>
      <div className="field">
        <span className="field-label" id="reward-label">Reward, in money (optional)</span>
        <div className="row two">
          <input className="input" inputMode="decimal" aria-labelledby="reward-label" value={rewardText} placeholder="e.g. 500" onChange={(e) => setRewardText(e.target.value)} />
          <select className="input" aria-label="Reward currency" value={rewardCur} onChange={(e) => setRewardCur(e.target.value)}>
            {[...new Set([...MAIN_CURRENCIES, rewardCur])].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <span className="hint">{g.schedule === 'monthly' ? (perMonth || !fixed ? 'Paid for every month met.' : 'Paid once the run is earned.') : 'Paid once, when it is met.'}</span>
      </div>
      <label className="field">
        <span className="field-label">Note: what it gets you (optional)</span>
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
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.bank ? ` (${a.bank})` : ''}</option>)}
                </select>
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
      {retargeted.length > 0 && (
        <div className="banner info" role="status">
          <Icon name="history" />
          <span>
            {retargeted.map((r) => `${r.c.kind === 'count' ? 'Payments' : 'Target'} changed ${r.from ?? '–'} → ${r.to}`).join('; ')}.{' '}
            {alsoPast ? 'Applies to every month, so earlier results may change.' : `Applies from ${monthLabel(now)}; earlier months keep their result.`}
            <label className="toggle"><input type="checkbox" checked={alsoPast} onChange={(e) => setAlsoPast(e.target.checked)} /><span>Also change earlier months</span></label>
          </span>
        </div>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}

      {existing && (
        <div className="panel">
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
