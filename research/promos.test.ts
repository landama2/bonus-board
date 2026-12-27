import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { type Dataset, type Promo, check, render } from './promos.ts';

const promo = (o: Partial<Promo> = {}): Promo => ({
  id: 'x-bank-bonus', bank: 'X', product: 'Account', category: 'current-account', title: 'Bonus', reward: '500 Kč',
  conditions: ['Open it'], status: 'active', confidence: 'confirmed',
  sources: [{ url: 'https://example.cz/terms.pdf', kind: 'terms', checked: '2026-12-07' }],
  firstSeen: '2026-12-07', lastSeen: '2026-12-07', lastChanged: '2026-12-07', ...o,
});

test('the committed dataset is valid', () => {
  const d = JSON.parse(readFileSync(new URL('promos.json', import.meta.url), 'utf8')) as Dataset;
  assert.deepEqual(check(d, d.updated), []);
});

test('check catches bad entries', () => {
  const errs = check({ updated: '2026-12-07', changes: [{ date: '2026-12-07', id: 'nope', kind: 'new', text: 'x' }], promos: [
    promo({ validUntil: '2026-12-01' }),
    promo({ confidence: 'confirmed', sources: [{ url: 'https://a.cz', kind: 'aggregator', checked: '2026-12-07' }] }),
    promo({ id: 'Bad Id', conditions: [] }),
    promo({ id: 'old-tags', category: 'referral' as never, only: 'pets' as never }),
  ] }, '2026-12-07');
  assert.ok(errs.some((e) => e.includes('set it to ended')));
  assert.ok(errs.some((e) => e.includes('duplicate id')));
  assert.ok(errs.some((e) => e.includes('needs a bank or terms source')));
  assert.ok(errs.some((e) => e.includes('lowercase slug')));
  assert.ok(errs.some((e) => e.includes('at least one condition')));
  assert.ok(errs.some((e) => e.includes('no promotion has this id')));
  assert.ok(errs.some((e) => e.includes('unknown category "referral"')));
  assert.ok(errs.some((e) => e.includes('unknown group "pets"')));
});

test('report lists active promotions by value, ended ones apart', () => {
  const md = render({ updated: '2026-12-07', changes: [{ date: '2026-12-07', id: 'b', kind: 'new', text: 'Added.' }], promos: [
    promo({ id: 'a', bank: 'Small', rewardCzk: 100 }),
    promo({ id: 'b', bank: 'Big', rewardCzk: 5000, validUntil: '2026-12-20' }),
    promo({ id: 'c', bank: 'Old', status: 'ended', validUntil: '2026-06-30' }),
  ] }, '2026-12-07');
  assert.ok(md.indexOf('| Big |') < md.indexOf('| Small |'));
  assert.match(md, /## Ending within 30 days[\s\S]*\| Big \|/);
  assert.match(md, /## Changes on 2026-12-07\n\n- \*\*new\*\* · Big: Account: Added\./);
  assert.match(md, /## Ended\n\n- Old: Account, 500 Kč \(until 2026-06-30\)/);
});
