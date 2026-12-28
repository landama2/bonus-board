import { askNumber, notify, toast } from '../Dialog';
import Icon from '../Icon';
import { type Data, dayLabel, dayOf, formatKc, monthLabel, parseAmount } from '../logic';
import { type Due, dueRewards, paysMonthly, receive, total } from '../rewards';
import { update } from '../store';

const removePayouts = (ids: number[]) => update((d) => ({ ...d, payouts: (d.payouts ?? []).filter((p) => !ids.includes(p.id)) }));

function record(xs: { due: Due; amount: number; date: string }[]) {
  let ids: number[] = [];
  update((d) => {
    const next = receive(d, xs);
    ids = next.payouts!.slice(-xs.length).map((p) => p.id);
    return next;
  });
  toast(xs.length === 1 ? `${formatKc(xs[0]!.amount)} received` : `${xs.length} rewards received`, 'Undo', () => removePayouts(ids));
}

/** What the goals have earned: still to come, overdue, and received. Nothing until a goal has a reward amount. */
export default function Rewards({ d, now }: { d: Data; now: Date }) {
  const today = dayOf(now);
  const due = dueRewards(d, now);
  const overdue = due.filter((x) => x.overdue);
  const paid = [...(d.payouts ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  if (!d.goals.some((g) => g.reward) && !paid.length) return null;
  const year = today.slice(0, 4);

  const receiveOne = async (x: Due) => {
    const s = await askNumber(`How much arrived for “${x.goal.title}”? (CZK)`, 'Received', String(x.amount).replace('.', ','));
    if (s == null) return;
    const amount = parseAmount(s);
    if (amount == null) return notify('Enter an amount in CZK, e.g. 500 or 499,50.');
    record([{ due: x, amount, date: today }]);
  };
  // Mostly for months from before the reward was entered, so they are dated when they were due.
  const receiveOverdue = () => record(overdue.map((x) => ({ due: x, amount: x.amount, date: x.by })));

  return (
    <section className="panel">
      <h2>Rewards</h2>
      <div className="facts">
        <div className="fact"><span>Received in {year}</span><strong>{formatKc(total(paid.filter((p) => p.date.startsWith(year))))}</strong><small>{formatKc(total(paid))} in total</small></div>
        <div className={'fact' + (overdue.length ? ' soon' : '')}><span>Still to come</span><strong>{formatKc(total(due))}</strong><small>{overdue.length ? `${formatKc(total(overdue))} overdue` : 'Nothing overdue'}</small></div>
      </div>
      {due.length > 0 && (
        <ul className="plain">
          {due.map((x) => (
            <li key={`${x.goal.id}-${x.month}`}>
              <span className="reward-text">
                <strong>{x.goal.title}</strong>
                <span className={x.overdue ? 'overdue' : 'muted'}>
                  {formatKc(x.amount)}{paysMonthly(x.goal) && ` for ${monthLabel(x.month)}`} · {x.overdue ? 'overdue since' : 'expected by'} {dayLabel(x.by, true)}
                </span>
              </span>
              <button className="quick" aria-label={`Received: ${x.goal.title}, ${monthLabel(x.month)}`} onClick={() => receiveOne(x)}>Received</button>
            </li>
          ))}
        </ul>
      )}
      {overdue.length > 1 && <button className="secondary" onClick={receiveOverdue}>All {overdue.length} overdue have arrived</button>}
      {paid.length > 0 && (
        <details className="ended">
          <summary>Received ({paid.length})</summary>
          <ul className="plain">
            {paid.map((p) => (
              <li key={p.id}>
                <span className="reward-text"><strong>{p.title}</strong><span className="muted">{formatKc(p.amount)} · {dayLabel(p.date, true)}</span></span>
                <button className="icon-btn small" aria-label={`Delete ${formatKc(p.amount)} for ${p.title}`} onClick={() => { removePayouts([p.id]); toast('Payment deleted', 'Undo', () => update((x) => ({ ...x, payouts: [...(x.payouts ?? []), p] }))); }}><Icon name="trash" size={18} /></button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
