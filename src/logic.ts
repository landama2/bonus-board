// Pure logic for the monthly goals app: data model, month and date arithmetic, derived progress.
// Nothing here touches the DOM or storage, so it is all unit-tested.

export type Account = {
  id: number;
  name: string;
  bank?: string;
  color?: string;
  archived?: boolean;
  currencies?: string[]; // ISO 4217 codes the account holds; first is the main one. Missing = ['CZK'].
};

export type ConditionKind = 'count' | 'spend' | 'deposit' | 'balance' | 'check';

export type Condition = {
  id: number;
  kind: ConditionKind;
  accountId?: number; // required for every kind but check
  target?: number;    // count: payments; spend/deposit/balance: amount in `currency`; check: unused
  currency?: string;  // spend/deposit/balance: one of the account's currencies. Missing = 'CZK'.
  label?: string;     // check: what to do
};

/**
 * monthly: every calendar month from `month`, until stopped (`endMonth`) or for `months` months.
 * once:    only in `month`.
 * window:  one period from `start` to `end` (dates, both included); progress adds up over the whole period.
 */
export type Schedule = 'monthly' | 'once' | 'window';

export type Goal = {
  id: number;
  title: string;
  benefit?: string;
  conditions: Condition[]; // all must be met
  schedule: Schedule;
  month: string;           // monthly: first month; once: its month; window: month of `start`
  endMonth?: string;       // monthly: stopped, first month no longer active
  months?: number;         // monthly: fixed run of this many months
  required?: number;       // monthly fixed run: months that must be met for the reward (missing = all)
  perMonth?: boolean;      // monthly: every month met pays out on its own (e.g. 500 Kč per month), so no month is "required"
  start?: string;          // window: 'YYYY-MM-DD'
  end?: string;            // window: 'YYYY-MM-DD', included
  offer?: string;          // id of the offer (research/promos.json) it was added from
  reward?: Reward;         // what meeting it pays; `benefit` stays as a free-text note
  signUpBy?: string;       // 'YYYY-MM-DD': last day to open the account (from the offer)
  keepOpenUntil?: string;  // 'YYYY-MM-DD': don't close the account before this, or the bonus is clawed back
  payoutLagDays?: number;  // the bank pays about this many days after the period ends
  /** Earlier targets, oldest first: months before `until` count against `targets` (by condition id). */
  pastTargets?: { until: string; targets: Record<number, number | undefined> }[];
  order: number;
};

/**
 * once:     paid once for the goal's month or window (or an open-ended monthly goal's month, see perMonth);
 * perMonth: paid for every month met;
 * perRun:   paid once when a fixed run of months is earned (`runStatus`).
 */
export type Reward = { amount: number; currency: string; cadence: 'once' | 'perMonth' | 'perRun' };

/** One logged payment, amount or balance. Entries saved together by one Log payment share a `txId` and undo together. */
export type Entry = { id: number; month: string; conditionId: number; value: number; date: string; txId?: number };

/** The user's answer to "Did it arrive?" for one earned period of a goal (`key`: its month, window end or 'run'). */
export type Payout = { goalId: number; key: string; status: 'arrived' | 'missing'; date: string };

export type Data = { version: 3; accounts: Account[]; goals: Goal[]; entries: Entry[]; payouts?: Payout[] };

export const EMPTY: Data = { version: 3, accounts: [], goals: [], entries: [] };

/** Days before a month or a window ends (today included) when unmet goals count as "behind". */
export const BEHIND_DAYS = 5;

// ---------- months ('YYYY-MM') ----------

export const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function addMonths(m: string, n: number): string {
  const [y, mo] = m.split('-').map(Number);
  return monthOf(new Date(y!, mo! - 1 + n, 1));
}

/** Whole months from `a` to `b` ('2026-11' → '2027-01' is 2). */
export function monthsBetween(a: string, b: string): number {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb! - ya!) * 12 + (mb! - ma!);
}

export const isMonth = (s: string | null | undefined): s is string => !!s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export function daysInMonth(m: string): number {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y!, mo!, 0).getDate();
}

