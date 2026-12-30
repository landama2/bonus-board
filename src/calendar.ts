// Calendar reminders: an .ics file with one event per goal, on the day its last BEHIND_DAYS days begin.
// The phone's own calendar then does the reminding, so no server or push is needed. Unit-tested in calendar.test.ts.

import {
  type Account, type Goal, BEHIND_DAYS, addDays, addMonths, conditionText, dayOf, daysInMonth, isFinished, lastMonthExclusive, monthOf,
} from './logic';

/** When to remind: the first day, and for monthly goals the last month (undefined = until stopped). */
type When = { day: string; monthly: boolean; last?: string };

const alertDay = (m: string) => addDays(`${m}-${daysInMonth(m)}`, 1 - BEHIND_DAYS);

/** Null when nothing is left to remind of. A day that has passed already gives way to tomorrow, if that is still in time. */
export function reminder(g: Goal, now: Date): When | null {
  if (isFinished(g, now)) return null;
  const today = dayOf(now);
  if (g.schedule !== 'monthly') {
    const end = g.schedule === 'window' ? g.end : `${g.month}-${daysInMonth(g.month)}`;
    if (!end) return null;
    let day = addDays(end, 1 - BEHIND_DAYS);
    if (g.schedule === 'window' && g.start && day < g.start) day = g.start;
    if (day <= today) day = addDays(today, 1);
    return day <= end ? { day, monthly: false } : null;
  }
  const stop = lastMonthExclusive(g);
  let m = g.month > monthOf(now) ? g.month : monthOf(now);
  if (alertDay(m) <= today) m = addMonths(m, 1); // this month's reminder is the app's banner by now
  return stop && m >= stop ? null : { day: alertDay(m), monthly: true, last: stop && addMonths(stop, -1) };
}

const compact = (day: string) => day.replaceAll('-', '');
const escape = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** Lines are at most 75 bytes; longer ones continue on the next line after a space. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  let out = '';
  let size = 0;
  for (const ch of line) {
    const n = bytes.encode(ch).length;
    if (size + n > 75) { out += '\r\n '; size = 1; }
    out += ch;
    size += n;
  }
  return out;
}

/** One event at 9:00, wherever the phone is. */
const event = (now: Date, uid: string, day: string, title: string, text: string, repeat: string[] = []) => [
  'BEGIN:VEVENT',
  `UID:${uid}@bonus-board`, // the same thing added again replaces its event where the calendar supports it
  `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
  `DTSTART:${compact(day)}T090000`,
  'DURATION:PT15M',
  ...repeat,
  `SUMMARY:${escape(title)}`,
  `DESCRIPTION:${escape(text)}`,
  'TRANSP:TRANSPARENT',
  'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(title)}`, 'TRIGGER:PT0S', 'END:VALARM',
  'END:VEVENT',
];
const calendar = (events: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bonus Board//EN', ...events, 'END:VCALENDAR', ''].map(fold).join('\r\n');

/** The calendar file for the day the user counts as a new client of a bank again. */
export const bankFile = (bank: string, day: string, now: Date) => calendar(event(now, `bank-${[...bank].map((c) => c.codePointAt(0)!.toString(36)).join('')}`, day,
  `${bank}: new client again`, 'You should count as a new client from today. Look at the bank’s offers in Bonus Board, and check the terms before signing up.'));

/** The calendar file for these goals, or null when none has a reminder left. */
export function calendarFile(goals: Goal[], accounts: Account[], now: Date): string | null {
  const events = goals.flatMap((g) => {
    const w = reminder(g, now);
    if (!w) return [];
    const text = [...g.conditions.map((c) => conditionText(c, accounts)), ...(g.benefit ? [g.benefit] : [])].join('\n');
    const repeat = w.monthly ? [`RRULE:FREQ=MONTHLY;BYMONTHDAY=-${BEHIND_DAYS}${w.last ? `;UNTIL=${compact(alertDay(w.last))}T090000` : ''}`] : [];
    return event(now, `goal-${g.id}-${g.month}`, w.day, `Check: ${g.title}`, text, repeat);
  });
  return events.length ? calendar(events) : null;
}
