import test from 'node:test';
import assert from 'node:assert/strict';
import { type Promo, DATA, atMyBank, bankBadge, effortText, newClientsOnly, perPayment, byValue, changesByDate, endingSoon, goalFromOffer, headline, isReferral, untilText } from './offers';
import { goalError } from './logic';

const promo = (o: Partial<Promo>): Promo => ({
  id: 'x', bank: 'X', product: 'P', category: 'current-account', title: 'T', reward: '500 Kč', conditions: ['c'], status: 'active',
  confidence: 'confirmed', sources: [], firstSeen: '2026-12-07', lastSeen: '2026-12-07', lastChanged: '2026-12-07', ...o,
});
const ns = (s: string) => s.replace(/\s/g, ' ');

test('the bundled dataset loads', () => {
  assert.ok(DATA.promos.length > 0);
  assert.ok(DATA.changes.every((c) => DATA.promos.some((p) => p.id === c.id)));
});

test('headline: a rate for savings, else the CZK value', () => {
  assert.equal(headline(promo({ category: 'savings', reward: 'up to 4,41 % p.a. up to 250 000 Kč' })), '4,41 %');
  assert.equal(ns(headline(promo({ rewardCzk: 3000 }))), '3 000 Kč');
  assert.equal(headline(promo({ reward: 'something' })), '–');
});

test('until text and ending soon', () => {
  const today = '2026-12-07';
  assert.equal(untilText(promo({ validUntil: '2026-12-31' }), today), 'Until 31 Dec');
  assert.equal(untilText(promo({ validUntil: '2026-12-09' }), today), '3 days left');
  assert.equal(untilText(promo({ validUntil: '2026-12-07' }), today), 'Last day');
  assert.equal(untilText(promo({}), today), 'No end date');
  assert.equal(untilText(promo({ status: 'unclear' }), today), 'Unclear');
  const ps = [promo({ id: 'a', validUntil: '2026-12-31' }), promo({ id: 'b', validUntil: '2026-12-10' }), promo({ id: 'c', validUntil: '2027-03-01' }), promo({ id: 'd', validUntil: '2026-12-01' })];
  assert.deepEqual(endingSoon(ps, today).map((p) => p.id), ['b', 'a']);
});

test('sorting and grouping', () => {
  const ps = [promo({ id: 's', category: 'savings', reward: '4,2 %' }), promo({ id: 'big', rewardCzk: 5000 }), promo({ id: 'small', rewardCzk: 300 }), promo({ id: 's2', category: 'savings', reward: '4,41 %' })];
  assert.deepEqual([...ps].sort(byValue).map((p) => p.id), ['big', 'small', 's2', 's']);
  const g = changesByDate([{ date: '2026-12-14', id: 'a', kind: 'new', text: 'x' }, { date: '2026-12-14', id: 'b', kind: 'ended', text: 'y' }, { date: '2026-12-07', id: 'a', kind: 'new', text: 'z' }]);
  assert.deepEqual(g.map((x) => [x.date, x.changes.length]), [['2026-12-14', 2], ['2026-12-07', 1]]);
  assert.deepEqual(bankBadge('ČSOB'), { initials: 'ČSOB', color: '#1f4fd1' });
  assert.equal(bankBadge('Trinity Bank').initials, 'TB');
});

test('offer to goal: schedules map onto the app, accounts still to pick', () => {
  let id = 100;
  const ids = () => id++;
  const now = new Date(2026, 11, 7);
  const run = goalFromOffer(promo({ bank: 'ČSOB', product: 'Plus Konto', reward: '3 000 Kč', goal: { schedule: 'monthly', months: 6, perMonth: true, conditions: [{ kind: 'count', target: 5 }, { kind: 'deposit', target: 15000 }] } }), now, ids)!;
  assert.equal(run.title, 'ČSOB: Plus Konto');
  assert.deepEqual([run.schedule, run.month, run.months, run.perMonth, run.required], ['monthly', '2026-12', 6, true, undefined]);
  assert.deepEqual(run.conditions.map((c) => [c.id, c.kind, c.target, c.currency]), [[100, 'count', 5, undefined], [101, 'deposit', 15000, 'CZK']]);
  assert.equal(goalError(run), 'Pick an account for each condition.');
  assert.equal(run.reward, undefined); // no rewardCzk: the text isn't trusted for an amount
  const per = goalFromOffer(promo({ rewardCzk: 3000, goal: { schedule: 'monthly', months: 6, perMonth: true, conditions: [{ kind: 'count', target: 5 }] } }), now, ids)!;
  assert.deepEqual(per.reward, { amount: 500, currency: 'CZK', cadence: 'perMonth' });
  const win = goalFromOffer(promo({ goal: { schedule: 'window', days: 30, conditions: [{ kind: 'spend', target: 500, currency: 'EUR' }] } }), now, ids)!;
  assert.deepEqual([win.schedule, win.start, win.end, win.conditions[0]!.currency], ['window', '2026-12-07', '2027-01-06', 'EUR']);
  assert.equal(goalFromOffer(promo({}), now, ids), null);
  // Every offer in the dataset that maps to a goal makes one that only lacks its accounts.
  for (const p of DATA.promos.filter((x) => x.goal)) {
    const g = goalFromOffer(p, now, ids)!;
    const withAccounts = { ...g, conditions: g.conditions.map((c) => ({ ...c, accountId: 1 })) };
    assert.equal(goalError(withAccounts), null, p.id);
  }
});

test('referral bonuses are told apart from the banks’ own promotions', () => {
  const refs = DATA.promos.filter(isReferral);
  assert.ok(refs.length > 0);
  assert.ok(refs.every((p) => p.category === 'referral'));
  assert.ok(DATA.promos.some((p) => !isReferral(p)));
});

test('effort line, value per payment and who it is for', () => {
  const run = promo({ rewardCzk: 3000, goal: { schedule: 'monthly', months: 6, conditions: [{ kind: 'count', target: 5 }, { kind: 'deposit', target: 15000 }] } });
  assert.equal(ns(effortText(run)!), '5 payments + 15 000 CZK incoming a month · 6 months');
  assert.equal(perPayment(run), 100);
  assert.equal(perPayment(promo({ rewardCzk: 3600, goal: { schedule: 'monthly', conditions: [{ kind: 'count', target: 5 }] } })), null);
  assert.equal(effortText(promo({ goal: { schedule: 'window', days: 30, conditions: [{ kind: 'spend', target: 500, currency: 'EUR' }] } })), 'Spend 500 EUR within 30 days');
  assert.equal(effortText(promo({})), null);
  assert.ok(newClientsOnly(promo({ audience: 'new clients 18+ with no RB account in the last 6 months' })));
  assert.ok(!newClientsOnly(promo({ audience: 'new and existing Air Bank clients with O2 services' })));
  assert.ok(atMyBank(promo({ bank: 'ČSOB' }), ['čsob']));
});
