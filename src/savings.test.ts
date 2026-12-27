import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkSavings } from '../research/savings.ts';
import type { SavingsData } from '../research/savingsTypes.ts';
import { parseBackup } from './logic';
import { DATA } from './offers';
import {
  type Finder, type Phase, type Plan, EXAMPLE, FINDER, SAVINGS, accountLines, bestCells, bestCombo, comboResult, findAccount, findBest, findVariant, ownRates, parseRate, plusMonths, rowInterest, sameRows, tiersText, yearly,
} from './savings';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≠ ${b}`);
const own = (id: number, amount: number, rate: number) => ({ id, account: 'custom', amount, custom: { rate } });

test('the committed rates are valid, and the checker catches bad ones', () => {
  const offers = new Set(DATA.promos.map((p) => p.id));
  assert.deepEqual(checkSavings(JSON.parse(readFileSync(new URL('../research/savings.json', import.meta.url), 'utf8')) as SavingsData, offers), []);
  const a = structuredClone(SAVINGS.accounts[0]!);
  a.offerId = 'nope';
  a.links = { product: '', rates: 'http://x' };
  a.variants[0]!.phases = [{ tiers: [{ upTo: 100, rate: 4 }, { upTo: 50, rate: 1 }, { upTo: 200, rate: 1 }] }, { months: 3, tiers: [{ rate: 40 }] }];
  const errs = checkSavings({ updated: '2026-12-27', accounts: [a, a] }, offers).join('\n');
  for (const s of ['duplicate id', 'links.product', 'links.rates', 'no promotion', 'rising upTo', 'last tier must have no upTo', 'needs either months or until', 'last phase must run on', 'sensible']) assert.ok(errs.includes(s), s);
});

test('each slice of the balance earns its own rate', () => {
  const tiers = [{ upTo: 250_000, rate: 4.41 }, { upTo: 500_000, rate: 4.11 }, { rate: 3.51 }];
  near(yearly(tiers, 250_000), 11_025);
  near(yearly(tiers, 500_000), 21_300);
  near(yearly(tiers, 600_000), 24_810);
  assert.equal(yearly(tiers, 0), 0);
  assert.equal(tiersText(tiers), '4,41 % up to 250 000 Kč, then 4,11 % up to 500 000 Kč, then 3,51 %');
});

test('tax, period and leaving the interest in', () => {
  const flat: Phase[] = [{ tiers: [{ rate: 4 }] }];
  const y = rowInterest(flat, 100_000, 12, '2026-12-27');
  near(y.gross, 4000); near(y.tax, 600); near(y.net, 3400);
  near(rowInterest(flat, 100_000, 3, '2026-12-27').net, 850);
  near(rowInterest(flat, 100_000, 12, '2026-12-27', true).net, 100_000 * ((1 + 0.04 * 0.85 / 12) ** 12 - 1));
});

test('rates that change: after some months, and in the middle of one', () => {
  const kb = findVariant(findAccount('kb-sporici-ucet'), 'bonus')!;
  const r = rowInterest(kb.phases, 250_000, 12, '2026-12-27');
  near(r.gross, 250_000 * (0.042 * 3 + 0.03 * 9) / 12);
  assert.deepEqual(r.phases.map((p) => p.from), ['2026-12-27', '2027-03-27']);
  // April 2027 has 30 days: 15 at 6 %, 15 at 0 %.
  near(rowInterest([{ until: '2027-04-15', tiers: [{ rate: 6 }] }, { tiers: [{ rate: 0 }] }], 120_000, 1, '2027-04-01').gross, 300);
  // A date already past is skipped.
  near(rowInterest([{ until: '2026-01-01', tiers: [{ rate: 6 }] }, { tiers: [{ rate: 1 }] }], 120_000, 12, '2027-04-01').gross, 1200);
  // A month end stays the month end, and no days are lost or counted twice.
  assert.equal(plusMonths('2026-11-30', 3), '2027-02-28');
  assert.equal(plusMonths('2026-12-31', 12), '2027-12-31');
  near(rowInterest([{ months: 3, tiers: [{ rate: 6 }] }, { tiers: [{ rate: 0 }] }], 120_000, 12, '2026-11-30').gross, 1800);
});

test('the example combinations: result, effort and comparison', () => {
  const rs = EXAMPLE.combos.map((c) => comboResult(c, EXAMPLE, '2026-12-27'));
  assert.ok(rs.every((r) => r.complete));
  // ČSOB 3 % / 1 % above 400 000, mBank 4,41 % / 4,11 %.
  near(rs[0]!.gross, 13_000 + 21_300);
  near(rs[0]!.net, 34_300 * 0.85);
  near(rs[0]!.rate, 2.9155);
  assert.equal(rs[0]!.payments, 10);
  assert.equal(rs[0]!.income, 30_000);
  // KB 4,2 % then 3 %, Raiffeisenbank 4,2 %, Česká spořitelna level 2: 3 % up to 400 000, 0,01 % above.
  near(rs[1]!.gross, 8_250 + 10_500 + 12_010);
  assert.equal(bestCombo(rs), 0);
});

test('only complete combinations are compared', () => {
  const p = { total: 1000, months: 12 };
  const ok = comboResult({ id: 1, rows: [own(1, 1000, 1)] }, p, '2026-12-27');
  const under = comboResult({ id: 2, rows: [own(1, 900, 9)] }, p, '2026-12-27');
  const over = comboResult({ id: 3, rows: [own(1, 2000, 9)] }, p, '2026-12-27');
  const gone = comboResult({ id: 4, rows: [{ id: 1, account: 'closed-bank', amount: 1000 }] }, p, '2026-12-27');
  assert.deepEqual([under.left, over.left, gone.complete], [100, -1000, false]);
  assert.equal(bestCombo([ok, under, over, gone]), null);
  assert.equal(bestCombo([under, ok, ok]), 1);
});

test('own rate: a limit, a rate above it, and typed rates', () => {
  const row = { id: 1, account: 'custom', amount: 300_000, custom: { rate: 5, upTo: 200_000, above: 1 } };
  near(comboResult({ id: 1, rows: [row] }, { total: 300_000, months: 12 }, '2026-12-27').gross, 11_000);
  assert.equal(parseRate('4,5 %'), 4.5);
  assert.equal(parseRate('0'), 0);
  assert.equal(parseRate('abc'), null);
  assert.equal(parseRate('150'), null);
});

test('combinations are kept in backups; damaged ones are dropped', () => {
  const base = { version: 3 as const, accounts: [], goals: [], entries: [] };
  const savings: Plan = { ...EXAMPLE, months: 6 };
  assert.deepEqual(parseBackup(JSON.stringify({ ...base, savings })), { ...base, savings });
  assert.deepEqual(parseBackup(JSON.stringify(base)), base);
  assert.deepEqual(parseBackup(JSON.stringify({ ...base, savings: { total: 'x', combos: null } })), base);
});

const START = '2026-12-27';
const netOf = (rows: Plan['combos'][number]['rows'], total: number, months: number) => comboResult({ id: 1, rows }, { total, months }, START).net;

test('best split: matches brute force over a grid', () => {
  // Every limit below is a multiple of the step, so the grid contains a best split.
  const STEP = 50_000;
  const cases: [number, number, Finder][] = [
    [1_000_000, 12, { max: 3, use: {} }],
    [1_000_000, 3, { max: 2, use: { 'csas-sporici-ucet': 'level-4-max', 'vub-sporeni': 'skip' } }],
    [700_000, 24, { max: 3, payments: 10, income: 20_000, use: { 'vub-sporeni': 'skip', 'creditas-top': 'none' } }],
    [1_500_000, 6, { max: 2, payments: 0, use: { 'vub-sporeni': 'skip', 'creditas-top': 'none' } }],
  ];
  for (const [total, months, f] of cases) {
    const opts = SAVINGS.accounts.filter((a) => f.use[a.id] !== 'skip').map((a) => {
      const v = findVariant(a, f.use[a.id])!;
      return { v, gain: Array.from({ length: total / STEP + 1 }, (_, k) => rowInterest(v.phases, k * STEP, months, START).net) };
    });
    let top = 0;
    const walk = (i: number, k: number, n: number, y: number, pay: number, inc: number) => {
      if (k === 0) { top = Math.max(top, y); return; }
      if (i === opts.length || n === 0) return;
      walk(i + 1, k, n, y, pay, inc);
      const { v, gain } = opts[i]!;
      const pp = pay - (v.payments ?? 0), ii = inc - (v.income ?? 0);
      if (pp >= 0 && ii >= 0) for (let j = 1; j <= k; j++) walk(i + 1, k - j, n - 1, y + gain[j]!, pp, ii);
    };
    walk(0, total / STEP, f.max, 0, f.payments ?? Infinity, f.income ?? Infinity);
    const rows = findBest({ total, months }, f, START)!;
    const r = comboResult({ id: 1, rows }, { total, months }, START);
    assert.ok(r.complete && rows.length <= f.max && r.payments <= (f.payments ?? Infinity) && r.income <= (f.income ?? Infinity));
    assert.ok(r.net >= top - f.max && r.net <= top + 0.01, `${r.net} vs ${top}`); // up to 1 Kč per account is given up for fewer accounts
  }
});

test('best split: odd totals, limits that exclude everything, and duplicates', () => {
  const rows = findBest({ total: 612_345.67, months: 12 }, FINDER, START)!;
  assert.ok(comboResult({ id: 1, rows }, { total: 612_345.67, months: 12 }, START).complete);
  assert.ok(netOf(rows, 612_345.67, 12) > 0);
  assert.ok(netOf(findBest({ total: 1e6, months: 12 }, { max: 5, use: {} }, START)!, 1e6, 12) >= netOf(findBest({ total: 1e6, months: 12 }, { max: 1, use: {} }, START)!, 1e6, 12));
  assert.equal(findBest({ total: 0, months: 12 }, FINDER, START), null);
  assert.equal(findBest({ total: 1000, months: 12 }, { max: 3, use: Object.fromEntries(SAVINGS.accounts.map((a) => [a.id, 'skip'])) }, START), null);
  assert.ok(sameRows(rows, [...rows].reverse()));
  assert.ok(!sameRows(rows, rows.slice(1)));
});

test('finder settings survive a backup; damaged ones are dropped on their own', () => {
  const base = { version: 3 as const, accounts: [], goals: [], entries: [] };
  const savings: Plan = { ...EXAMPLE, finder: { max: 2, payments: 10, use: { 'vub-sporeni': 'skip' } } };
  assert.deepEqual(parseBackup(JSON.stringify({ ...base, savings })).savings, savings);
  assert.deepEqual(parseBackup(JSON.stringify({ ...base, savings: { ...savings, finder: { max: 'x' } } })).savings, EXAMPLE);
});

test('best split considers own rates', () => {
  const rows = [
    { id: 1, account: 'custom', amount: 1, custom: { name: 'My bank', rate: 3 } },
    { id: 2, account: 'custom', amount: 1, custom: { name: 'my bank ', rate: 9, upTo: 300_000, above: 0 } }, // same account, corrected
    { id: 3, account: 'custom', amount: 1, custom: { rate: 2 } },
    { id: 4, account: 'custom', amount: 9, custom: { rate: 2 } },   // the same again
    { id: 5, account: 'custom', amount: 1, custom: { name: 'New' } }, // no rate yet
    { id: 6, account: 'vub-sporeni', amount: 1 },
  ];
  const own = ownRates([{ id: 1, rows }]);
  assert.deepEqual(own.map((o) => o.custom.rate), [9, 2]);
  const p = { total: 1_000_000, months: 12 };
  const best = findBest(p, FINDER, START, own)!;
  assert.equal(best.find((r) => r.account === 'custom')!.amount, 300_000);
  assert.ok(netOf(best, p.total, 12) > netOf(findBest(p, FINDER, START)!, p.total, 12));
  assert.ok(sameRows(best, structuredClone(best).reverse()));
  // Left out, or worse than the banks: not used.
  const without = findBest(p, { ...FINDER, use: { [own[0]!.key]: 'skip' } }, START, own)!;
  assert.ok(sameRows(without, findBest(p, FINDER, START)!));
  // Banks all left out: the own rate alone still gives an answer.
  const only = findBest(p, { max: 1, use: Object.fromEntries(SAVINGS.accounts.map((a) => [a.id, 'skip'])) }, START, own.slice(1))!;
  assert.deepEqual(only.map((r) => [r.account, r.amount, r.custom!.rate]), [['custom', 1_000_000, 2]]);
});

test('comparison table: one line per account, best values marked', () => {
  const [a, b] = [SAVINGS.accounts[0]!.id, SAVINGS.accounts[1]!.id];
  const mine = (id: number, name: string) => ({ id, account: 'custom', amount: 1, custom: { name, rate: 3 } });
  const lines = accountLines([
    { id: 1, rows: [{ id: 1, account: a, amount: 1 }, mine(2, 'Mine')] },
    { id: 2, rows: [mine(1, ' mine'), { id: 2, account: b, amount: 1 }, { id: 3, account: a, amount: 1 }] },
    { id: 3, rows: [{ id: 1, account: '', amount: 1 }, { id: 2, account: 'delisted', amount: 1 }] },
  ]);
  assert.deepEqual(lines.map((l) => l.cells), [[[0], [2], []], [[1], [0], []], [[], [1], []], [[], [], [0, 1]]]);
  assert.deepEqual(lines.map((l) => l.bank).slice(1), ['Mine', SAVINGS.accounts[1]!.bank, 'No account chosen']);
  assert.deepEqual(bestCells([5, null, 9, 9], 'max'), [false, false, true, true]);
  assert.deepEqual(bestCells([5, 0], 'min'), [false, true]);
  assert.deepEqual(bestCells([5, 5], 'max'), [false, false]);
  assert.deepEqual(bestCells([5, null], 'max'), [false, false]);
  assert.deepEqual(bestCells([null, null], 'min'), [false, false]);
});
