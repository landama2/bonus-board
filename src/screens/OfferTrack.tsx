import { useState } from 'react';
import { toast } from '../Dialog';
import {
  type Goal, addDays, conditionCurrency, conditionText, dayLabel, dayOf, daysBetween, formatMoney, isMoney, needsAccount, nextId, parseAmount,
} from '../logic';
import { DATA, goalFromOffer } from '../offers';
import { go } from '../route';
import { SubScreen } from '../Shell';
import { load, update, useData } from '../store';

/**
 * Offer → goal in three questions: opened yet (and when), which card counts (a new one prefilled from the bank
 * by default), and what it pays. "Not yet" also adds a sign-up to-do that runs until the offer's sign-up deadline.
 */
export default function OfferTrack({ id }: { id: string }) {
  const d = useData();
  const p = DATA.promos.find((x) => x.id === id);
  const today = dayOf(new Date());
  const sameBank = d.accounts.filter((a) => !a.archived && p && a.bank?.toLowerCase() === p.bank.toLowerCase());
  const [opened, setOpened] = useState(false);
  const [since, setSince] = useState(today);
  const [card, setCard] = useState<number | 'new'>(sameBank[0]?.id ?? 'new');
  const [cardName, setCardName] = useState(p ? `${p.bank} ${p.product}` : '');
  const [rewardText, setRewardText] = useState('');
  const [keepOpen, setKeepOpen] = useState('');
  const [lag, setLag] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [draft] = useState(() => (p ? goalFromOffer(p, new Date(), () => 0) : null));
  if (!p || !draft) return <SubScreen title="Track an offer" back="/offers"><p className="empty">This offer can’t be tracked as a goal.</p></SubScreen>;
  const reward = draft.reward;
  const needsCard = draft.conditions.some((c) => needsAccount(c.kind));

  const submit = () => {
    const amount = rewardText.trim() ? parseAmount(rewardText) : reward?.amount;
    if (amount === null) return setError('Enter the reward as an amount, e.g. 500, or leave it empty.');
    if (needsCard && card === 'new' && !cardName.trim()) return setError('Name the card, e.g. “UniCredit Visa”.');
    if (lag.trim() && !/^\d+$/.test(lag.trim())) return setError('Payout: a number of days, e.g. 30, or leave it empty.');
    const start = opened ? since : today;
    const x = load();
    const accountId = !needsCard ? undefined : card === 'new' ? nextId(x.accounts) : card;
    let cid = nextId([...x.goals.flatMap((g) => g.conditions)]);
    const base = goalFromOffer(p, new Date(`${start}T12:00`), () => cid++)!;
    const goalId = nextId(x.goals);
    const order = Math.max(-1, ...x.goals.map((g) => g.order)) + 1;
    const goal: Goal = {
      ...base, id: goalId, order,
      conditions: base.conditions.map((c) => (needsAccount(c.kind) ? { ...c, accountId } : c)),
      reward: amount ? { amount, currency: reward?.currency ?? 'CZK', cadence: base.reward?.cadence ?? 'once' } : undefined,
      keepOpenUntil: keepOpen || undefined, payoutLagDays: lag.trim() ? Number(lag) : undefined,
      signUpBy: undefined, // opened: past it; not yet: the sign-up to-do below carries the deadline
    };
    const goals = [goal];
    // Not opened yet: a to-do until the sign-up deadline (or for 30 days), so the deadline shows on Now.
    if (!opened) {
      const end = p.validUntil && p.validUntil >= today ? p.validUntil : addDays(today, 30);
      goals.push({ id: goalId + 1, order: order + 1, title: `Sign up: ${p.bank} ${p.product}`, schedule: 'window', month: today.slice(0, 7), start: today, end, offer: p.id,
        conditions: [{ id: cid++, kind: 'check', label: `Open ${p.product} at ${p.bank}` }] });
    }
    const currencies = [...new Set(['CZK', ...goal.conditions.filter((c) => isMoney(c.kind)).map(conditionCurrency)])];
    update((y) => ({
      ...y,
      accounts: card === 'new' && needsCard ? [...y.accounts, { id: accountId!, name: cardName.trim(), bank: p.bank, currencies }] : y.accounts,
      goals: [...y.goals, ...goals],
    }));
    toast(`Tracking ${p.bank} ${p.product}`, 'Undo', () => update((y) => ({
      ...y, goals: y.goals.filter((g) => !goals.some((n) => n.id === g.id)), accounts: card === 'new' ? y.accounts.filter((a) => a.id !== accountId) : y.accounts,
    })));
    location.replace(`#/goal/${goalId}`); // Back from the goal returns to the offer, not to this form
  };

  return (
    <SubScreen title="Track this offer" back={`/offer/${p.id}`} footer={<button className="primary" onClick={submit}>Start tracking</button>}>
      <p className="lead">{p.bank} · {p.product}</p>

      <div className="field">
        <span className="field-label">Have you opened the account?</span>
        <div className="segmented">
          <button aria-pressed={!opened} onClick={() => setOpened(false)}>Not yet</button>
          <button aria-pressed={opened} onClick={() => setOpened(true)}>Yes</button>
        </div>
        {opened ? (
          <label className="field">
            <span className="field-label">Opened on (the offer’s days count from here)</span>
            <input className="input" type="date" value={since} max={today} onChange={(e) => setSince(e.target.value || today)} />
          </label>
        ) : (
          <p className="hint">{p.validUntil && p.validUntil >= today
            ? `Adds a to-do: sign up by ${dayLabel(p.validUntil, true)} (${daysBetween(today, p.validUntil)} days).`
            : 'Adds a to-do to sign up within 30 days.'}</p>
        )}
      </div>

      {needsCard && (
        <div className="field">
          <label className="field">
            <span className="field-label">Which card or account counts?</span>
            <select className="input" value={card} onChange={(e) => setCard(e.target.value === 'new' ? 'new' : Number(e.target.value))}>
              <option value="new">New: {p.bank} card or account</option>
              {d.accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}{a.bank ? ` (${a.bank})` : ''}</option>)}
            </select>
          </label>
          {card === 'new' && (
            <label className="field">
              <span className="field-label">Its name</span>
              <input className="input" value={cardName} onChange={(e) => setCardName(e.target.value)} />
            </label>
          )}
        </div>
      )}

      <section className="panel">
        <h2>What you’ll track</h2>
        <ul className="plain">{draft.conditions.map((c) => <li key={c.id}>{conditionText(c, d.accounts).replace(/ (with|to|on) unknown account/, '')}</li>)}</ul>
        <label className="field">
          <span className="field-label">Reward in {reward?.currency ?? 'CZK'}{reward?.cadence === 'perMonth' ? ', a month' : ''} (optional)</span>
          <input className="input" inputMode="decimal" value={rewardText} placeholder={reward ? formatMoney(reward.amount, reward.currency) : 'e.g. 500'} onChange={(e) => setRewardText(e.target.value)} />
        </label>
        <div className="row two">
          <label className="field">
            <span className="field-label">Keep the account until (optional)</span>
            <input className="input" type="date" value={keepOpen} min={today} onChange={(e) => setKeepOpen(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Paid out after, in days (optional)</span>
            <input className="input" inputMode="numeric" value={lag} placeholder="e.g. 30" onChange={(e) => setLag(e.target.value)} />
          </label>
        </div>
      </section>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="link" onClick={() => go(`/goal/new?offer=${encodeURIComponent(p.id)}`)}>Set up every detail in the full editor instead</button>
    </SubScreen>
  );
}
