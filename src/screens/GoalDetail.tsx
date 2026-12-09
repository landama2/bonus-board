import { Fragment } from 'react';
import Icon from '../Icon';
import { addMonths, dayLabel, formatMoney, goalMet, isActive, mark, monthLabel, monthOf, runStatus, scheduleText, status } from '../logic';
import { DATA } from '../offers';
import { go } from '../route';
import { SubScreen } from '../Shell';
import { useData } from '../store';
import { GoalCard } from './Month';

/** One goal: its card for the month with every entry, the run of months, the money, its dates and its offer. */
export default function GoalDetail({ id, month }: { id: number; month: string }) {
  const d = useData();
  const g = d.goals.find((x) => x.id === id);
  if (!g) return <SubScreen title="Goal" back="/now"><p className="empty">This goal no longer exists.</p></SubScreen>;
  const now = new Date();
  // Show the month asked for while the goal runs in it; else the month it last (or first) runs in.
  const m = isActive(g, month) ? month : g.schedule === 'window' && g.end ? g.end.slice(0, 7) : g.schedule === 'once' ? g.month : month;
  const run = runStatus(d, g, m, now);
  const months = g.months ? Array.from({ length: g.months }, (_, i) => addMonths(g.month, i)) : [];
  const offer = g.offer ? DATA.promos.find((p) => p.id === g.offer) : undefined;
  const r = g.reward;
  const money = (n: number) => (r ? formatMoney(n, r.currency) : '');
  // Earned so far: each month met (per-month rewards), the run once earned, or the one period.
  const earned = !r ? null
    : r.cadence === 'perMonth' ? (run ? run.met : 0) * r.amount
      : r.cadence === 'perRun' ? (run?.earned ? r.amount : 0)
        : goalMet(d, g, m) ? r.amount : 0;
  // Still possible: months from this one on that aren't met yet, or the run while it can still be earned.
  const ahead = months.filter((x) => x >= monthOf(now) && !goalMet(d, g, x)).length;
  const possible = !r || !run ? null : r.cadence === 'perMonth' ? ahead * r.amount : run.reachable && !run.earned ? r.amount : 0;
  const dates: [string, string][] = [
    ['When', scheduleText(g, now)],
    ...(g.signUpBy ? [['Sign up by', dayLabel(g.signUpBy, true)] as [string, string]] : []),
    ...(g.keepOpenUntil ? [['Keep the account until', dayLabel(g.keepOpenUntil, true)] as [string, string]] : []),
    ...(g.payoutLagDays ? [['Paid out', `about ${g.payoutLagDays} days after the period ends`] as [string, string]] : []),
  ];

  return (
    <SubScreen title="Goal" back="/now" footer={<button className="primary" onClick={() => go(`/goal/${g.id}/edit?m=${m}`)}>Edit goal</button>}>
      {g.schedule === 'monthly' && !g.months && (
        <p className="month-nav detail-nav">
          <button className="icon-btn small" aria-label="Previous month" onClick={() => go(`/goal/${g.id}?m=${addMonths(m, -1)}`)}><Icon name="back" /></button>
          <span>{monthLabel(m)}</span>
          <button className="icon-btn small" aria-label="Next month" onClick={() => go(`/goal/${g.id}?m=${addMonths(m, 1)}`)}><Icon name="next" /></button>
        </p>
      )}
      <GoalCard d={d} g={g} m={m} st={status(d, g, m, now)} now={now} expanded />

      {months.length > 0 && (
        <section className="panel">
          <h2>{run?.perMonth ? 'Each month met pays' : `${run?.required ?? months.length} of ${months.length} months needed`}</h2>
          {run && !run.perMonth && !run.earned && run.reachable && (() => {
            const missed = months.filter((x) => x < monthOf(now) && !goalMet(d, g, x)).length;
            const slack = run.months - run.required - missed;
            return <p className="hint">{slack > 0 ? `You can miss ${slack} more ${slack === 1 ? 'month' : 'months'}.` : 'Every remaining month must be met.'}</p>;
          })()}
          <ol className="run-strip">
            {months.map((x, i) => {
              const k = mark(d, g, x, now);
              return (
                <li key={x} className={k + (x === m ? ' current' : '')}>
                  <button aria-current={x === m ? 'date' : undefined} onClick={() => go(`/goal/${g.id}?m=${x}`)}>
                    <span>{i + 1}</span><span aria-hidden>{k === 'met' ? '✓' : k === 'missed' ? '✗' : k === 'unlogged' ? '?' : ''}</span>
                    <span className="sr-only">{monthLabel(x)}: {k === 'met' ? 'met' : k === 'missed' ? 'missed' : k === 'unlogged' ? 'nothing logged' : 'to come'}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {r && (
        <section className="panel">
          <h2>Money</h2>
          <dl className="facts-list">
            <dt>Reward</dt><dd>{money(r.amount)}{r.cadence === 'perMonth' ? ' a month' : r.cadence === 'perRun' ? ' for the run' : ''}</dd>
            <dt>Earned so far</dt><dd>{money(earned ?? 0)}</dd>
            {possible != null && <><dt>Still possible</dt><dd>{money(Math.max(0, possible))}</dd></>}
          </dl>
        </section>
      )}

      <section className="panel">
        <h2>Dates</h2>
        <dl className="facts-list">{dates.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>
      </section>

      {offer && (
        <button className="row-card" onClick={() => go(`/offer/${offer.id}`)}>
          <span className="swatch"><Icon name="gift" /></span>
          <span className="text"><span className="name">Offer terms and sources</span><span className="sub">{offer.bank} · {offer.product}</span></span>
          <Icon name="next" />
        </button>
      )}
    </SubScreen>
  );
}
