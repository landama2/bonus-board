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

/** The calendar file for these goals, or null when none has a reminder left. Events are at 9:00, wherever the phone is. */
export function calendarFile(goals: Goal[], accounts: Account[], now: Date): string | null {
  const compact = (day: string) => day.replaceAll('-', '');
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const events = goals.flatMap((g) => {
    const w = reminder(g, now);
    if (!w) return [];
    const text = [...g.conditions.map((c) => conditionText(c, accounts)), ...(g.benefit ? [g.benefit] : [])].join('\n');
    return [
      'BEGIN:VEVENT',
      `UID:goal-${g.id}-${g.month}@bonus-board`, // the same goal added again replaces its event where the calendar supports it
      `DTSTAMP:${stamp}`,
      `DTSTART:${compact(w.day)}T090000`,
      'DURATION:PT15M',
      ...(w.monthly ? [`RRULE:FREQ=MONTHLY;BYMONTHDAY=-${BEHIND_DAYS}${w.last ? `;UNTIL=${compact(alertDay(w.last))}T090000` : ''}`] : []),
      `SUMMARY:${escape(`Check: ${g.title}`)}`,
      `DESCRIPTION:${escape(text)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(g.title)}`, 'TRIGGER:PT0S', 'END:VALARM',
      'END:VEVENT',
    ];
  });
  if (!events.length) return null;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bonus Board//EN', ...events, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
