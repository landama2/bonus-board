import test from 'node:test';
import assert from 'node:assert/strict';
import {
  type Promo, DATA, DATA_DATE, bankBadge, bankWait, byValue, changesByDate, deadlineLevel, eligibleFrom, endingSoon, filterOffers, freshOffers, goalFromOffer, goalReward, headline, hiddenBy, isCurrent, isEnded, isReferral, markSeen, newAgain, parseFilters, rewardKind,
  filterQuery, offerOf, setLeft, togglePref, typesIn, unseenChange, untilText,
} from './offers';
import { type Goal, EMPTY, NEW_ACCOUNT, goalError, openAccount, parseBackup } from './logic';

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

test('an offer is over once its last sign-up day has passed, even before the next weekly update', () => {
  const p = promo({ validUntil: '2026-12-31' });
  assert.ok(isCurrent(p, '2026-12-31') && isEnded(p, '2027-01-01'));
  assert.equal(untilText(p, '2027-01-01'), 'Ended 31 Dec');
  assert.ok(isEnded(promo({ status: 'ended' }), '2026-12-07'));
  assert.ok(isCurrent(promo({}), '2030-01-01'), 'no end date');
  assert.ok(isCurrent(promo({ status: 'unclear', validUntil: '2026-11-30' }), '2026-12-07'), 'may have been extended');
});

