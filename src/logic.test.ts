import test from 'node:test';
import assert from 'node:assert/strict';
import {
  type Data, type Goal, activeGoals, addDays, addMonths, allCurrencies, behind, conditionText, daysBetween, daysInMonth, daysLeft, formatKc, formatMoney,
  elapsed, backfillMet, countsTowards, deadlines, icsOf, earnings, goalError, goalMet, logPayment, moneyText, parseReward, stakes, targetAt, isActive, isDay, isFinished, isMonth, mark, monthOf, monthsBetween, parseAmount, parseBackup, progress, runStatus, status,
} from './logic';

const goal = (o: Partial<Goal>): Goal => ({ id: 1, title: 'G', conditions: [], schedule: 'monthly', month: '2026-01', order: 0, ...o });
const ns = (s: string) => s.replace(/\s/g, ' '); // Intl uses no-break spaces

const data: Data = {
  version: 3,
  accounts: [{ id: 1, name: 'ČSOB Visa' }, { id: 2, name: 'ČSOB account' }],
  goals: [
    goal({ id: 1, title: 'ČSOB free', conditions: [{ id: 1, kind: 'count', accountId: 1, target: 3 }, { id: 2, kind: 'deposit', accountId: 2, target: 15000 }] }),
    goal({ id: 2, title: 'Pay bill', order: 1, conditions: [{ id: 3, kind: 'check', label: 'Pay statement' }] }),
    goal({ id: 3, title: 'One-off', schedule: 'once', month: '2026-11', order: 2, conditions: [{ id: 4, kind: 'check', label: 'Cancel card' }] }),
    goal({ id: 4, title: 'Stopped', month: '2026-01', endMonth: '2026-11', order: 3, conditions: [{ id: 5, kind: 'check', label: 'x' }] }),
  ],
  entries: [
    { id: 1, month: '2026-11', conditionId: 1, value: 1, date: '2026-11-02' },
    { id: 2, month: '2026-11', conditionId: 1, value: 1, date: '2026-11-03' },
    { id: 3, month: '2026-11', conditionId: 1, value: 1, date: '2026-11-04' },
    { id: 4, month: '2026-11', conditionId: 2, value: 10000, date: '2026-11-10' },
    { id: 5, month: '2026-11', conditionId: 2, value: 5000.5, date: '2026-11-20' },
    { id: 6, month: '2026-10', conditionId: 1, value: 1, date: '2026-10-02' },
    { id: 7, month: '2026-10', conditionId: 3, value: 1, date: '2026-10-02' },
  ],
};

