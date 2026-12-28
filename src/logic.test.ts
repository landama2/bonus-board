import test from 'node:test';
import assert from 'node:assert/strict';
import {
  type Data, type Entry, type Goal, activeGoals, addDays, addMonths, allCurrencies, backupDue, behind, behindText, conditionText, daysBetween, daysInMonth, daysLeft, editEntry, formatKc, formatMoney,
  goalError, goalMet, isActive, isDay, isFinished, isMonth, mark, monthOf, monthsBetween, parseAmount, parseBackup, progress, runStatus, sharedWith,
} from './logic';

const goal = (o: Partial<Goal>): Goal => ({ id: 1, title: 'G', conditions: [], schedule: 'monthly', month: '2026-01', order: 0, ...o });
const ns = (s: string) => s.replace(/\s/g, ' '); // Intl uses no-break spaces

// Entries: account activity (shared between goals) and checkbox ticks.
const at = (id: number, date: string, o: Partial<Entry>): Entry => ({ id, month: date.slice(0, 7), date, value: 1, ...o });
const pay = (id: number, accountId: number, date: string) => at(id, date, { accountId, kind: 'count' });
const got = (id: number, accountId: number, value: number, date: string, currency = 'CZK') => at(id, date, { accountId, kind: 'deposit', value, currency });
const spent = (id: number, accountId: number, value: number, date: string, currency = 'CZK') => at(id, date, { accountId, kind: 'spend', value, currency });
const bal = (id: number, accountId: number, value: number, date: string) => at(id, date, { accountId, kind: 'balance', value, currency: 'CZK' });
const tick = (id: number, conditionId: number, date: string) => at(id, date, { conditionId });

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
    pay(1, 1, '2026-11-02'),
    pay(2, 1, '2026-11-03'),
    pay(3, 1, '2026-11-04'),
    got(4, 2, 10000, '2026-11-10'),
    got(5, 2, 5000.5, '2026-11-20'),
    pay(6, 1, '2026-10-02'),
    tick(7, 3, '2026-10-02'),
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

test('the reminder counts to the goals’ own deadlines', () => {
  const month = goal({});
  const win = (end: string) => goal({ id: 2, schedule: 'window', start: '2026-11-01', end });
  const text = (late: Goal[], day: number) => { const t = behindText(late, new Date(2026, 10, day)); return `${t.lead}: ${t.text}`; };
  assert.equal(text([win('2026-11-12')], 10), '3 days left: 1 goal is behind.');
  assert.equal(text([month], 30), 'Last day: 1 goal is behind.');
  assert.equal(text([month, win('2026-11-30')], 28), '3 days left: 2 goals are behind.');
  assert.equal(text([month, win('2026-11-28')], 27), '2 goals are behind: the first ends in 2 days.');
  assert.equal(text([month, win('2026-11-27')], 27), '2 goals are behind: the first ends today.');
});

test('editing an entry: the month follows the date, an empty note is dropped', () => {
  const d: Data = { ...data, entries: [spent(1, 1, 100, '2026-11-05'), spent(2, 1, 50, '2026-11-06')] };
  const next = editEntry(d, 1, { value: 120.5, date: '2026-10-31', note: ' Lidl ' });
  assert.deepEqual(next.entries, [{ ...d.entries[0]!, value: 120.5, date: '2026-10-31', month: '2026-10', note: 'Lidl' }, d.entries[1]]);
  assert.equal(editEntry(next, 1, { value: 1, date: '2026-10-31', note: ' ' }).entries[0]!.note, undefined);
});