test('deadline level: urgent up to 7 days, soon up to 30, both ends included', () => {
  const today = '2026-12-07';
  const level = (validUntil?: string, status: Promo['status'] = 'active') => deadlineLevel(promo({ validUntil, status }), today);
  assert.deepEqual(['2026-12-07', '2026-12-13'].map((d) => level(d)), ['urgent', 'urgent']);
  assert.deepEqual(['2026-12-14', '2027-01-05'].map((d) => level(d)), ['soon', 'soon']);
  assert.deepEqual([level('2027-01-06'), level('2026-12-06'), level()], [null, null, null]);
  assert.deepEqual([level('2026-12-09', 'ended'), level('2026-12-09', 'unclear')], [null, null]);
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

test('a goal knows its offer, and which changes to it are new', () => {
  const p = promo({ id: 'a', goal: { schedule: 'monthly', conditions: [{ kind: 'count', target: 5 }] } });
  const ps = [promo({ id: 'other' }), p];
  const g = goalFromOffer(p, new Date(2026, 11, 7), () => 1)!;
  assert.deepEqual([g.offer, g.offerSeen], ['a', DATA_DATE]);
  assert.ok(DATA.changes.every((x) => !unseenChange({ ...g, offer: x.id })), 'nothing is new to a goal made today');
  assert.equal(offerOf({ ...g, title: 'Renamed' }, ps), p);
  const old: Goal = { ...g, offer: undefined, offerSeen: undefined };
  assert.equal(offerOf(old, ps), p, 'made before the link was stored');
  assert.equal(offerOf({ ...old, title: 'Mine' }, ps), undefined);
  assert.equal(offerOf({ ...g, offer: 'gone' }, ps), undefined);
  const c = (date: string, kind: 'changed' | 'ended' = 'changed', id = 'a') => ({ date, id, kind, text: date });
  const seen = { ...g, offerSeen: '2026-12-07' };
  assert.equal(unseenChange(seen, [c('2026-12-07'), c('2026-12-21', 'changed', 'other'), c('2026-12-28', 'ended')]), undefined);
  assert.equal(unseenChange(seen, [c('2026-12-21'), c('2026-12-14')])!.date, '2026-12-21');
  assert.equal(unseenChange(old, [c('2026-12-21')]), undefined);
});

test('hidden offers: by hand, or for new clients of a bank the user is with', () => {
  const p = promo({ id: 'a', bank: 'B', newClients: true, goal: { schedule: 'once', conditions: [{ kind: 'check', label: 'x' }] } });
  assert.equal(hiddenBy(p, EMPTY, '2026-12-28'), null);
  const client = togglePref(EMPTY, 'clientOf', 'B');
  assert.equal(hiddenBy(p, client, '2026-12-28'), 'client');
  assert.equal(hiddenBy(promo({ bank: 'B' }), client, '2026-12-28'), null, 'open to existing clients');
  assert.equal(hiddenBy(promo({ newClients: true }), client, '2026-12-28'), null, 'another bank');
  assert.equal(hiddenBy(DATA.promos[0]!, { ...togglePref(EMPTY, 'clientOf', DATA.promos[0]!.bank), goals: [goalFromOffer(DATA.promos[0]!, new Date(), () => 1)!] }, '2026-12-28'), null, 'already a goal');
  const hand = togglePref(client, 'hidden', 'a');
  assert.equal(hiddenBy(p, hand, '2026-12-28'), 'hand');
  assert.deepEqual(parseBackup(JSON.stringify(hand)), hand);
  assert.deepEqual(parseBackup(JSON.stringify({ ...EMPTY, offers: { hidden: [1, 'a'] } })).offers, { clientOf: [], hidden: ['a'] });
  assert.deepEqual(togglePref(togglePref(hand, 'hidden', 'a'), 'clientOf', 'B').offers, { clientOf: [], hidden: [] });
});

test('banks the user left: hidden until they count as a new client again', () => {
  assert.equal(eligibleFrom(12, '2026-01-15'), '2027-01-16');
  assert.equal(eligibleFrom(6, '2026-08-31'), '2027-03-01', 'a shorter month');
  assert.deepEqual([eligibleFrom('2025-01-01', '2024-12-31'), eligibleFrom('2025-01-01', '2025-01-01'), eligibleFrom(undefined, '2010-01-01')], ['2025-01-01', null, null]);
  const p = promo({ bank: 'B', newClients: true, newAfter: 6 });
  const d = setLeft(togglePref(EMPTY, 'clientOf', 'B'), 'B', '2026-08-10');
  assert.deepEqual(d.offers, { clientOf: [], hidden: [], left: { B: '2026-08-10' } });
  assert.deepEqual([hiddenBy(p, d, '2027-02-10'), newAgain(p, d, '2027-02-10')], ['left', false]);
  assert.deepEqual([hiddenBy(p, d, '2027-02-11'), newAgain(p, d, '2027-02-11')], [null, true]);
  assert.equal(hiddenBy(promo({ bank: 'B', newClients: true }), d, '2036-01-01'), 'left', 'terms don’t say when');
  assert.equal(hiddenBy(promo({ bank: 'B' }), d, '2026-12-28'), null, 'open to anyone');
  assert.deepEqual(parseBackup(JSON.stringify(d)), d);
  assert.deepEqual(parseBackup(JSON.stringify({ ...EMPTY, offers: { left: { B: 'x' } } })).offers, { clientOf: [], hidden: [] });
  assert.deepEqual(togglePref(d, 'clientOf', 'B').offers, { clientOf: ['B'], hidden: [] });
  assert.deepEqual(setLeft(d, 'B', null).offers, { clientOf: [], hidden: [] });
  assert.equal(bankWait('B', [p, promo({ bank: 'B', newAfter: 12 }), promo({ bank: 'C', newAfter: 24 }), promo({ bank: 'B', newAfter: '2025-01-01' })]), 12);
  assert.deepEqual(['ČSOB', 'MONETA Money Bank', 'mBank'].map((b) => bankWait(b)), [12, 6, undefined]);
});

test('new since the last visit: added and changed offers the user can see', () => {
  const c = (date: string, id: string, kind: 'new' | 'changed' | 'ended') => ({ date, id, kind, text: '' });
  const promos = [promo({ id: 'a' }), promo({ id: 'b' }), promo({ id: 'over', validUntil: '2026-12-27' }), promo({ id: 'mine', bank: 'B', newClients: true })];
  const changes = [c('2026-12-28', 'a', 'changed'), c('2026-12-28', 'over', 'new'), c('2026-12-28', 'mine', 'new'), c('2026-12-21', 'a', 'new'), c('2026-12-21', 'b', 'changed'), c('2026-12-14', 'b', 'ended')];
  const of = (seen?: string, d = EMPTY) => [...freshOffers(d, seen, '2026-12-28', { promos, changes })];
  assert.deepEqual(of('2026-12-14'), [['a', 'new'], ['mine', 'new'], ['b', 'changed']]);
  assert.deepEqual(of('2026-12-21'), [['a', 'changed'], ['mine', 'new']]);
  assert.deepEqual(of('2026-12-28'), []);
  assert.deepEqual(of(), of('2026-12-21'), 'never opened: the latest update');
  assert.deepEqual(of('2026-12-21', togglePref(EMPTY, 'clientOf', 'B')), [['a', 'changed']]);
  const d = markSeen(togglePref(EMPTY, 'hidden', 'a'));
  assert.deepEqual(d.offers, { clientOf: [], hidden: ['a'], seen: DATA_DATE });
  assert.deepEqual(parseBackup(JSON.stringify(d)), d);
  assert.equal(freshOffers(d, d.offers!.seen, DATA_DATE).size, 0);
});

test('the reward amount is prefilled only when it is one plain amount', () => {
  const of = (reward: string) => goalReward(promo({ reward }));
  assert.deepEqual(['500 Kč', '2 500 Kč', '10 × 400 Kč', '300 Kč a month'].map(of), [500, 2500, 400, 300]);
  assert.deepEqual(['up to 1 500 Kč + up to 1 500 Kč cashback', '6 × up to 1 000 Kč + 2 000 Kč', '4,2 % p.a.', '1 Nike share'].map(of), [undefined, undefined, undefined, undefined]);
});

test('every cash offer that can be a goal prefills its reward', () => {
  for (const p of DATA.promos.filter((x) => x.goal && rewardKind(x) === 'cash')) assert.ok(goalReward(p)! > 0, p.id);
  const of = (id: string) => goalReward(DATA.promos.find((p) => p.id === id)!);
  assert.deepEqual(['rb-novy-ucet-6x500-2026', 'csob-postovni-ucet-2500-2026', 'csobss-bonus-6x1000-2000-2026'].map(of), [500, 500, 2000]);
});

test('saving a goal can add the account at a bank the user is new to', () => {
  const g = goalFromOffer(promo({ goal: { schedule: 'monthly', conditions: [{ kind: 'count', target: 5 }, { kind: 'deposit', target: 10, currency: 'EUR' }, { kind: 'check', label: 'x' }] } }), new Date(2026, 11, 7), () => 1)!;
  const draft = { ...g, conditions: g.conditions.map((c) => (c.kind === 'check' ? c : { ...c, accountId: NEW_ACCOUNT })) };
  assert.equal(goalError(draft), null);
  const d = { ...EMPTY, accounts: [{ id: 4, name: 'Other' }] };
  const out = openAccount(d, draft, 'X', '#000');
  assert.deepEqual(out.data.accounts, [{ id: 4, name: 'Other' }, { id: 5, name: 'X', bank: 'X', color: '#000', currencies: ['EUR'] }]);
  assert.deepEqual(out.goal.conditions.map((c) => c.accountId), [5, 5, undefined], 'one account for all conditions');
  const picked = { ...draft, conditions: draft.conditions.map((c) => ({ ...c, accountId: 4 })) };
  assert.equal(openAccount(d, picked, 'X', '#000').data, d, 'nothing added when an account was picked');
});

test('referral bonuses are told apart from the banks’ own promotions', () => {
  const refs = DATA.promos.filter(isReferral);
  assert.ok(refs.length > 0);
  assert.ok(DATA.promos.some((p) => !isReferral(p)));
});

const filters = (q: string) => parseFilters(new URLSearchParams(q));

test('filters survive the address, and junk in it is ignored', () => {
  assert.equal(filterQuery(filters('')), '');
  const q = '?view=referrals&type=savings,crypto&hide=children,business&reward=cash&confirmed=1&goal=1&sort=ending';
  assert.deepEqual(filters(decodeURIComponent(filterQuery(filters(q)))), filters(q));
  assert.deepEqual(filters(q).types, ['savings', 'crypto']);
  assert.deepEqual(filters('type=nope,constructor&hide=x&reward=y&view=z&sort=w'), filters(''));
});

test('filtering: types add up, the other filters narrow', () => {
  const ps = [
    promo({ id: 'acc', rewardCzk: 500 }), promo({ id: 'kid', only: 'children', rewardCzk: 900 }), promo({ id: 'sav', category: 'savings', reward: '4 % p.a.' }),
    promo({ id: 'xtb', category: 'investment', confidence: 'aggregator-only', validUntil: '2026-12-31' }), promo({ id: 'inv', category: 'crypto', referral: true }),
  ];
  const ids = (q: string) => filterOffers(ps, filters(q)).map((p) => p.id);
  assert.deepEqual(ids(''), ['kid', 'acc', 'sav', 'xtb']);
  assert.deepEqual(ids('view=referrals'), ['inv']);
  assert.deepEqual(ids('type=savings,investment'), ['sav', 'xtb']);
  assert.deepEqual(ids('type=crypto'), ['kid', 'acc', 'sav', 'xtb'], 'a type this view has none of is ignored');
  assert.deepEqual(ids('hide=children&confirmed=1'), ['acc', 'sav']);
  assert.deepEqual(ids('reward=rate'), ['sav']);
  assert.deepEqual(ids('sort=ending')[0], 'xtb');
});

test('reward kinds in the dataset', () => {
  const kind = (id: string) => rewardKind(DATA.promos.find((p) => p.id === id)!);
  for (const id of ['unicredit-novy-ucet-4000-2026', 'moneta-tom-plus-cashback-5', 'kb-detsky-sporici-500', 'csobss-odmena-za-aktivitu-stavebko', 'fondee-doporuceni-500']) assert.equal(kind(id), 'cash', id);
  for (const id of ['fio-konto-4-02', 'xtb-uvitaci-urok-5-2026', 'mpss-sporeni-2plus-3', 'partners-doporuc-a-ziskej']) assert.equal(kind(id), 'rate', id);
  for (const id of ['trading212-free-share', 'etoro-bonus-akcie-500usd', 'portu-3-mesice-zdarma', 'patria-dip-sleva-50', 'saxo-pozvani-pratel', 'wise-pozvani-pratel']) assert.equal(kind(id), 'perk', id);
});

test('the type pills cover every current offer', () => {
  const current = DATA.promos.filter((p) => isCurrent(p, DATA.updated));
  for (const view of ['promos', 'referrals'] as const) {
    const all = filterOffers(current, { ...filters(''), view });
    assert.ok(all.length > 0);
    assert.ok(all.every((p) => typesIn(current, view).includes(p.category)));
  }
});
