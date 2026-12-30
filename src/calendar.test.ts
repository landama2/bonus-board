import test from 'node:test';
import assert from 'node:assert/strict';
import { bankFile, calendarFile, reminder } from './calendar';
import type { Goal } from './logic';

const goal = (o: Partial<Goal>): Goal => ({ id: 1, title: 'G', conditions: [{ id: 1, kind: 'check', label: 'x' }], schedule: 'monthly', month: '2026-09', order: 0, ...o });
const day = (s: string) => new Date(`${s}T12:00`);

test('monthly: the 5th last day of the month, from the next one still ahead', () => {
  assert.deepEqual(reminder(goal({}), day('2026-12-10')), { day: '2026-12-27', monthly: true, last: undefined });
  assert.equal(reminder(goal({}), day('2026-12-27'))!.day, '2027-01-27');
  assert.equal(reminder(goal({}), day('2027-02-01'))!.day, '2027-02-24');
  assert.equal(reminder(goal({ month: '2027-04' }), day('2026-12-10'))!.day, '2027-04-26');
  assert.deepEqual(reminder(goal({ months: 6 }), day('2026-12-28')), { day: '2027-01-27', monthly: true, last: '2027-02' });
  assert.equal(reminder(goal({ months: 4 }), day('2026-12-28')), null, 'its last reminder has passed');
  assert.equal(reminder(goal({ endMonth: '2026-12' }), day('2026-12-10')), null, 'stopped');
});

test('one month and date range: 5 days before the end, or tomorrow when that has passed', () => {
  const w = (start: string, end: string) => goal({ schedule: 'window', start, end });
  assert.equal(reminder(w('2026-12-01', '2027-01-10'), day('2026-12-10'))!.day, '2027-01-06');
  assert.equal(reminder(w('2027-01-08', '2027-01-10'), day('2026-12-10'))!.day, '2027-01-08', 'not before it starts');
  assert.equal(reminder(w('2026-12-01', '2026-12-12'), day('2026-12-10'))!.day, '2026-12-11');
  assert.equal(reminder(w('2026-12-01', '2026-12-10'), day('2026-12-10')), null, 'ends today');
  assert.deepEqual(reminder(goal({ schedule: 'once', month: '2027-02' }), day('2026-12-10')), { day: '2027-02-24', monthly: false });
});

test('the file: repeats, escaping, folding and line ends', () => {
  const now = new Date('2026-12-10T08:00:00Z');
  const title = 'ČSOB; 5 plateb, příští měsíc a ještě mnohem delší název, aby se řádek musel zalomit';
  const file = calendarFile([goal({ months: 6, title, benefit: '3 000 Kč' }), goal({ id: 2, endMonth: '2026-10' })], [], now)!;
  const lines = file.split('\r\n');
  assert.ok(lines.every((l) => !l.includes('\n') && new TextEncoder().encode(l).length <= 75));
  const whole = file.replaceAll('\r\n ', '');
  assert.equal(whole.match(/BEGIN:VEVENT/g)!.length, 1, 'finished goals are left out');
  for (const s of ['DTSTAMP:20261210T080000Z', 'DTSTART:20261227T090000', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=-5;UNTIL=20270224T090000',
    `SUMMARY:Check: ${title.replace(';', '\\;').replaceAll(',', '\\,')}`, 'DESCRIPTION:x\\n3 000 Kč']) assert.ok(whole.includes(`\r\n${s}\r\n`), s);
  assert.equal(calendarFile([goal({ endMonth: '2026-10' })], [], now), null);
});

test('a bank: one event on the day the user is a new client again', () => {
  const file = bankFile('Česká spořitelna', '2027-06-15', new Date('2026-12-10T08:00:00Z')).replaceAll('\r\n ', '');
  for (const s of ['DTSTART:20270615T090000', 'SUMMARY:Česká spořitelna: new client again']) assert.ok(file.includes(`\r\n${s}\r\n`), s);
  assert.match(file, /UID:bank-[a-z0-9]+@bonus-board/);
  assert.ok(!file.includes('RRULE'));
});