test('month arithmetic', () => {
  assert.equal(monthOf(new Date(2026, 0, 31)), '2026-01');
  assert.equal(addMonths('2026-11', 2), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(daysInMonth('2028-02'), 29);
  assert.equal(daysLeft(new Date(2026, 10, 30)), 1);
  assert.equal(daysLeft(new Date(2026, 10, 26)), 5);
  assert.ok(isMonth('2026-12'));
  assert.ok(!isMonth('2026-13'));
});

test('amounts', () => {
  assert.equal(parseAmount('1 250,50'), 1250.5);
  assert.equal(parseAmount('300 Kč'), 300);
  assert.equal(parseAmount('0'), null);
  assert.equal(parseAmount('abc'), null);
  assert.equal(ns(formatKc(15000)), '15 000 Kč');
  assert.equal(parseAmount('€ 200'), 200);
  assert.equal(parseAmount('12.5 USD'), 12.5);
  assert.equal(parseAmount('-150,50'), null);
  assert.equal(parseAmount('-150,50', true), -150.5);
  assert.equal(parseAmount('0', true), 0);
  assert.equal(parseAmount('x', true), null);
});

test('currencies', () => {
  assert.equal(ns(formatMoney(200, 'EUR')), '200 €');
  assert.equal(ns(formatMoney(12.5, 'USD')), '12,50 $');
  assert.equal(ns(formatMoney(1500, 'CZK')), '1 500 Kč');
  assert.deepEqual(allCurrencies().slice(0, 3), ['CZK', 'EUR', 'USD']);
  assert.ok(allCurrencies().includes('PLN'));
  assert.equal(new Set(allCurrencies()).size, allCurrencies().length);
  assert.equal(ns(conditionText({ id: 1, kind: 'spend', accountId: 1, target: 50, currency: 'EUR' }, data.accounts)), 'Spend 50 € with ČSOB Visa');
});

test('dates', () => {
  assert.equal(addDays('2026-12-07', 30), '2027-01-06');
  assert.equal(addDays('2027-03-27', 2), '2027-03-29'); // across the daylight-saving change
  assert.equal(daysBetween('2026-12-07', '2027-01-06'), 30);
  assert.equal(monthsBetween('2026-11', '2027-01'), 2);
  assert.ok(isDay('2028-02-29'));
  assert.ok(!isDay('2027-02-29'));
});

test('active goals: recurring, one-off and stopped', () => {
  assert.deepEqual(activeGoals(data, '2026-11').map((g) => g.id), [1, 2, 3]);
  assert.deepEqual(activeGoals(data, '2026-10').map((g) => g.id), [1, 2, 4]);
  assert.deepEqual(activeGoals(data, '2025-12').map((g) => g.id), []);
  assert.ok(!isActive(data.goals[3]!, '2026-11'));
});

test('progress per condition kind', () => {
  const [g1, g2] = data.goals;
  assert.deepEqual(progress(data, g1!, g1!.conditions[0]!, '2026-11'), { done: 3, target: 3, met: true, logged: true });
  assert.deepEqual(progress(data, g1!, g1!.conditions[1]!, '2026-11'), { done: 15000.5, target: 15000, met: true, logged: true });
  assert.deepEqual(progress(data, g1!, g1!.conditions[0]!, '2026-10'), { done: 1, target: 3, met: false, logged: true });
  assert.deepEqual(progress(data, g2!, g2!.conditions[0]!, '2026-11'), { done: 0, target: 1, met: false, logged: false });
  assert.deepEqual(progress(data, g2!, g2!.conditions[0]!, '2026-10'), { done: 1, target: 1, met: true, logged: true });
});

test('combined goal is met only when all conditions are', () => {
  assert.ok(goalMet(data, data.goals[0]!, '2026-11'));
  assert.ok(!goalMet(data, data.goals[0]!, '2026-10'));
});

test('behind only in the last 5 days of the current month', () => {
  assert.deepEqual(behind(data, '2026-11', new Date(2026, 10, 25)), []);
  assert.deepEqual(behind(data, '2026-11', new Date(2026, 10, 26)).map((g) => g.id), [2, 3]);
  assert.deepEqual(behind(data, '2026-10', new Date(2026, 10, 28)), []);
});

test('history marks', () => {
  const now = new Date(2026, 10, 15);
  assert.equal(mark(data, data.goals[0]!, '2026-10', now), 'missed');
  assert.equal(mark(data, data.goals[1]!, '2026-10', now), 'met');
  assert.equal(mark(data, data.goals[1]!, '2026-11', now), 'open');
  assert.equal(mark(data, data.goals[2]!, '2026-10', now), 'none');
  assert.equal(mark({ ...data, entries: [] }, data.goals[0]!, '2026-10', now), 'unlogged');
});

test('balance: the latest logged balance counts, negative allowed', () => {
  const g = goal({ id: 9, conditions: [{ id: 90, kind: 'balance', accountId: 2, target: 10000 }] });
  const c = g.conditions[0]!;
  const d: Data = { ...data, goals: [g], entries: [] };
  assert.deepEqual(progress(d, g, c, '2026-11'), { done: 0, target: 10000, met: false, logged: false });
  d.entries = [
    { id: 2, month: '2026-11', conditionId: 90, value: 12000, date: '2026-11-28' },
    { id: 1, month: '2026-11', conditionId: 90, value: -500, date: '2026-11-10' },
  ];
  assert.ok(progress(d, g, c, '2026-11').met);
  d.entries.push({ id: 3, month: '2026-11', conditionId: 90, value: 9000, date: '2026-11-28' }); // same day, logged later
  assert.equal(progress(d, g, c, '2026-11').done, 9000);
  assert.ok(!goalMet(d, g, '2026-11'));
  // A zero target means "not below zero", and needs something logged.
  const z = goal({ id: 8, conditions: [{ id: 80, kind: 'balance', accountId: 2, target: 0 }] });
  assert.ok(!goalMet({ ...d, goals: [z] }, z, '2026-11'));
});

test('date range: active months, adds up across months, behind near its end', () => {
  const g = goal({ id: 7, schedule: 'window', month: '2026-11', start: '2026-11-20', end: '2026-12-20', conditions: [{ id: 70, kind: 'spend', accountId: 1, target: 1000, currency: 'EUR' }] });
  const d: Data = { ...data, goals: [g], entries: [
    { id: 1, month: '2026-11', conditionId: 70, value: 600, date: '2026-11-25' },
    { id: 2, month: '2026-12', conditionId: 70, value: 300, date: '2026-12-03' },
  ] };
  assert.ok(isActive(g, '2026-11') && isActive(g, '2026-12') && !isActive(g, '2027-01') && !isActive(g, '2026-10'));
  assert.equal(progress(d, g, g.conditions[0]!, '2026-11').done, 900);
  assert.equal(progress(d, g, g.conditions[0]!, '2026-12').done, 900);
  assert.deepEqual(behind(d, '2026-12', new Date(2026, 11, 15)), []);
  assert.deepEqual(behind(d, '2026-12', new Date(2026, 11, 16)).map((x) => x.id), [7]); // 5 days left, today included
  assert.deepEqual(behind(d, '2026-12', new Date(2026, 11, 21)), []); // over
  assert.equal(mark(d, g, '2026-11', new Date(2026, 11, 21)), 'span');
  assert.equal(mark(d, g, '2026-12', new Date(2026, 11, 21)), 'missed');
  assert.equal(mark(d, g, '2026-12', new Date(2026, 11, 10)), 'open');
  assert.ok(!isFinished(g, new Date(2026, 11, 20)) && isFinished(g, new Date(2026, 11, 21)));
  // A window that ends early in the next month makes the current month's last days "behind".
  const g2 = { ...g, start: '2026-12-01', end: '2027-01-02', month: '2026-12' };
  assert.deepEqual(behind({ ...d, goals: [g2] }, '2026-12', new Date(2026, 11, 29)).map((x) => x.id), [7]);
});

test('fixed run of months, with "N of M must be met"', () => {
  const g = goal({ id: 6, month: '2026-09', months: 4, required: 3, conditions: [{ id: 60, kind: 'check', label: 'x' }] });
  const e = (id: number, month: string) => ({ id, month, conditionId: 60, value: 1, date: `${month}-05` });
  const d: Data = { ...data, goals: [g], entries: [e(1, '2026-09'), e(2, '2026-10')] };
  assert.ok(isActive(g, '2026-12') && !isActive(g, '2027-01'));
  const now = new Date(2026, 10, 10); // November: Sep, Oct met; Nov, Dec still open
  assert.deepEqual(runStatus(d, g, '2026-11', now), { index: 3, months: 4, required: 3, met: 2, reachable: true, earned: false, perMonth: false });
  const dec = new Date(2026, 11, 10); // November missed: 2 met + only December left = 3, still reachable
  assert.equal(runStatus(d, g, '2026-12', dec)!.reachable, true);
  const d2 = { ...d, entries: [e(1, '2026-09')] }; // only Sep met, Oct and Nov missed
  assert.equal(runStatus(d2, g, '2026-12', dec)!.reachable, false);
  const all = { ...d, entries: [e(1, '2026-09'), e(2, '2026-10'), e(3, '2026-11')] };
  assert.equal(runStatus(all, g, '2026-11', now)!.earned, true);
  assert.ok(isFinished(g, new Date(2027, 0, 1)) && !isFinished(g, dec));
  assert.equal(runStatus(data, data.goals[0]!, '2026-11', now), null); // open-ended
  const pm = { ...g, required: undefined, perMonth: true };
  assert.deepEqual(runStatus(d2, pm, '2026-12', dec), { index: 4, months: 4, required: 1, met: 1, reachable: true, earned: true, perMonth: true });
});

test('goal validation', () => {
  assert.equal(goalError({ title: ' ', conditions: [] }), 'Give the goal a name.');
  assert.equal(goalError({ title: 'A', conditions: [] }), 'Add at least one condition.');
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'count', target: 3 }] }), 'Pick an account for each condition.');
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'count', accountId: 1, target: 2.5 }] }), 'Number of payments must be a whole number.');
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'spend', accountId: 1, target: 0 }] }), 'Each condition needs a target above 0.');
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'check', label: '' }] }), 'Describe each checkbox.');
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'check', label: 'x' }] }), null);
  const ok = [{ id: 1, kind: 'check' as const, label: 'x' }];
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'balance', accountId: 1, target: 0 }] }), null);
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'balance', accountId: 1, target: -1 }] }), 'Each balance needs a target of 0 or more.');
  assert.equal(goalError({ title: 'A', conditions: ok, schedule: 'monthly', months: 3, required: 4 }), 'Months that must be met: a whole number from 1 to 3.');
  assert.equal(goalError({ title: 'A', conditions: ok, schedule: 'monthly', months: 0 }), 'The number of months must be a whole number, 1 or more.');
  assert.equal(goalError({ title: 'A', conditions: ok, schedule: 'window', start: '2026-12-01' }), 'Pick the end date, or the number of days.');
  assert.equal(goalError({ title: 'A', conditions: ok, schedule: 'window', start: '2026-12-01', end: '2026-11-30' }), 'The end date must not be before the start.');
  assert.equal(goalError({ title: 'A', conditions: ok, schedule: 'window', start: '2026-12-01', end: '2026-12-31' }), null);
});