/** Days left in the current month, today included (1 on the last day). */
export const daysLeft = (now: Date) => daysInMonth(monthOf(now)) - now.getDate() + 1;

export function monthLabel(m: string, short = false): string {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y!, mo! - 1, 1).toLocaleDateString('en-GB', short ? { month: 'short' } : { month: 'long', year: 'numeric' });
}

// ---------- dates ('YYYY-MM-DD', local calendar days) ----------

export const dayOf = (d: Date) => `${monthOf(d)}-${String(d.getDate()).padStart(2, '0')}`;

export const isDay = (s: string | null | undefined): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && dayOf(new Date(`${s}T12:00`)) === s;

// Noon UTC, so day arithmetic never trips over daylight saving.
const utc = (s: string) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)), 12);

export function addDays(s: string, n: number): string {
  const d = new Date(utc(s) + n * 86_400_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** Days from `a` to `b` (same day is 0). */
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86_400_000);

export function dayLabel(s: string, withYear = false): string {
  return new Date(`${s}T12:00`).toLocaleDateString('en-GB', withYear ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
}

// ---------- currencies and amounts ----------

/** Offered first when picking a currency; every other one is listed after them. */
export const MAIN_CURRENCIES = ['CZK', 'EUR', 'USD'];

/** Every currency the browser knows, main ones first. */
export function allCurrencies(): string[] {
  const known = (Intl as typeof Intl & { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('currency') ?? [];
  return [...MAIN_CURRENCIES, ...known.filter((c) => !MAIN_CURRENCIES.includes(c))];
}

let names: Intl.DisplayNames | null = null;
export function currencyName(code: string): string {
  try { names ??= new Intl.DisplayNames(['en'], { type: 'currency' }); return names.of(code) ?? code; } catch { return code; }
}

export const accountCurrencies = (a: Account | undefined) => (a?.currencies?.length ? a.currencies : ['CZK']);
export const conditionCurrency = (c: Condition) => c.currency ?? 'CZK';

/** Short symbol for buttons: 'Kč', '€', '$', else the code. */
export function currencySymbol(code: string): string {
  try {
    const sym = new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0).find((p) => p.type === 'currency')?.value;
    return sym || code;
  } catch { return code; }
}

/** '5 000 Kč', '200 €', '12,50 $'; whole amounts without decimals. */
export function formatMoney(n: number, currency = 'CZK'): string {
  const digits = Number.isInteger(n) ? 0 : 2;
  try {
    return n.toLocaleString('cs-CZ', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits });
  } catch {
    return `${n.toLocaleString('cs-CZ', { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${currency}`;
  }
}

export const formatKc = (n: number) => formatMoney(n, 'CZK');

/**
 * '1 250,50', '1250.5 Kč', '€ 200' -> 1250.5 / 200. Max 2 decimals.
 * Null when it isn't an amount above 0, or with `signed` (balances), when it isn't a number at all.
 */
export function parseAmount(s: string, signed = false): number | null {
  const neg = /^\s*[-−]/.test(s);
  const t = s.replace(/[^\d.,]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t) * (neg ? -1 : 1);
  if (signed) return n === 0 ? 0 : n;
  return n > 0 ? n : null;
}

export const isMoney = (k: ConditionKind) => k === 'spend' || k === 'deposit' || k === 'balance';

// ---------- schedules ----------

/** Monthly goal: first month it is no longer active, if it has an end. */
export function lastMonthExclusive(g: Goal): string | undefined {
  const run = g.months ? addMonths(g.month, g.months) : undefined;
  if (run && g.endMonth) return run < g.endMonth ? run : g.endMonth;
  return run ?? g.endMonth;
}

export function isActive(g: Goal, m: string): boolean {
  switch (g.schedule) {
    case 'once': return g.month === m;
    case 'window': return !!g.start && !!g.end && g.start.slice(0, 7) <= m && m <= g.end.slice(0, 7);
    case 'monthly': {
      const end = lastMonthExclusive(g);
      return g.month <= m && (!end || m < end);
    }
  }
}

/** No longer shown as current: stopped or finished. */
export function isFinished(g: Goal, now: Date): boolean {
  const m = monthOf(now);
  switch (g.schedule) {
    case 'once': return g.month < m;
    case 'window': return !!g.end && g.end < dayOf(now);
    case 'monthly': { const end = lastMonthExclusive(g); return !!end && end <= m; }
  }
}

export const activeGoals = (d: Data, m: string) =>
  d.goals.filter((g) => isActive(g, m)).sort((a, b) => a.order - b.order);

export const needsAccount = (k: ConditionKind) => k !== 'check';

/** The entries that count for a condition of `g` in month `m`: that month's, or the whole window's. */
export function entriesFor(d: Data, g: Goal, c: Condition, m: string): Entry[] {
  return d.entries.filter((e) => e.conditionId === c.id && (g.schedule === 'window' || e.month === m));
}

/** Latest entry by date, then by when it was logged. */
const latest = (es: Entry[]) => es.reduce<Entry | undefined>((a, e) => (!a || e.date > a.date || (e.date === a.date && e.id > a.id) ? e : a), undefined);

export type Progress = { done: number; target: number; met: boolean; logged: boolean };

/** The condition's target in month `m`: an earlier one when the goal was changed "from a later month on". */
export function targetAt(g: Goal, c: Condition, m: string): number | undefined {
  const v = g.pastTargets?.find((p) => m < p.until && c.id in p.targets);
  return v ? v.targets[c.id] : c.target;
}

/** How far a condition is in month `m` (or in the goal's window): `done` vs `target`. */
export function progress(d: Data, g: Goal, c: Condition, m: string): Progress {
  const es = entriesFor(d, g, c, m);
  const target = c.kind === 'check' ? 1 : (targetAt(g, c, m) ?? 0);
  let done: number;
  switch (c.kind) {
    case 'count': done = es.length; break;
    case 'check': done = es.length ? 1 : 0; break;
    case 'balance': done = latest(es)?.value ?? 0; break; // the balance logged last stands for the period's end
    default: done = es.reduce((s, e) => s + e.value, 0);
  }
  const logged = es.length > 0;
  return { done, target, logged, met: c.kind === 'balance' ? logged && done >= target : done >= target };
}

export const goalMet = (d: Data, g: Goal, m: string) => g.conditions.every((c) => progress(d, g, c, m).met);

/** Window goal: days left until it ends, today included (0 once it is over). */
export const windowDaysLeft = (g: Goal, now: Date) => (g.end ? Math.max(0, daysBetween(dayOf(now), g.end) + 1) : 0);

/** Behind = shown in the current month, inside the last BEHIND_DAYS days of the month (or of the window), and not met. */
export function behind(d: Data, m: string, now: Date): Goal[] {
  if (m !== monthOf(now)) return [];
  return activeGoals(d, m).filter((g) => {
    if (g.schedule === 'window') {
      if (!g.start || g.start > dayOf(now)) return false;
      const left = windowDaysLeft(g, now);
      if (left < 1 || left > BEHIND_DAYS) return false;
    } else if (daysLeft(now) > BEHIND_DAYS) return false;
    return !goalMet(d, g, m);
  });
}

// ---------- pace and status ----------

/** First and last day of goal `g`'s period in month `m`: the month, or the whole window. */
export const periodOf = (g: Goal, m: string): [string, string] =>
  g.schedule === 'window' && g.start && g.end ? [g.start, g.end] : [`${m}-01`, `${m}-${daysInMonth(m)}`];

/** Share of the period gone by before today: 0 on its first day, 1 once it is over. */
export function elapsed(g: Goal, m: string, now: Date): number {
  const [a, b] = periodOf(g, m);
  const t = dayOf(now);
  return t <= a ? 0 : t > b ? 1 : daysBetween(a, t) / (daysBetween(a, b) + 1);
}

/** How far below the straight line (as a share of the target) still counts as on track. */
export const GRACE = 0.15;

/** Payments and spend build up over the period, so they have a pace; the other kinds are a one-off. */
export const hasPace = (c: Condition) => c.kind === 'count' || c.kind === 'spend';

/**
 * met · missed / unlogged (period over) · at-risk (last BEHIND_DAYS days, not met) ·
 * behind (under the pace line minus GRACE) · on-track · open (not started, or nothing with a pace).
 */
export type Status = 'met' | 'missed' | 'unlogged' | 'at-risk' | 'behind' | 'on-track' | 'open';

export function status(d: Data, g: Goal, m: string, now: Date): Status {
  if (goalMet(d, g, m)) return 'met';
  const [a, b] = periodOf(g, m);
  const today = dayOf(now);
  if (today > b) return nothingLogged(d, g, m) ? 'unlogged' : 'missed';
  if (today < a) return 'open';
  if (behind(d, m, now).some((x) => x.id === g.id)) return 'at-risk';
  const share = elapsed(g, m, now);
  const open = g.conditions.filter((c) => !progress(d, g, c, m).met);
  if (open.some((c) => hasPace(c) && progress(d, g, c, m).done < (c.target ?? 0) * (share - GRACE))) return 'behind';
  return open.every(hasPace) ? 'on-track' : 'open';
}

/** Most urgent first; used to order the Month screen all month long. */
export const URGENCY: Status[] = ['at-risk', 'behind', 'missed', 'unlogged', 'open', 'on-track', 'met'];

// ---------- logging once for every goal ----------

/** Payment and spend conditions on `accountId` that a payment on `day` counts towards. */
export function countsTowards(d: Data, accountId: number, day: string): { g: Goal; c: Condition }[] {
  const m = day.slice(0, 7);
  return activeGoals(d, m)
    .filter((g) => g.schedule !== 'window' || (!!g.start && !!g.end && g.start <= day && day <= g.end))
    .flatMap((g) => g.conditions.filter((c) => c.accountId === accountId && hasPace(c)).map((c) => ({ g, c })));
}

/** One payment (or `count` of them) logged once: an entry per condition, all with one txId so they undo together. */
export function logPayment(d: Data, items: { c: Condition }[], day: string, count: number, amount: number | null): { data: Data; txId: number } {
  const txId = Math.max(0, ...d.entries.map((e) => e.txId ?? 0)) + 1;
  let id = nextId(d.entries);
  const entries = items.flatMap(({ c }) => c.kind === 'count'
    ? Array.from({ length: count }, () => ({ id: id++, month: day.slice(0, 7), conditionId: c.id, value: 1, date: day, txId }))
    : amount ? [{ id: id++, month: day.slice(0, 7), conditionId: c.id, value: amount, date: day, txId }] : []);
  return { data: { ...d, entries: [...d.entries, ...entries] }, txId };
}

// ---------- rewards ledger ----------

/** Days after a period ends that a payout is expected when the goal doesn't say: about a month. */
export const DEFAULT_PAYOUT_DAYS = 30;

/**
 * One reward a goal earned or lost: a month met (per-month rewards), a window or one-month goal, or a fixed run.
 * `due` is when the money should be in the account; `status` comes from the user's answer, else from the date.
 */
export type Earning = {
  g: Goal; key: string; label: string; amount: number; currency: string; end: string; due: string;
  status: 'waiting' | 'due' | 'arrived' | 'missing' | 'lost';
};

export function earnings(d: Data, now: Date): Earning[] {
  const today = dayOf(now);
  const cur = monthOf(now);
  const out: Earning[] = [];
  for (const g of d.goals) {
    const r = g.reward;
    if (!r) continue;
    const push = (key: string, label: string, end: string, met: boolean) => {
      const due = addDays(end, g.payoutLagDays ?? DEFAULT_PAYOUT_DAYS);
      const answer = d.payouts?.find((p) => p.goalId === g.id && p.key === key)?.status;
      out.push({ g, key, label, amount: r.amount, currency: r.currency, end, due, status: !met ? 'lost' : answer ?? (due <= today ? 'due' : 'waiting') });
    };
    const monthEnd = (m: string) => `${m}-${daysInMonth(m)}`;
    if (g.schedule === 'window') {
      // Decided once the window is over, or as soon as it is met.
      if (g.end && (g.end < today || goalMet(d, g, g.end.slice(0, 7)))) push(g.end, dayLabel(g.end, true), g.end, goalMet(d, g, g.end.slice(0, 7)));
    } else if (g.schedule === 'once' || r.cadence === 'once') {
      if (g.month < cur || goalMet(d, g, g.month)) push(g.month, monthLabel(g.month), monthEnd(g.month), goalMet(d, g, g.month));
    } else if (r.cadence === 'perRun') {
      const run = runStatus(d, g, cur, now);
      const last = addMonths(g.month, (g.months ?? 1) - 1);
      if (run && (run.earned || !run.reachable)) push('run', `${monthLabel(g.month)} – ${monthLabel(last)}`, monthEnd(last), run.earned);
    } else {
      const stop = lastMonthExclusive(g);
      for (let m = g.month; m <= cur && (!stop || m < stop); m = addMonths(m, 1)) {
        const met = goalMet(d, g, m);
        if (met || m < cur) push(m, monthLabel(m), monthEnd(m), met);
      }
    }
  }
  return out.sort((a, b) => b.end.localeCompare(a.end));
}

/** Sums by currency of the earnings in `xs` matching `pred`. */
export const totalOf = (xs: Earning[], pred: (e: Earning) => boolean): Money =>
  xs.filter(pred).reduce<Money>((a, e) => { a[e.currency] = (a[e.currency] ?? 0) + e.amount; return a; }, {});

/** Back-fill a month that was never logged as met: entries that just meet every condition, dated its last day. */
export function backfillMet(d: Data, g: Goal, m: string): Data {
  const date = g.schedule === 'window' && g.end ? g.end : `${m}-${daysInMonth(m)}`;
  let id = nextId(d.entries);
  const add = g.conditions.flatMap((c) => {
    const p = progress(d, g, c, m);
    if (p.met) return [];
    const n = c.kind === 'count' ? p.target - p.done : 1;
    const value = c.kind === 'count' || c.kind === 'check' ? 1 : c.kind === 'balance' ? p.target : p.target - p.done;
    return Array.from({ length: n }, () => ({ id: id++, month: date.slice(0, 7), conditionId: c.id, value, date }));
  });
  return { ...d, entries: [...d.entries, ...add] };
}

// ---------- coming up ----------

/** One date to keep in mind; `uid` stays the same across exports so calendars update instead of duplicating. */
export type Deadline = { date: string; title: string; detail: string; uid: string; goalId: number };

/** Period ends of goals not met yet, sign-up deadlines, keep-open dates and expected payouts, from today on. */
export function deadlines(d: Data, now: Date, days = 60): Deadline[] {
  const today = dayOf(now);
  const until = addDays(today, days);
  const cur = monthOf(now);
  const out: Deadline[] = [];
  const add = (date: string | undefined, g: Goal, kind: string, title: string, detail: string) => {
    if (date && date >= today && date <= until) out.push({ date, title, detail, uid: `${kind}-${g.id}-${date}@bonus-board`, goalId: g.id });
  };
  for (const g of d.goals) {
    for (const m of [cur, addMonths(cur, 1)]) {
      if (!isActive(g, m) || goalMet(d, g, m)) continue;
      const end = periodOf(g, m)[1];
      if (g.schedule === 'window' && m !== end.slice(0, 7)) continue; // a window ends once
      add(end, g, 'end', g.title, g.schedule === 'window' ? 'Last day of the period' : `Last day to meet it for ${monthLabel(m)}`);
    }
    add(g.signUpBy, g, 'signup', g.title, 'Last day to sign up');
    add(g.keepOpenUntil, g, 'keep', g.title, 'Keep the account open until today');
  }
  for (const e of earnings(d, now)) {
    if (e.status === 'waiting') add(e.due, e.g, `payout-${e.key}`, e.g.title, `${formatMoney(e.amount, e.currency)} should arrive (${e.label})`);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

/** An iCalendar file of all-day events, one per deadline. `stamp`: 'YYYYMMDDTHHMMSSZ'. */
export function icsOf(xs: Deadline[], stamp: string): string {
  const esc = (t: string) => t.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
  const day = (s: string) => s.replace(/-/g, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bonus Board//EN', 'CALSCALE:GREGORIAN',
    ...xs.flatMap((x) => [
      'BEGIN:VEVENT', `UID:${x.uid}`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day(x.date)}`, `DTEND;VALUE=DATE:${day(addDays(x.date, 1))}`,
      `SUMMARY:${esc(`${x.title}: ${x.detail}`)}`, 'END:VEVENT',
    ]),
    'END:VCALENDAR', '',
  ].join('\r\n');
}

// ---------- money at stake ----------

/** Amounts by currency: { CZK: 914, EUR: 50 }. */
export type Money = Record<string, number>;

/**
 * Rough Kč per unit, for the "≈ Kč" total only (the app stays offline, so no live rates).
 * ponytail: fixed table, December 2026; move it into research/ (refreshed weekly) if it drifts.
 */
export const APPROX_CZK: Record<string, number> = { CZK: 1, EUR: 24.5, USD: 21 };

/** The rewards in play in month `m`: met (secured), still possible (open, by status) and lost. */
export function stakes(d: Data, m: string, now: Date) {
  const secured: Money = {}, open: Money = {}, lost: Money = {};
  const byState: Partial<Record<Status, Money>> = {};
  const add = (x: Money, r: Reward) => { x[r.currency] = (x[r.currency] ?? 0) + r.amount; };
  for (const g of activeGoals(d, m)) {
    const r = g.reward;
    if (!r) continue;
    const st = status(d, g, m, now);
    const run = r.cadence === 'perRun' ? runStatus(d, g, m, now) : null;
    if (run ? run.earned : st === 'met') add(secured, r);
    else if (run ? !run.reachable : st === 'missed' || st === 'unlogged') add(lost, r);
    else { add(open, r); add((byState[st] ??= {}), r); }
  }
  return { secured, open, lost, byState };
}

export const sumMoney = (...xs: Money[]): Money =>
  xs.reduce<Money>((a, x) => { for (const [c, n] of Object.entries(x)) a[c] = (a[c] ?? 0) + n; return a; }, {});

/** In Kč where a rate is known: { czk, rest } with the currencies that have none. */
export function toCzk(x: Money): { czk: number; approx: boolean; rest: Money } {
  let czk = 0, approx = false;
  const rest: Money = {};
  for (const [c, n] of Object.entries(x)) {
    if (APPROX_CZK[c]) { czk += n * APPROX_CZK[c]!; approx ||= c !== 'CZK'; } else rest[c] = n;
  }
  return { czk: Math.round(czk), approx, rest };
}

/** "≈ 2 139 Kč" (converted, the default) or "914 Kč + 50 €" (per currency). */
export function moneyText(x: Money, perCurrency: boolean): string {
  const each = (y: Money) => Object.entries(y).filter(([, n]) => n).map(([c, n]) => formatMoney(n, c));
  if (perCurrency) return each(x).join(' + ') || formatMoney(0);
  const { czk, approx, rest } = toCzk(x);
  return [`${approx ? '≈ ' : ''}${formatMoney(czk)}`, ...each(rest)].join(' + ');
}

/** Fixed monthly run: months met so far vs. needed, and whether the reward is still reachable. */
export type Run = { index: number; months: number; required: number; met: number; reachable: boolean; earned: boolean; perMonth: boolean };
export function runStatus(d: Data, g: Goal, m: string, now: Date): Run | null {
  if (g.schedule !== 'monthly' || !g.months) return null;
  const cur = monthOf(now);
  const months = Array.from({ length: g.months }, (_, i) => addMonths(g.month, i));
  const met = months.filter((x) => goalMet(d, g, x)).length;
  const open = months.filter((x) => x >= cur && !goalMet(d, g, x)).length;
  const required = g.perMonth ? 1 : Math.min(g.required ?? g.months, g.months);
  return { index: monthsBetween(g.month, m) + 1, months: g.months, required, met, reachable: met + open >= required, earned: met >= required, perMonth: !!g.perMonth };
}

/** History cell: met, missed, still open, part of a window that ends later, or not active. */
export type Mark = 'met' | 'missed' | 'open' | 'unlogged' | 'span' | 'none';
// A past month with nothing logged for the goal: we can't tell a miss from not using the app.
const nothingLogged = (d: Data, g: Goal, m: string) => g.conditions.every((c) => !entriesFor(d, g, c, m).length);

export function mark(d: Data, g: Goal, m: string, now: Date): Mark {
  if (!isActive(g, m)) return 'none';
  if (g.schedule === 'window') {
    if (m < g.end!.slice(0, 7)) return 'span'; // the verdict is shown in the window's last month
    if (goalMet(d, g, m)) return 'met';
    return g.end! >= dayOf(now) ? 'open' : nothingLogged(d, g, m) ? 'unlogged' : 'missed';
  }
  if (goalMet(d, g, m)) return 'met';
  return m >= monthOf(now) ? 'open' : nothingLogged(d, g, m) ? 'unlogged' : 'missed';
}

// ---------- text ----------

export function conditionText(c: Condition, accounts: Account[]): string {
  const acc = accounts.find((a) => a.id === c.accountId)?.name ?? 'unknown account';
  const amount = formatMoney(c.target ?? 0, conditionCurrency(c));
  switch (c.kind) {
    case 'count': return `${c.target} payments with ${acc}`;
    case 'spend': return `Spend ${amount} with ${acc}`;
    case 'deposit': return `Receive ${amount} to ${acc}`;
    case 'balance': return `Balance at least ${amount} on ${acc} at the end`;
    case 'check': return c.label || 'Done';
  }
}

export function progressText(c: Condition, p: Progress): string {
  const cur = conditionCurrency(c);
  switch (c.kind) {
    case 'check': return p.done ? 'Done' : 'Not done';
    case 'count': return `${p.done} / ${p.target}`;
    case 'balance': return p.logged ? `Last logged ${formatMoney(p.done, cur)} · need ${formatMoney(p.target, cur)}` : 'No balance logged yet';
    default: return `${formatMoney(p.done, cur)} / ${formatMoney(p.target, cur)}`;
  }
}

export function scheduleText(g: Goal, now: Date): string {
  switch (g.schedule) {
    case 'once': return `Only ${monthLabel(g.month)}`;
    case 'window': return g.start && g.end ? `${dayLabel(g.start, true)} – ${dayLabel(g.end, true)}` : 'Date range';
    case 'monthly': {
      const pays = g.perMonth ? ', each month pays' : '';
      if (g.months) {
        const need = !g.perMonth && g.required && g.required < g.months ? `, ${g.required} must be met` : '';
        return `${g.months} ${g.months === 1 ? 'month' : 'months'} from ${monthLabel(g.month)}${need}${pays}`;
      }
      return g.endMonth && g.endMonth <= monthOf(now) ? 'Stopped' : `Every month${pays}`;
    }
  }
}

// ---------- validation ----------

/** Validation for the goal editor; null when the goal can be saved. */
export function goalError(g: Pick<Goal, 'title' | 'conditions'> & Partial<Goal>): string | null {
  if (!g.title.trim()) return 'Give the goal a name.';
  if (!g.conditions.length) return 'Add at least one condition.';
  for (const c of g.conditions) {
    if (needsAccount(c.kind) && c.accountId == null) return 'Pick an account for each condition.';
    if (c.kind === 'check' && !c.label?.trim()) return 'Describe each checkbox.';
    if (c.kind === 'balance') { if (!(c.target! >= 0)) return 'Each balance needs a target of 0 or more.'; }
    else if (c.kind !== 'check' && !(c.target! > 0)) return 'Each condition needs a target above 0.';
    if (c.kind === 'count' && !Number.isInteger(c.target)) return 'Number of payments must be a whole number.';
  }
  if (g.schedule === 'monthly' && g.months != null) {
    if (!Number.isInteger(g.months) || g.months < 1) return 'The number of months must be a whole number, 1 or more.';
    if (g.required != null && (!Number.isInteger(g.required) || g.required < 1 || g.required > g.months)) return `Months that must be met: a whole number from 1 to ${g.months}.`;
  }
  if (g.schedule === 'window') {
    if (!isDay(g.start)) return 'Pick the start date.';
    if (!isDay(g.end)) return 'Pick the end date, or the number of days.';
    if (g.end < g.start) return 'The end date must not be before the start.';
  }
  return null;
}

export const nextId = (xs: { id: number }[]) => Math.max(0, ...xs.map((x) => x.id)) + 1;

// ---------- stored data and backup ----------

const SYMBOLS: Record<string, string> = { 'kč': 'CZK', czk: 'CZK', '€': 'EUR', eur: 'EUR', '$': 'USD', usd: 'USD' };

/** The goal's usual cadence: each month of an open-ended or per-month goal, the run of a fixed one, else once. */
export const cadenceOf = (g: Goal): Reward['cadence'] =>
  g.schedule !== 'monthly' ? 'once' : g.perMonth || !g.months ? 'perMonth' : 'perRun';

/** "Fee waived (99 Kč)", "50 € cashback" → the first amount with a currency in `benefit`; undefined when there is none. */
export function parseReward(g: Goal): Reward | undefined {
  const m = g.benefit?.match(/(\d[\d\s]*(?:[.,]\d{1,2})?)\s*(kč|czk|€|eur|\$|usd)/i) ?? g.benefit?.match(/(€|\$)\s*(\d[\d\s]*(?:[.,]\d{1,2})?)/);
  if (!m) return undefined;
  const [num, sym] = /\d/.test(m[1]!) ? [m[1]!, m[2]!] : [m[2]!, m[1]!];
  const amount = Number(num.replace(/\s/g, '').replace(',', '.'));
  return amount > 0 ? { amount, currency: SYMBOLS[sym.toLowerCase()]!, cadence: cadenceOf(g) } : undefined;
}

type GoalV1 = Omit<Goal, 'schedule'> & { recurring?: boolean; schedule?: Schedule };

/** Brings stored data or a backup of any version up to the current one. Throws when it isn't ours. */
export function migrate(o: unknown): Data {
  const d = o as { version?: number; accounts?: unknown; goals?: unknown; entries?: unknown } | null;
  if (!d || (d.version !== 1 && d.version !== 2 && d.version !== 3) || !Array.isArray(d.accounts) || !Array.isArray(d.goals) || !Array.isArray(d.entries)) {
    throw new Error("That file isn't a goals backup.");
  }
  // v1 → v2: `recurring: boolean` became `schedule`; accounts and conditions without a currency are CZK.
  const goals = (d.goals as GoalV1[]).map(({ recurring, ...g }) => ({ ...g, schedule: g.schedule ?? (recurring === false ? 'once' : 'monthly') }) as Goal);
  // v2 → v3: a reward amount, read from the free-text benefit where it names one ("Fee waived (99 Kč)").
  const v3 = goals.map((g) => (d.version === 3 || g.reward ? g : { ...g, reward: parseReward(g) }));
  return { version: 3, accounts: d.accounts as Account[], goals: v3, entries: d.entries as Entry[] };
}

/** Parses a backup; throws an Error with a user-facing message when it isn't one. */
export function parseBackup(text: string): Data {
  let d: unknown;
  try { d = JSON.parse(text); } catch { throw new Error("That file isn't a goals backup."); }
  return migrate(d);
}
