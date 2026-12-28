import test from 'node:test';
import assert from 'node:assert/strict';
import { type Condition, type Data, type Entry, type Goal, goalError, parseBackup } from './logic';
import { dueRewards, receive, total } from './rewards';

const check: Condition = { id: 1, kind: 'check', label: 'x' };
const goal = (o: Partial<Goal>): Goal => ({ id: 1, title: 'G', conditions: [check], schedule: 'monthly', month: '2026-09', order: 0, reward: 500, ...o });
const tick = (month: string, id: number): Entry => ({ id, month, date: `${month}-05`, value: 1, conditionId: 1 });
const data = (g: Goal, ...months: string[]): Data => ({ version: 3, accounts: [], goals: [g], entries: months.map(tick) });
const day = (s: string) => new Date(`${s}T12:00`);
const due = (d: Data, today: string) => dueRewards(d, day(today)).map((x) => [x.month, x.by, x.overdue]);

test('each month met pays: due 30 days after its month, or as the goal says', () => {
  const d = data(goal({ months: 6, perMonth: true }), '2026-09', '2026-11');
  assert.deepEqual(due(d, '2026-10-30'), [['2026-09', '2026-10-30', false]]);
  assert.deepEqual(due(d, '2026-11-20'), [['2026-09', '2026-10-30', true], ['2026-11', '2026-12-30', false]]);
  assert.deepEqual(due(data(goal({ perMonth: true, payDays: 0 }), '2026-09'), '2026-10-01'), [['2026-09', '2026-09-30', true]]);
  assert.equal(due(data(goal({}), '2026-09', '2026-10'), '2026-11-01').length, 2, 'every month until stopped');
  assert.deepEqual(due(data(goal({ reward: undefined }), '2026-09'), '2026-12-01'), []);
});

test('a fixed run pays once, when enough months are met', () => {
  const g = goal({ months: 3, required: 2 });
  assert.deepEqual(due(data(g, '2026-09'), '2026-10-20'), []);
  assert.deepEqual(due(data(g, '2026-09', '2026-10'), '2026-10-20'), [['2026-11', '2026-12-30', false]]);
  assert.deepEqual(due(data(goal({ months: 3 }), '2026-09', '2026-10'), '2026-12-20'), []);
});

test('one month and date range', () => {
  assert.deepEqual(due(data(goal({ schedule: 'once' }), '2026-09'), '2026-09-10'), [['2026-09', '2026-10-30', false]]);
  const w = goal({ schedule: 'window', start: '2026-09-01', end: '2026-10-10' });
  assert.deepEqual(due(data(w, '2026-09'), '2026-09-10'), [['2026-10', '2026-11-09', false]]);
});

test('a balance earns its reward only once the period is over', () => {
  const g = goal({ schedule: 'once', conditions: [{ id: 1, kind: 'balance', accountId: 1, target: 100 }] });
  const d: Data = { ...data(g), entries: [{ id: 1, month: '2026-09', date: '2026-09-05', value: 200, accountId: 1, kind: 'balance', currency: 'CZK' }] };
  assert.deepEqual(due(d, '2026-09-30'), []);
  assert.equal(due(d, '2026-10-01').length, 1);
});

test('received rewards leave the list, and survive a backup', () => {
  const now = day('2026-11-20');
  const d = data(goal({ perMonth: true }), '2026-09', '2026-10');
  const [first] = dueRewards(d, now);
  const paid = receive(d, [{ due: first!, amount: 450, date: '2026-11-20' }]);
  assert.deepEqual(paid.payouts, [{ id: 1, goalId: 1, title: 'G', month: '2026-09', date: '2026-11-20', amount: 450 }]);
  assert.deepEqual(due(paid, '2026-11-20').map((x) => x[0]), ['2026-10']);
  assert.deepEqual(parseBackup(JSON.stringify(paid)), paid);
  assert.equal(parseBackup(JSON.stringify({ ...paid, payouts: [...paid.payouts!, { id: 2 }, null] })).payouts!.length, 1, 'damaged ones are dropped');
  assert.equal(total(paid.payouts!), 450);
  // A single reward stays paid when the goal's dates change.
  const once = data(goal({ schedule: 'once' }), '2026-09');
  const done = receive(once, [{ due: dueRewards(once, now)[0]!, amount: 500, date: '2026-10-01' }]);
  assert.deepEqual(due({ ...done, goals: [goal({ schedule: 'once', month: '2026-10' })], entries: [tick('2026-10', 1)] }, '2026-11-20'), []);
});

test('reward fields are validated', () => {
  assert.equal(goalError(goal({})), null);
  assert.match(goalError(goal({ reward: NaN }))!, /reward/);
  assert.match(goalError(goal({ payDays: 1.5 }))!, /days/);
});