test('condition text', () => {
  assert.equal(conditionText({ id: 1, kind: 'count', accountId: 1, target: 5 }, data.accounts), '5 payments with ČSOB Visa');
});

test('backup round trip, version 1 upgrade, and rejection', () => {
  assert.deepEqual(parseBackup(JSON.stringify(data)), data);
  const v1 = { version: 1, accounts: [{ id: 1, name: 'A' }], entries: [], goals: [
    { id: 1, title: 'R', conditions: [], recurring: true, month: '2026-01', order: 0 },
    { id: 2, title: 'O', conditions: [], recurring: false, month: '2026-02', order: 1 },
  ] };
  const up = parseBackup(JSON.stringify(v1));
  assert.equal(up.version, 3);
  assert.deepEqual(up.goals.map((g) => g.schedule), ['monthly', 'once']);
  assert.ok(up.goals.every((g) => !('recurring' in g)));
  assert.throws(() => parseBackup('{"version":2}'), /isn't a goals backup/);
  assert.throws(() => parseBackup('{"version":4,"accounts":[],"goals":[],"entries":[]}'), /isn't a goals backup/);
  assert.throws(() => parseBackup('nope'), /isn't a goals backup/);
});

test('pace: share of the period gone, and goal status all month', () => {
  const g = goal({ id: 1, month: '2026-11', conditions: [{ id: 1, kind: 'count', accountId: 1, target: 10 }] });
  assert.equal(elapsed(g, '2026-11', new Date(2026, 10, 1)), 0);
  assert.equal(elapsed(g, '2026-11', new Date(2026, 10, 16)), 0.5);
  assert.equal(elapsed(g, '2026-11', new Date(2026, 11, 1)), 1);
  const e = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, month: '2026-11', conditionId: 1, value: 1, date: '2026-11-02' }));
  const d = (n: number): Data => ({ ...data, goals: [g], entries: e(n) });
  const mid = new Date(2026, 10, 16); // half gone: the line is 5, behind below 5 - 1.5
  assert.equal(status(d(4), g, '2026-11', mid), 'on-track');
  assert.equal(status(d(3), g, '2026-11', mid), 'behind');
  assert.equal(status(d(9), g, '2026-11', new Date(2026, 10, 26)), 'at-risk');
  assert.equal(status(d(10), g, '2026-11', mid), 'met');
  assert.equal(status(d(0), g, '2026-11', new Date(2026, 11, 3)), 'unlogged');
  assert.equal(status(d(2), g, '2026-11', new Date(2026, 11, 3)), 'missed');
  assert.equal(status(d(0), g, '2026-12', mid), 'open'); // not started
  // A deposit has no pace: open until the last days.
  const dep = goal({ id: 2, month: '2026-11', conditions: [{ id: 2, kind: 'deposit', accountId: 2, target: 15000 }] });
  assert.equal(status({ ...data, goals: [dep], entries: [] }, dep, '2026-11', mid), 'open');
});

