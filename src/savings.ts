// The savings calculator: rates from research/savings.json (bundled at build time) and the pure maths on them.
// Unit-tested in savings.test.ts.

import raw from '../research/savings.json';
import type { Phase, SavingsAccount, SavingsData, Tier, Variant } from '../research/savingsTypes.ts';
import { type Combo, type Finder, type Plan, type PlanRow, daysBetween, nextId, parseAmount } from './logic';

export type { Combo, Finder, Phase, Plan, PlanRow, SavingsAccount, Tier, Variant };
export const SAVINGS = raw as unknown as SavingsData;

/** Withheld by the bank from interest paid to a person. */
export const TAX = 0.15;
export const PERIODS = [3, 6, 12, 24];
export const CUSTOM = 'custom';

export const findAccount = (id: string) => SAVINGS.accounts.find((a) => a.id === id);
export const findVariant = (a: SavingsAccount | undefined, id?: string) => a?.variants.find((v) => v.id === id) ?? a?.variants[0];

/** Shown until the user makes their own. */
export const EXAMPLE: Plan = {
  total: 1_000_000, months: 12,
  combos: [
    { id: 1, rows: [{ id: 1, account: 'csob-sporeni-s-bonusem', amount: 500_000 }, { id: 2, account: 'mbank-msporici-plus', amount: 500_000 }] },
    { id: 2, rows: [
      { id: 1, account: 'kb-sporici-ucet', amount: 250_000 },
      { id: 2, account: 'rb-bonusovy-sporici', amount: 250_000 },
      { id: 3, account: 'csas-sporici-ucet', amount: 500_000 },
    ] },
  ],
};

export const comboLetter = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : String(i + 1));
export const comboName = (i: number) => `Combination ${comboLetter(i)}`;

/** One year's gross interest on a balance, slice by slice. */
export function yearly(tiers: Tier[], balance: number): number {
  let from = 0, sum = 0;
  for (const t of tiers) {
    const to = Math.min(balance, t.upTo ?? Infinity);
    if (to > from) sum += ((to - from) * t.rate) / 100;
    from = Math.max(from, to);
  }
  return sum;
}

const utcDay = (d: Date) => d.toISOString().slice(0, 10);

/** The day `n` months after `day`; the last day of the month when it is shorter. */
export function plusMonths(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(Date.UTC(y!, m! + n, 0)).getUTCDate();
  return utcDay(new Date(Date.UTC(y!, m! - 1 + n, Math.min(d!, last))));
}

/** First day each phase no longer applies, for an account opened on `start`; the last one never ends. */
function phaseEnds(phases: Phase[], start: string): string[] {
  let at = start;
  return phases.map((p) => {
    if (p.months != null) at = plusMonths(at, p.months);
    else if (p.until != null) { const next = utcDay(new Date(Date.parse(p.until) + 86_400_000)); at = next > at ? next : at; }
    else at = '9999-12-31';
    return at;
  });
}

export type RowResult = { gross: number; tax: number; net: number; phases: { phase: Phase; from: string }[] };

/**
 * Interest on `amount` put in on `start` and left for `months`. Each month earns a twelfth of the yearly rate, and a
 * month in which the rate changes is split by days. With `reinvest`, each month's interest after tax stays in the account.
 */
export function rowInterest(phases: Phase[], amount: number, months: number, start: string, reinvest = false): RowResult {
  const ends = phaseEnds(phases, start);
  const used: RowResult['phases'] = [];
  let balance = amount, gross = 0;
  for (let m = 0; m < months; m++) {
    const from = plusMonths(start, m), to = plusMonths(start, m + 1);
    const days = daysBetween(from, to);
    let at = from, month = 0;
    phases.forEach((phase, i) => {
      const end = ends[i]! < to ? ends[i]! : to;
      if (end <= at) return;
      if (used.at(-1)?.phase !== phase) used.push({ phase, from: at });
      month += (yearly(phase.tiers, balance) / 12) * (daysBetween(at, end) / days);
      at = end;
    });
    gross += month;
    if (reinvest) balance += month * (1 - TAX);
  }
  const tax = gross * TAX;
  return { gross, tax, net: gross - tax, phases: used };
}

/** The rates a row uses: the bank's, or the user's own. Null when the account is no longer listed. */
export function rowPhases(r: PlanRow): Phase[] | null {
  if (r.account === CUSTOM) {
    const { rate = 0, upTo, above = 0 } = r.custom ?? {};
    return [{ tiers: upTo ? [{ upTo, rate }, { rate: above }] : [{ rate }] }];
  }
  return findVariant(findAccount(r.account), r.variant)?.phases ?? null;
}