test('backup reminder: over 30 days since the last one, or since the first entry', () => {
  const d: Data = { ...data, entries: [pay(1, 1, '2026-11-20'), pay(2, 1, '2026-11-01')] };
  const at = (s: string) => new Date(`${s}T12:00`);
  assert.equal(backupDue(d, null, null, at('2026-12-01')), false);
  assert.equal(backupDue(d, null, null, at('2026-12-02')), true);
  assert.equal(backupDue(d, at('2026-11-20').getTime(), null, at('2026-12-20')), false);
  assert.equal(backupDue(d, at('2026-11-20').getTime(), null, at('2026-12-21')), true);
  assert.equal(backupDue(d, null, at('2026-12-09').getTime(), at('2026-12-08')), false, 'snoozed');
  assert.equal(backupDue(d, null, at('2026-12-09').getTime(), at('2026-12-10')), true);
  assert.equal(backupDue({ ...d, entries: [] }, null, null, at('2026-12-20')), false, 'nothing logged');
});

test('history marks', () => {
  const now = new Date(2026, 10, 15);
  assert.equal(mark(data, data.goals[0]!, '2026-10', now), 'missed');
  assert.equal(mark(data, data.goals[1]!, '2026-10', now), 'met');
  assert.equal(mark(data, data.goals[1]!, '2026-11', now), 'open');
  assert.equal(mark(data, data.goals[2]!, '2026-10', now), 'none');
});

test('balance: the latest logged balance counts, negative allowed', () => {
  const g = goal({ id: 9, conditions: [{ id: 90, kind: 'balance', accountId: 2, target: 10000 }] });
  const c = g.conditions[0]!;
  const d: Data = { ...data, goals: [g], entries: [] };
  assert.deepEqual(progress(d, g, c, '2026-11'), { done: 0, target: 10000, met: false, logged: false });
  d.entries = [
    bal(2, 2, 12000, '2026-11-28'),
    bal(1, 2, -500, '2026-11-10'),
  ];
  assert.ok(progress(d, g, c, '2026-11').met);
  d.entries.push(bal(3, 2, 9000, '2026-11-28')); // same day, logged later
  assert.equal(progress(d, g, c, '2026-11').done, 9000);
  assert.ok(!goalMet(d, g, '2026-11'));
  // A zero target means "not below zero", and needs something logged.
  const z = goal({ id: 8, conditions: [{ id: 80, kind: 'balance', accountId: 2, target: 0 }] });
  assert.ok(!goalMet({ ...d, goals: [z], entries: [] }, z, '2026-11'));
});