test('v3: reward read from the benefit text, by cadence', () => {
  assert.deepEqual(parseReward(goal({ benefit: 'Fee waived (99 Kč)' })), { amount: 99, currency: 'CZK', cadence: 'perMonth' });
  assert.deepEqual(parseReward(goal({ benefit: '50 € cashback', schedule: 'window' })), { amount: 50, currency: 'EUR', cadence: 'once' });
  assert.deepEqual(parseReward(goal({ benefit: '3 000 Kč bonus', months: 6 })), { amount: 3000, currency: 'CZK', cadence: 'perRun' });
  assert.deepEqual(parseReward(goal({ benefit: '€20 back', schedule: 'once' })), { amount: 20, currency: 'EUR', cadence: 'once' });
  assert.equal(parseReward(goal({ benefit: '1 % cashback' })), undefined);
  const up = parseBackup(JSON.stringify({ ...data, version: 2, goals: [goal({ benefit: 'Fee waived (99 Kč)' })] }));
  assert.equal(up.goals[0]!.reward?.amount, 99);
});

test('target changed from a later month on: earlier months keep the old target', () => {
  const g = goal({ id: 1, month: '2026-09', conditions: [{ id: 1, kind: 'count', accountId: 1, target: 6 }], pastTargets: [{ until: '2026-11', targets: { 1: 5 } }] });
  assert.equal(targetAt(g, g.conditions[0]!, '2026-10'), 5);
  assert.equal(targetAt(g, g.conditions[0]!, '2026-11'), 6);
  const e = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, month: '2026-10', conditionId: 1, value: 1, date: '2026-10-02' }));
  assert.ok(goalMet({ ...data, goals: [g], entries: e }, g, '2026-10'));
});

