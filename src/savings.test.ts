import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkSavings } from '../research/savings.ts';
import type { SavingsData } from '../research/savingsTypes.ts';
import { parseBackup } from './logic';
import { DATA } from './offers';
import {
  type Phase, type Plan, EXAMPLE, SAVINGS, bestCombo, comboResult, findAccount, findVariant, parseRate, plusMonths, rowInterest, tiersText, yearly,
} from './savings';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≠ ${b}`);
const own = (id: number, amount: number, rate: number) => ({ id, account: 'custom', amount, custom: { rate } });

test('the committed rates are valid, and the checker catches bad ones', () => {
  const offers = new Set(DATA.promos.map((p) => p.id));
  assert.deepEqual(checkSavings(JSON.parse(readFileSync(new URL('../research/savings.json', import.meta.url), 'utf8')) as SavingsData, offers), []);
  const a = structuredClone(SAVINGS.accounts[0]!);
  a.offerId = 'nope';
  a.variants[0]!.phases = [{ tiers: [{ upTo: 100, rate: 4 }, { upTo: 50, rate: 1 }, { upTo: 200, rate: 1 }] }, { months: 3, tiers: [{ rate: 40 }] }];
  const errs = checkSavings({ updated: '2026-12-27', accounts: [a, a] }, offers).join('\n');
  for (const s of ['duplicate id', 'no promotion', 'rising upTo', 'last tier must have no upTo', 'needs either months or until', 'last phase must run on', 'sensible']) assert.ok(errs.includes(s), s);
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
