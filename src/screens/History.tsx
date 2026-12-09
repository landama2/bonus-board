import { ask } from '../Dialog';
import {
  type Data, type Earning, type Goal, type Mark, addMonths, backfillMet, dayLabel, dayOf, earnings, formatMoney, isActive, mark, monthLabel, monthOf,
  moneyText, progress, totalOf,
} from '../logic';
import { go } from '../route';
import { TabScreen } from '../Shell';
import { update, useData } from '../store';

const answer = (e: Earning, status: 'arrived' | 'missing') => update((x) => ({
  ...x, payouts: [...(x.payouts ?? []).filter((p) => !(p.goalId === e.g.id && p.key === e.key)), { goalId: e.g.id, key: e.key, status, date: dayOf(new Date()) }],
}));

/** A missed month that came close on payments: "4/5". */
function nearMiss(d: Data, g: Goal, m: string): string | null {
  for (const c of g.conditions) {
    const p = progress(d, g, c, m);
    if (c.kind === 'count' && !p.met && p.target && p.done / p.target >= 0.6) return `${p.done}/${p.target}`;
  }
  return null;
}

/** Earned this year, what to confirm, what's still to come, and by card. */
function Ledger({ d, now }: { d: Data; now: Date }) {
  const year = String(now.getFullYear());
  const all = earnings(d, now);
  const xs = all.filter((e) => e.end.startsWith(year));
  const split = localStorage.getItem('goals.perCurrency') === '1';
  const t = (pred: (e: Earning) => boolean) => moneyText(totalOf(xs, pred), split);
  const earned = (e: Earning) => e.status !== 'lost';
  const due = all.filter((e) => e.status === 'due' || e.status === 'missing');
  const waiting = all.filter((e) => e.status === 'waiting');
  if (!all.length) return null;
  // Earned by card: the bank of the goal's first card or account.
  const byCard = new Map<string, Earning[]>();
  for (const e of xs.filter(earned)) {
    const acc = d.accounts.find((a) => a.id === e.g.conditions.find((c) => c.accountId)?.accountId);
    const k = acc?.bank ?? acc?.name ?? 'Other';
    byCard.set(k, [...(byCard.get(k) ?? []), e]);
  }
  const amount = (e: Earning) => formatMoney(e.amount, e.currency);
  return (
    <>
      <section className="hero" aria-label={`Rewards in ${year}`}>
        <p className="hero-big"><strong>{t(earned)}</strong> earned in {year}</p>
        <p className="hero-sub">
          <span className="secured">{t((e) => e.status === 'arrived')} paid out</span>
          <span>{t((e) => e.status === 'waiting' || e.status === 'due' || e.status === 'missing')} to come</span>
          <span>{t((e) => e.status === 'lost')} missed</span>
        </p>
      </section>

      {due.length > 0 && <h2 className="section-label">Did it arrive?</h2>}
      {due.map((e) => (
        <section className="panel payout" key={`${e.g.id}-${e.key}`}>
          <p><strong>{amount(e)}</strong> · {e.g.title}<br /><span className="muted">{e.label} · {e.status === 'missing' ? 'not there yet when you last checked' : `expected by ${dayLabel(e.due, true)}`}</span></p>
          <div className="row two">
            <button className="secondary" onClick={() => answer(e, 'arrived')}>Arrived</button>
            {e.status === 'due' && <button className="secondary" onClick={() => answer(e, 'missing')}>Not yet</button>}
          </div>
        </section>
      ))}

      {waiting.length > 0 && (
        <details className="others">
          <summary>{waiting.length} waiting for payout · {moneyText(totalOf(waiting, () => true), split)}</summary>
          <ul className="plain">{waiting.map((e) => <li key={`${e.g.id}-${e.key}`}><span>{e.g.title} · {e.label}</span><span className="muted">{amount(e)} by {dayLabel(e.due)}</span></li>)}</ul>
        </details>
      )}

      {byCard.size > 1 && (
        <details className="others">
          <summary>Earned by bank</summary>
          <ul className="plain">{[...byCard].map(([k, es]) => <li key={k}><span>{k}</span><span>{moneyText(totalOf(es, () => true), split)}</span></li>)}</ul>
        </details>
      )}
    </>
  );
}

const SYMBOL: Record<Mark, string> = { met: '✓', missed: '✗', open: '•', unlogged: '?', span: '…', none: '–' };
const LABEL: Record<Mark, string> = { met: 'met', missed: 'missed', open: 'in progress', unlogged: 'nothing logged', span: 'period continues', none: 'not active' };

export default function History() {
  const d = useData();
  const now = new Date();
  const cur = monthOf(now);
  const first = d.goals.reduce((min, g) => (g.month < min ? g.month : min), cur);
  // Newest first, up to 12 months, not before the first goal started.
  const months = Array.from({ length: 12 }, (_, i) => addMonths(cur, -i)).filter((m) => m >= first);
  const goals = [...d.goals].filter((g) => months.some((m) => isActive(g, m))).sort((a, b) => a.order - b.order);

  return (
    <TabScreen tab="rewards" title="Rewards">
      <Ledger d={d} now={now} />
      {goals.length > 0 && <h2 className="section-label">Month by month</h2>}
      {goals.length === 0 ? <p className="empty">Nothing yet. Your goals show up here month by month.</p> : (
        <>
          <div className="history-wrap">
            <table className="history">
              <thead>
                <tr>
                  <th scope="col" className="goal-col">Goal</th>
                  {months.map((m) => (
                    <th scope="col" key={m}>
                      <button className="link" onClick={() => go(`/now?m=${m}`)}>{monthLabel(m, true)}{m.endsWith('-01') || m === cur ? <small>{m.slice(2, 4)}</small> : null}</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {goals.map((g) => (
                  <tr key={g.id}>
                    <th scope="row" className="goal-col">{g.title}</th>
                    {months.map((m) => {
                      const k = mark(d, g, m, now);
                      const near = k === 'missed' ? nearMiss(d, g, m) : null;
                      // "?" back-fills: the month was never logged, so let the user say it was met.
                      const fill = async () => {
                        if (await ask(`Mark ${monthLabel(m)} as met for “${g.title}”? It logs what the conditions need, dated the month’s last day.`, 'Mark met')) update((x) => backfillMet(x, g, m));
                      };
                      return (
                        <td key={m} className={near ? 'near' : k} title={`${monthLabel(m)}: ${near ? `missed, ${near}` : LABEL[k]}`}>
                          {k === 'unlogged'
                            ? <button className="cell-btn" onClick={fill}><span aria-hidden>?</span><span className="sr-only">{monthLabel(m)}: nothing logged. Mark as met</span></button>
                            : <><span aria-hidden>{near ?? SYMBOL[k]}</span><span className="sr-only">{near ? `missed, ${near}` : LABEL[k]}</span></>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="totals">
                  <th scope="row" className="goal-col">Met</th>
                  {months.map((m) => {
                    // Only goals with a verdict that month: a window counts in the month it ends.
                    const ks = goals.map((g) => mark(d, g, m, now)).filter((k) => k !== 'none' && k !== 'span' && k !== 'unlogged');
                    return <td key={m}>{ks.length ? `${ks.filter((k) => k === 'met').length}/${ks.length}` : ''}</td>;
                  })}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="legend">✓ met · 4/5 close miss · ✗ missed · ? nothing logged (tap to mark it met) · • still open · … a date range that ends later · – not running. Tap a month to open it.</p>
        </>
      )}
    </TabScreen>
  );
}