test('money at stake: secured, open and lost, in Kč or per currency', () => {
  const r = (amount: number, currency = 'CZK') => ({ amount, currency, cadence: 'perMonth' as const });
  const goals = [
    goal({ id: 1, reward: r(99), conditions: [{ id: 1, kind: 'count', accountId: 1, target: 1 }] }),
    goal({ id: 2, reward: r(50, 'EUR'), conditions: [{ id: 2, kind: 'count', accountId: 1, target: 5 }] }),
    goal({ id: 3, reward: r(815), conditions: [{ id: 3, kind: 'check', label: 'x' }] }),
    goal({ id: 4, conditions: [{ id: 4, kind: 'check', label: 'no reward' }] }),
  ];
  const d: Data = { ...data, goals, entries: [{ id: 1, month: '2026-12', conditionId: 1, value: 1, date: '2026-12-02' }] };
  const s = stakes(d, '2026-12', new Date(2026, 11, 9));
  assert.deepEqual(s.secured, { CZK: 99 });
  assert.deepEqual(s.open, { EUR: 50, CZK: 815 });
  assert.equal(ns(moneyText(s.open, true)), '50 € + 815 Kč');
  assert.equal(ns(moneyText(s.open, false)), '≈ 2 040 Kč');
  assert.equal(ns(moneyText({ CZK: 100 }, false)), '100 Kč');
  assert.equal(ns(moneyText({ CZK: 100, GBP: 5 }, false)), '100 Kč + 5 £');
  assert.deepEqual(stakes(d, '2026-11', new Date(2026, 11, 9)).lost, { CZK: 914, EUR: 50 }); // nothing logged in Nov
});

