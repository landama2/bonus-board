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
  reward?: number;         // CZK the bank pays: for each month met (see paysMonthly in rewards.ts), else once
  payDays?: number;        // days after the month or period ends by which it should arrive. Missing = PAY_DAYS.
  offer?: string;          // id in research/promos.json of the offer it was made from
  offerSeen?: string;      // date of the offer data the user has seen; later changes to the offer are pointed out
  order: number;
};

/** A reward that arrived. */
export type Payout = {
  id: number;
  goalId?: number;         // missing once the goal is deleted
  title: string;           // the goal's title at the time
  month: string;           // the month the reward is for
  date: string;            // 'YYYY-MM-DD' it was received
  amount: number;          // CZK
};

/** Kinds of condition that are about activity on an account; their entries are shared between goals. */
export type AccountKind = Exclude<ConditionKind, 'check'>;

/**
 * One logged event. Either activity on an account (a payment, an amount spent or received, a balance), which counts
 * for every condition with the same account, kind and currency, in any goal; or a ticked checkbox of one condition.
 */
export type Entry = {
  id: number;
  month: string;          // 'YYYY-MM', the month of `date`
  date: string;           // 'YYYY-MM-DD'
  value: number;          // count and check: 1; otherwise the amount or balance
  accountId?: number;     // account activity
  kind?: AccountKind;     // account activity
  currency?: string;      // account activity of spend, deposit and balance. Missing = 'CZK'.
  conditionId?: number;   // checkbox
  note?: string;
};

/** One account in a savings combination (see src/savings.ts). */
export type PlanRow = {
  id: number;
  account: string;        // id in research/savings.json, or 'custom'
  variant?: string;       // missing = the account's first
  amount: number;         // CZK
  custom?: { name?: string; rate?: number; upTo?: number; above?: number }; // own rate: % p.a. up to a limit, and above it
};
export type Combo = { id: number; rows: PlanRow[] };
/** The savings calculator's inputs. */
export type Plan = { total: number; months: number; reinvest?: boolean; combos: Combo[]; finder?: Finder };
/** What "Find the best split" may use. */
export type Finder = {
  max: number;                 // accounts at most
  payments?: number;           // card payments a month at most, all banks together; missing = any
  income?: number;             // CZK received a month at most, all banks together; missing = any
  use: Record<string, string>; // account id (or an own rate's key) → variant id, or 'skip'; missing = the account's first variant
};

/** Offers the user doesn't want to see. */
export type OfferPrefs = {
  clientOf: string[]; // banks the user is with: their offers for new clients are hidden
  hidden: string[];   // ids of offers hidden one by one
  left?: Record<string, string>; // banks the user left → last day with an account there
  seen?: string;      // date of the offer data when the Offers tab was last opened; missing = never
};

export type Data = { version: 3; accounts: Account[]; goals: Goal[]; entries: Entry[]; savings?: Plan; payouts?: Payout[]; offers?: OfferPrefs };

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