export type ComboResult = {
  rows: (RowResult | null)[];
  gross: number; tax: number; net: number;
  rate: number;       // net gain as % p.a. of the whole amount to place
  left: number;       // still to allocate; negative = too much
  payments: number;   // card payments a month, all banks together
  income: number;     // CZK to receive a month, all banks together
  complete: boolean;  // everything allocated to accounts that are still listed, so it can be compared
};

export function comboResult(c: Combo, p: Pick<Plan, 'total' | 'months' | 'reinvest'>, start: string): ComboResult {
  const rows = c.rows.map((r) => { const ph = rowPhases(r); return ph && rowInterest(ph, r.amount, p.months, start, p.reinvest); });
  const sum = (k: 'gross' | 'tax' | 'net') => rows.reduce((s, r) => s + (r?.[k] ?? 0), 0);
  const variants = c.rows.filter((r) => r.amount > 0).map((r) => findVariant(findAccount(r.account), r.variant));
  const left = Math.round((p.total - c.rows.reduce((s, r) => s + r.amount, 0)) * 100) / 100;
  const net = sum('net');
  return {
    rows, gross: sum('gross'), tax: sum('tax'), net, left,
    rate: p.total > 0 && p.months > 0 ? (net / p.total) * (12 / p.months) * 100 : 0,
    payments: variants.reduce((s, v) => s + (v?.payments ?? 0), 0),
    income: variants.reduce((s, v) => s + (v?.income ?? 0), 0),
    complete: left === 0 && p.total > 0 && rows.every(Boolean),
  };
}

/** The complete combination with the highest net gain; null when fewer than two can be compared. */
export function bestCombo(rs: ComboResult[]): number | null {
  const done = rs.flatMap((r, i) => (r.complete ? [i] : []));
  return done.length < 2 ? null : done.reduce((b, i) => (rs[i]!.net > rs[b]!.net ? i : b));
}

export const SKIP = 'skip';
export const MAX_ACCOUNTS = 5;
export const FINDER: Finder = { max: 3, use: {} };

export type OwnRate = { key: string; label: string; custom: NonNullable<PlanRow['custom']> };

/** Own rates with the same name are one account; without a name, the same numbers are. */
function ownKey(c: PlanRow['custom'] = {}): string {
  const name = c.name?.trim();
  return `${CUSTOM}:${name ? name.toLocaleLowerCase('cs') : JSON.stringify([c.rate ?? 0, c.upTo ?? 0, c.upTo ? c.above ?? 0 : 0])}`;
}

export type AccountLine = { key: string; bank: string; product?: string; cells: number[][] };

/** The comparison table's account lines: every account used anywhere, and per combination which of its rows hold it. */
export function accountLines(combos: Combo[]): AccountLine[] {
  const out = new Map<string, AccountLine>();
  combos.forEach((c, i) => c.rows.forEach((r, k) => {
    const a = findAccount(r.account);
    const own = r.account === CUSTOM;
    const key = a ? a.id : own ? ownKey(r.custom) : '';
    let line = out.get(key);
    if (!line) {
      line = { key, bank: a?.bank ?? (own ? r.custom?.name?.trim() || 'Own rate' : 'No account chosen'), product: a?.product, cells: combos.map(() => []) };
      out.set(key, line);
    }
    line.cells[i]!.push(k);
  }));
  return [...out.values()];
}

/** Where the best value is, to highlight; nowhere when fewer than two can be compared or all are equal. */
export function bestCells(values: (number | null)[], pick: 'max' | 'min'): boolean[] {
  const known = values.filter((v) => v != null);
  const top = Math[pick](...known);
  return values.map((v) => v === top && known.some((k) => k !== top));
}

/**
 * The user's own rates in any combination, for the finder. Rates with the same name are one account, and the one entered
 * furthest down counts, so an account can't be used twice; without a name, the same numbers are one account.
 */
export function ownRates(combos: Combo[]): OwnRate[] {
  const out = new Map<string, OwnRate>();
  for (const r of combos.flatMap((c) => c.rows)) {
    const c = r.custom;
    if (r.account !== CUSTOM || !c || !((c.rate ?? 0) > 0 || (c.upTo && (c.above ?? 0) > 0))) continue;
    const name = c.name?.trim();
    const key = ownKey(c);
    out.set(key, { key, label: `${name || 'Own rate'} · ${tiersText(rowPhases(r)![0]!.tiers)}`, custom: c });
  }
  return [...out.values()];
}

/**
 * The split of the total with the highest net gain, within the finder's limits; null when no account may be used.
 * Gain is a sum of functions made of straight pieces, so some best split has every account but one exactly at a rate
 * limit: trying those, with each account in turn taking the remainder, finds it. Among splits within about 1 Kč per
 * account it prefers fewer accounts. Interest on interest is ignored here (it moves the best split by very little).
 */