test('log a payment once: every count and spend condition on the card, undone together', () => {
  const goals = [
    goal({ id: 1, conditions: [{ id: 1, kind: 'count', accountId: 1, target: 5 }, { id: 2, kind: 'deposit', accountId: 1, target: 100 }] }),
    goal({ id: 2, conditions: [{ id: 3, kind: 'spend', accountId: 1, target: 1000 }] }),
    goal({ id: 3, schedule: 'window', month: '2026-12', start: '2026-12-10', end: '2026-12-20', conditions: [{ id: 4, kind: 'count', accountId: 1, target: 3 }] }),
    goal({ id: 4, conditions: [{ id: 5, kind: 'count', accountId: 2, target: 3 }] }),
  ];
  const d: Data = { ...data, goals, entries: [] };
  assert.deepEqual(countsTowards(d, 1, '2026-12-09').map((x) => x.c.id), [1, 3]); // window not started, other card left out
  assert.deepEqual(countsTowards(d, 1, '2026-12-10').map((x) => x.c.id), [1, 3, 4]);
  const { data: after, txId } = logPayment(d, countsTowards(d, 1, '2026-12-10'), '2026-12-10', 2, 250);
  assert.deepEqual(after.entries.map((e) => [e.conditionId, e.value, e.txId]), [[1, 1, txId], [1, 1, txId], [3, 250, txId], [4, 1, txId], [4, 1, txId]]);
  assert.equal(logPayment(d, countsTowards(d, 1, '2026-12-10'), '2026-12-10', 1, null).data.entries.length, 2); // no amount: spend skipped
});

test('rewards ledger: earned, due, arrived, lost; back-fill', () => {
  const perMonth = goal({ id: 1, month: '2026-09', reward: { amount: 99, currency: 'CZK', cadence: 'perMonth' }, conditions: [{ id: 1, kind: 'count', accountId: 1, target: 2 }] });
  const win = goal({ id: 2, schedule: 'window', month: '2026-10', start: '2026-10-01', end: '2026-10-30', payoutLagDays: 15, reward: { amount: 20, currency: 'EUR', cadence: 'once' }, conditions: [{ id: 2, kind: 'check', label: 'x' }] });
  const e = (id: number, cid: number, month: string) => ({ id, month, conditionId: cid, value: 1, date: `${month}-05` });
  const d: Data = { ...data, goals: [perMonth, win], entries: [e(1, 1, '2026-09'), e(2, 1, '2026-09'), e(3, 1, '2026-11'), e(4, 1, '2026-11'), e(5, 2, '2026-10')],
    payouts: [{ goalId: 1, key: '2026-09', status: 'arrived', date: '2026-10-20' }] };
  const now = new Date(2026, 11, 9);
  const xs = earnings(d, now).map((x) => [x.g.id, x.key, x.status, x.due]);
  assert.deepEqual(xs, [
    [1, '2026-11', 'waiting', '2026-12-30'],
    [1, '2026-10', 'lost', '2026-11-30'],
    [2, '2026-10-30', 'due', '2026-11-14'],
    [1, '2026-09', 'arrived', '2026-10-30'],
  ]); // December is still open: not listed
  const filled = backfillMet(d, perMonth, '2026-10');
  assert.ok(goalMet(filled, perMonth, '2026-10'));
  assert.equal(filled.entries.length, d.entries.length + 2);
});

test('coming up: period ends, sign-up and keep-open dates, payouts; as .ics', () => {
  const g = goal({ id: 1, title: 'ČSOB; free', month: '2026-12', signUpBy: '2026-12-31', keepOpenUntil: '2027-06-30', conditions: [{ id: 1, kind: 'count', accountId: 1, target: 5 }] });
  const d: Data = { ...data, goals: [g], entries: [] };
  const xs = deadlines(d, new Date(2026, 11, 9));
  assert.deepEqual(xs.map((x) => [x.date, x.detail]), [
    ['2026-12-31', 'Last day to meet it for December 2026'],
    ['2026-12-31', 'Last day to sign up'],
    ['2027-01-31', 'Last day to meet it for January 2027'],
  ]); // keep-open is beyond 60 days
  const ics = icsOf(xs.slice(0, 1), '20261209T120000Z');
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n'));
  assert.ok(ics.includes('SUMMARY:ČSOB\\; free: Last day to meet it for December 2026\r\n'));
  assert.match(ics, /UID:end-1-2026-12-31@bonus-board/);
});
