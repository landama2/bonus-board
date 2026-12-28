// Rewards: which ones the goals have earned, when the bank should have paid them, and what has arrived.
// Earned rewards are derived from the goals; only the payments received are stored. Unit-tested in rewards.test.ts.

import {
  type Data, type Goal, type Payout, addDays, addMonths, dayOf, daysInMonth, goalMet, lastMonthExclusive, monthOf, nextId,
} from './logic';

/** Days after the end of a month or period a bank gets to pay, unless the goal says otherwise. */
export const PAY_DAYS = 30;

/** One reward earned and not received yet. */
export type Due = { goal: Goal; month: string; amount: number; by: string; overdue: boolean };

/** Whether the reward is for each month met, rather than one for the whole goal. */
export const paysMonthly = (g: Pick<Goal, 'schedule' | 'months' | 'perMonth'>) => g.schedule === 'monthly' && (!!g.perMonth || !g.months);

const monthEnd = (m: string) => `${m}-${daysInMonth(m)}`;

/** Met for good: a balance can still drop until its period is over. */
function secured(d: Data, g: Goal, m: string, end: string, today: string): boolean {
  return goalMet(d, g, m) && (end < today || !g.conditions.some((c) => c.kind === 'balance'));
}

/** The periods of `g` that earned its reward: the month it is filed under, and the day the period ends. */
function earned(d: Data, g: Goal, now: Date): { month: string; end: string }[] {
  const today = dayOf(now);
  if (g.schedule === 'window') return g.end && secured(d, g, g.end.slice(0, 7), g.end, today) ? [{ month: g.end.slice(0, 7), end: g.end }] : [];
  if (g.schedule === 'once') return secured(d, g, g.month, monthEnd(g.month), today) ? [{ month: g.month, end: monthEnd(g.month) }] : [];
  const stop = lastMonthExclusive(g);
  const met: { month: string; end: string }[] = [];
  for (let m = g.month; m <= monthOf(now) && (!stop || m < stop); m = addMonths(m, 1)) {
    if (secured(d, g, m, monthEnd(m), today)) met.push({ month: m, end: monthEnd(m) });
  }
  if (paysMonthly(g)) return met;
  if (met.length < Math.min(g.required ?? g.months!, g.months!)) return [];
  const last = addMonths(stop!, -1);
  return [{ month: last, end: monthEnd(last) }];
}

/** Rewards earned but not received, the longest due first. */
export function dueRewards(d: Data, now: Date): Due[] {
  const today = dayOf(now);
  return d.goals.filter((g) => g.reward).flatMap((g) => {
    const paid = (d.payouts ?? []).filter((p) => p.goalId === g.id);
    return earned(d, g, now)
      // A single reward is paid once, even if the goal's dates are changed afterwards.
      .filter(({ month }) => !paid.some((p) => !paysMonthly(g) || p.month === month))
      .map(({ month, end }) => { const by = addDays(end, g.payDays ?? PAY_DAYS); return { goal: g, month, amount: g.reward!, by, overdue: by < today }; });
  }).sort((a, b) => a.by.localeCompare(b.by) || a.goal.order - b.goal.order);
}

/** Records rewards as received. The title is copied, so the payment outlives its goal. */
export function receive(d: Data, xs: { due: Due; amount: number; date: string }[]): Data {
  const first = nextId(d.payouts ?? []);
  const added: Payout[] = xs.map(({ due, amount, date }, i) => ({ id: first + i, goalId: due.goal.id, title: due.goal.title, month: due.month, date, amount }));
  return { ...d, payouts: [...(d.payouts ?? []), ...added] };
}

export const total = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0);