export function findBest(p: Pick<Plan, 'total' | 'months'>, f: Finder, start: string, own: OwnRate[] = []): PlanRow[] | null {
  if (!(p.total > 0)) return null;
  const sources: { row: Omit<PlanRow, 'id' | 'amount'>; phases: Phase[]; payments?: number; income?: number }[] = [
    ...SAVINGS.accounts.filter((a) => f.use[a.id] !== SKIP).map((a) => {
      const v = findVariant(a, f.use[a.id])!;
      return { row: { account: a.id, variant: v.id }, phases: v.phases, payments: v.payments, income: v.income };
    }),
    ...own.filter((o) => f.use[o.key] !== SKIP).map((o) => {
      const row = { account: CUSTOM, custom: o.custom };
      return { row, phases: rowPhases({ ...row, id: 0, amount: 0 })! };
    }),
  ];
  const options = sources.map((v) => {
    const gain = (x: number) => rowInterest(v.phases, x, p.months, start).net;
    const limits = [...new Set(v.phases.flatMap((ph) => ph.tiers.flatMap((t) => (t.upTo && t.upTo < p.total ? [t.upTo] : []))))].sort((x, y) => x - y);
    // Net gain at every limit and at the total; straight lines in between.
    const points = [0, ...limits, p.total].map((x) => ({ x, y: gain(x) }));
    const at = (x: number) => {
      const i = Math.max(1, points.findIndex((q) => q.x >= x));
      const a0 = points[i - 1]!, b0 = points[i]!;
      return a0.y + ((b0.y - a0.y) * (x - a0.x)) / (b0.x - a0.x);
    };
    return { row: v.row, at, fills: points.slice(1, -1), payments: v.payments ?? 0, income: v.income ?? 0 };
  }).filter((o) => o.payments <= (f.payments ?? Infinity) && o.income <= (f.income ?? Infinity));

  let best: { score: number; rows: PlanRow[] } | null = null;
  const picked: { i: number; amount: number }[] = [];
  /** `rest`: which account takes the remainder; -1 = none yet. */
  const walk = (i: number, left: number, y: number, rest: number, payments: number, income: number) => {
    const n = picked.length + (rest >= 0 ? 1 : 0);
    if (rest >= 0) {
      const score = y + options[rest]!.at(left) - n;
      if (!best || score > best.score + 1e-6) {
        best = { score, rows: [...picked, { i: rest, amount: left }].sort((a, b) => b.amount - a.amount || a.i - b.i)
          .map((q, k) => ({ ...options[q.i]!.row, id: k + 1, amount: q.amount })) };
      }
    }
    if (n >= f.max) return;
    for (let j = i; j < options.length; j++) {
      const o = options[j]!;
      if (o.payments > payments || o.income > income) continue;
      if (rest < 0) walk(j + 1, left, y, j, payments - o.payments, income - o.income);
      for (const q of o.fills) {
        if (q.x >= left) break; // something must remain for the account that takes the remainder
        picked.push({ i: j, amount: q.x });
        walk(j + 1, left - q.x, y + q.y, rest, payments - o.payments, income - o.income);
        picked.pop();
      }
    }
  };
  walk(0, p.total, 0, -1, f.payments ?? Infinity, f.income ?? Infinity);
  return (best as { rows: PlanRow[] } | null)?.rows ?? null;
}

/** Do two combinations hold the same accounts, conditions and amounts? */
export const sameRows = (a: PlanRow[], b: PlanRow[]) => {
  const kind = (r: PlanRow) => (r.account === CUSTOM ? [r.custom?.name?.trim() ?? '', rowPhases(r)] : findVariant(findAccount(r.account), r.variant)?.id ?? null);
  const key = (rs: PlanRow[]) => JSON.stringify(rs.map((r) => JSON.stringify([r.account, kind(r), r.amount])).sort());
  return key(a) === key(b);
};

/** A rate typed by the user: '4,5' → 4.5. 0 is allowed; null when it isn't a rate. */
export function parseRate(s: string): number | null {
  const n = parseAmount(s, true);
  return n != null && n >= 0 && n <= 100 ? n : null;
}

export const formatRate = (n: number) => `${n.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
const short = (n: number) => n.toLocaleString('cs-CZ').replace(/\s/g, ' ');

/** '4,00 % up to 400 000 Kč, then 2,00 % up to 1 000 000 Kč, then 0,15 %' */
export const tiersText = (tiers: Tier[]) =>
  tiers.map((t, i) => `${i ? 'then ' : ''}${formatRate(t.rate)}${t.upTo ? ` up to ${short(t.upTo)} Kč` : ''}`).join(', ');

export const newRowId = (c: Combo) => nextId(c.rows);