test('date range: active months, adds up across months, behind near its end', () => {
  const g = goal({ id: 7, schedule: 'window', month: '2026-11', start: '2026-11-20', end: '2026-12-20', conditions: [{ id: 70, kind: 'spend', accountId: 1, target: 1000, currency: 'EUR' }] });
  const d: Data = { ...data, goals: [g], entries: [
    spent(1, 1, 600, '2026-11-25', 'EUR'),
    spent(2, 1, 300, '2026-12-03', 'EUR'),
    spent(3, 1, 5000, '2026-11-19', 'EUR'), // before the window
    spent(4, 1, 5000, '2026-12-01', 'CZK'), // another currency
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
  const e = (id: number, month: string) => tick(id, 60, `${month}-05`);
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

test('goals on the same account, kind and currency share what is logged', () => {
  // ČSOB: 15 000 Kč received for a better rate, 60 000 Kč for free Premium; a separate EUR goal and a window goal.
  const rate = goal({ id: 1, title: 'Rate', conditions: [{ id: 1, kind: 'deposit', accountId: 2, target: 15000 }] });
  const premium = goal({ id: 2, title: 'Premium', conditions: [{ id: 2, kind: 'deposit', accountId: 2, target: 60000, currency: 'CZK' }] });
  const eur = goal({ id: 3, title: 'EUR', conditions: [{ id: 3, kind: 'deposit', accountId: 2, target: 100, currency: 'EUR' }] });
  const spend = goal({ id: 4, title: 'Spend', conditions: [{ id: 4, kind: 'spend', accountId: 2, target: 100 }] });
  const win = goal({ id: 5, title: 'Win', schedule: 'window', month: '2026-11', start: '2026-11-15', end: '2026-12-14', conditions: [{ id: 5, kind: 'deposit', accountId: 2, target: 30000 }] });
  const d: Data = { ...data, goals: [rate, premium, eur, spend, win], entries: [got(1, 2, 25000, '2026-11-10'), got(2, 2, 40000, '2026-11-20'), got(3, 2, 50, '2026-11-20', 'EUR')] };
  assert.equal(progress(d, rate, rate.conditions[0]!, '2026-11').done, 65000);
  assert.ok(goalMet(d, rate, '2026-11') && goalMet(d, premium, '2026-11'));
  assert.equal(progress(d, eur, eur.conditions[0]!, '2026-11').done, 50);
  assert.equal(progress(d, spend, spend.conditions[0]!, '2026-11').done, 0);
  assert.equal(progress(d, win, win.conditions[0]!, '2026-12').done, 40000); // only what falls inside the window
  assert.deepEqual(sharedWith(d, rate, rate.conditions[0]!, '2026-11').map((g) => g.id), [2, 5]);
  assert.deepEqual(sharedWith(d, eur, eur.conditions[0]!, '2026-11'), []);
  assert.deepEqual(sharedWith(data, data.goals[1]!, data.goals[1]!.conditions[0]!, '2026-11'), []); // checkboxes don't share
});

test('version 2 upgrade: entries move to the account, copies logged under several goals are dropped', () => {
  const goals = [
    goal({ id: 1, title: 'Rate', conditions: [{ id: 1, kind: 'deposit', accountId: 2, target: 15000 }, { id: 2, kind: 'count', accountId: 1, target: 5 }] }),
    goal({ id: 2, title: 'Premium', conditions: [{ id: 3, kind: 'deposit', accountId: 2, target: 60000 }, { id: 4, kind: 'check', label: 'x' }] }),
    goal({ id: 3, title: 'Pay', conditions: [{ id: 5, kind: 'count', accountId: 1, target: 3 }] }),
  ];
  const e = (id: number, conditionId: number, value: number, date: string) => ({ id, month: date.slice(0, 7), conditionId, value, date });
  const v2 = { version: 2, accounts: data.accounts, goals, entries: [
    e(1, 1, 25000, '2026-11-10'), e(2, 3, 25000, '2026-11-10'), // the same salary, logged for both goals
    e(3, 3, 40000, '2026-11-20'),                               // only logged for Premium
    e(4, 2, 1, '2026-11-02'), e(5, 2, 1, '2026-11-02'),         // two payments on one day for Rate
    e(6, 5, 1, '2026-11-02'),                                   // one of them logged again for Pay
    e(7, 4, 1, '2026-11-03'),                                   // a checkbox
    e(8, 99, 1, '2026-11-03'),                                  // a condition that no longer exists
  ] };
  const up = parseBackup(JSON.stringify(v2));
  assert.equal(up.version, 3);
  assert.deepEqual(up.entries, [
    { id: 1, month: '2026-11', date: '2026-11-10', value: 25000, accountId: 2, kind: 'deposit', currency: 'CZK' },
    { id: 3, month: '2026-11', date: '2026-11-20', value: 40000, accountId: 2, kind: 'deposit', currency: 'CZK' },
    { id: 4, month: '2026-11', date: '2026-11-02', value: 1, accountId: 1, kind: 'count' },
    { id: 5, month: '2026-11', date: '2026-11-02', value: 1, accountId: 1, kind: 'count' },
    { id: 7, month: '2026-11', conditionId: 4, value: 1, date: '2026-11-03' },
  ]);
  assert.equal(progress(up, up.goals[0]!, up.goals[0]!.conditions[0]!, '2026-11').done, 65000);
  assert.equal(progress(up, up.goals[2]!, up.goals[2]!.conditions[0]!, '2026-11').done, 2);
  assert.deepEqual(parseBackup(JSON.stringify(up)), up); // version 3 is read as it is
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