/** The same day `n` months later, or that month's last day when it is shorter. */
export function addMonthsToDay(s: string, n: number): string {
  const m = addMonths(s.slice(0, 7), n);
  return `${m}-${String(Math.min(Number(s.slice(8)), daysInMonth(m))).padStart(2, '0')}`;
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

/** What a new entry for condition `c` is about: its account, kind and currency, or (checkbox) the condition itself. */
export function entrySubject(c: Condition): Pick<Entry, 'accountId' | 'kind' | 'currency' | 'conditionId'> {
  if (c.kind === 'check') return { conditionId: c.id };
  return { accountId: c.accountId, kind: c.kind, ...(isMoney(c.kind) ? { currency: conditionCurrency(c) } : {}) };
}

/** Whether entry `e` is about what condition `c` measures. */
export function countsFor(e: Entry, c: Condition): boolean {
  if (c.kind === 'check') return e.conditionId === c.id;
  return e.kind === c.kind && e.accountId === c.accountId && (!isMoney(c.kind) || (e.currency ?? 'CZK') === conditionCurrency(c));
}

/** The entries that count for a condition of `g` in month `m`: that month's, or those dated inside the window. */
export function entriesFor(d: Data, g: Goal, c: Condition, m: string): Entry[] {
  const inPeriod = g.schedule === 'window'
    ? (e: Entry) => (!g.start || e.date >= g.start) && (!g.end || e.date <= g.end)
    : (e: Entry) => e.month === m;
  return d.entries.filter((e) => countsFor(e, c) && inPeriod(e));
}

/** Changes an entry's amount, date or note; its month follows the date. */
export function editEntry(d: Data, id: number, to: Pick<Entry, 'value' | 'date' | 'note'>): Data {
  return { ...d, entries: d.entries.map((e) => (e.id === id ? { ...e, value: to.value, date: to.date, month: to.date.slice(0, 7), note: to.note?.trim() || undefined } : e)) };
}

/** Days after which the Month screen asks for a new backup. */
export const BACKUP_DAYS = 30;

/** Whether to ask for a backup: none for BACKUP_DAYS, or never and there is something that old to lose. `snoozed` and `last` are times in ms. */
export function backupDue(d: Data, last: number | null, snoozed: number | null, now: Date): boolean {
  if (snoozed && now.getTime() < snoozed) return false;
  const since = last ? dayOf(new Date(last)) : d.entries.reduce<string | undefined>((a, e) => (!a || e.date < a ? e.date : a), undefined);
  return d.goals.length > 0 && !!since && daysBetween(since, dayOf(now)) > BACKUP_DAYS;
}

/** Other goals active in `m` whose conditions read the same entries as `c` (none for a checkbox). */
export function sharedWith(d: Data, g: Goal, c: Condition, m: string): Goal[] {
  if (c.kind === 'check') return [];
  const probe = { id: 0, month: m, date: '', value: 0, ...entrySubject(c) };
  return activeGoals(d, m).filter((x) => x.id !== g.id && x.conditions.some((y) => countsFor(probe, y)));
}

/** Latest entry by date, then by when it was logged. */
const latest = (es: Entry[]) => es.reduce<Entry | undefined>((a, e) => (!a || e.date > a.date || (e.date === a.date && e.id > a.id) ? e : a), undefined);

export type Progress = { done: number; target: number; met: boolean; logged: boolean };

/** How far a condition is in month `m` (or in the goal's window): `done` vs `target`. */
export function progress(d: Data, g: Goal, c: Condition, m: string): Progress {
  const es = entriesFor(d, g, c, m);
  const target = c.kind === 'check' ? 1 : (c.target ?? 0);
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

/** The reminder banner's text for the goals that are behind: each goal has its own deadline, the month's end or its window's. */
export function behindText(late: Goal[], now: Date): { lead: string; text: string } {
  const left = late.map((g) => (g.schedule === 'window' ? windowDaysLeft(g, now) : daysLeft(now)));
  const first = Math.min(...left);
  const lead = first === 1 ? 'Last day' : `${first} days left`;
  if (left.every((n) => n === first)) return { lead, text: late.length === 1 ? '1 goal is behind.' : `${late.length} goals are behind.` };
  return { lead: `${late.length} goals are behind`, text: first === 1 ? 'the first ends today.' : `the first ends in ${first} days.` };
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
export type Mark = 'met' | 'missed' | 'open' | 'span' | 'none';
export function mark(d: Data, g: Goal, m: string, now: Date): Mark {
  if (!isActive(g, m)) return 'none';
  if (g.schedule === 'window') {
    if (m < g.end!.slice(0, 7)) return 'span'; // the verdict is shown in the window's last month
    if (goalMet(d, g, m)) return 'met';
    return g.end! >= dayOf(now) ? 'open' : 'missed';
  }
  if (goalMet(d, g, m)) return 'met';
  return m >= monthOf(now) ? 'open' : 'missed';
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
  if (g.reward != null && !(g.reward > 0)) return 'The reward must be an amount above 0, or left empty.';
  if (g.payDays != null && (!Number.isInteger(g.payDays) || g.payDays < 0)) return 'The days until the reward is paid must be a whole number.';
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

/** In a goal being edited: a condition on an account still to be added. Real ids start at 1. */
export const NEW_ACCOUNT = 0;

/** Adds the account at `bank` that the goal's NEW_ACCOUNT conditions ask for, if any, and points them at it. */
export function openAccount(data: Data, goal: Goal, bank: string, color: string): { data: Data; goal: Goal } {
  const on = goal.conditions.filter((c) => c.accountId === NEW_ACCOUNT);
  if (!on.length) return { data, goal };
  const id = nextId(data.accounts);
  const held = [...new Set(on.filter((c) => isMoney(c.kind)).map(conditionCurrency))];
  return {
    data: { ...data, accounts: [...data.accounts, { id, name: bank, bank, color, currencies: held.length ? held : ['CZK'] }] },
    goal: { ...goal, conditions: goal.conditions.map((c) => (c.accountId === NEW_ACCOUNT ? { ...c, accountId: id } : c)) },
  };
}

// ---------- stored data and backup ----------

type GoalV1 = Omit<Goal, 'schedule'> & { recurring?: boolean; schedule?: Schedule };
type EntryV2 = { id: number; month: string; conditionId: number; value: number; date: string };

/**
 * v2 → v3: entries pointed at one condition; account activity now points at the account, kind and currency.
 * The same payment was often logged once per goal, so within each account, kind, currency, date and value,
 * only as many entries are kept as the one condition that has the most of them (copies under other goals go).
 * Checkbox entries and entries of conditions that no longer exist are kept as they were / dropped.
 */
function shareEntries(goals: Goal[], entries: EntryV2[]): Entry[] {
  const conds = new Map(goals.flatMap((g) => g.conditions.map((c) => [c.id, c] as const)));
  const out: Entry[] = [];
  const groups = new Map<string, Map<number, Entry[]>>();
  for (const e of entries) {
    const c = conds.get(e.conditionId);
    if (!c) continue;
    if (c.kind === 'check') { out.push(e); continue; }
    const next: Entry = { id: e.id, month: e.month, date: e.date, value: e.value, ...entrySubject(c) };
    const key = JSON.stringify([next.accountId, next.kind, next.currency, next.date, next.value]);
    const byCond = groups.get(key) ?? new Map<number, Entry[]>();
    groups.set(key, byCond);
    byCond.set(c.id, [...(byCond.get(c.id) ?? []), next]);
  }
  for (const byCond of groups.values()) {
    out.push(...[...byCond.values()].reduce((a, b) => (b.length > a.length ? b : a)));
  }
  return out.sort((a, b) => a.id - b.id);
}

/** Brings stored data or a backup of any version up to the current one. Throws when it isn't ours. */
export function migrate(o: unknown): Data {
  const d = o as { version?: number; accounts?: unknown; goals?: unknown; entries?: unknown; savings?: unknown; payouts?: unknown; offers?: unknown } | null;
  if (!d || (d.version !== 1 && d.version !== 2 && d.version !== 3) || !Array.isArray(d.accounts) || !Array.isArray(d.goals) || !Array.isArray(d.entries)) {
    throw new Error("That file isn't a goals backup.");
  }
  // v1 → v2: `recurring: boolean` became `schedule`; accounts and conditions without a currency are CZK.
  const goals = (d.goals as GoalV1[]).map(({ recurring, ...g }) => ({ ...g, schedule: g.schedule ?? (recurring === false ? 'once' : 'monthly') }) as Goal);
  const entries = d.version === 3 ? (d.entries as Entry[]) : shareEntries(goals, d.entries as EntryV2[]);
  const savings = readPlan(d.savings);
  const payouts = Array.isArray(d.payouts) ? (d.payouts as (Payout | null)[]).filter((p): p is Payout =>
    !!p && Number.isInteger(p.id) && typeof p.title === 'string' && isMonth(p.month) && isDay(p.date) && Number.isFinite(p.amount)) : undefined;
  const texts = (xs: unknown) => (Array.isArray(xs) ? xs.filter((x): x is string => typeof x === 'string') : []);
  const prefs = d.offers as Partial<OfferPrefs> | null | undefined;
  const left = Object.entries(prefs?.left ?? {}).filter(([, day]) => isDay(day));
  const offers = prefs && { clientOf: texts(prefs.clientOf), hidden: texts(prefs.hidden), ...(left.length && { left: Object.fromEntries(left) }), ...(isDay(prefs.seen) && { seen: prefs.seen }) };
  return { version: 3, accounts: d.accounts as Account[], goals, entries, ...(savings && { savings }), ...(payouts && { payouts }), ...(offers && { offers }) };
}

/** The calculator's saved inputs, or undefined when missing or damaged (they are easy to enter again). */
function readPlan(o: unknown): Plan | undefined {
  const p = o as Plan | undefined;
  const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const ok = p && num(p.total) && Number.isInteger(p.months) && p.months > 0 && p.months <= 120 && Array.isArray(p.combos)
    && p.combos.every((c) => num(c?.id) && Array.isArray(c.rows) && c.rows.every((r) => num(r?.id) && typeof r.account === 'string' && num(r.amount)));
  if (!ok) return undefined;
  const { finder: f, ...rest } = p;
  const fine = f && Number.isInteger(f.max) && f.max > 0 && typeof f.use === 'object' && f.use
    && (f.payments == null || num(f.payments)) && (f.income == null || num(f.income));
  return fine ? p : rest;
}

/** Parses a backup; throws an Error with a user-facing message when it isn't one. */
export function parseBackup(text: string): Data {
  let d: unknown;
  try { d = JSON.parse(text); } catch { throw new Error("That file isn't a goals backup."); }
  return migrate(d);
}
