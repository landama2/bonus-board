import { bankFile, calendarFile } from './calendar';
import { notify } from './Dialog';
import type { Goal } from './logic';
import { load, shareFile } from './store';

/** Hands the goals' reminders to the phone's calendar. */
export async function addToCalendar(goals: Goal[]) {
  const file = calendarFile(goals, load().accounts, new Date());
  if (!file) return notify(goals.length === 1 ? 'This goal has no reminder left: it ends too soon, or is finished.' : 'No goal has a reminder left.');
  await shareFile(file, 'bonus-board-reminders', 'ics', 'text/calendar');
}

/** A reminder for the day the user counts as a new client of a bank again. */
export const addBankToCalendar = (bank: string, day: string) => shareFile(bankFile(bank, day, new Date()), 'bonus-board-new-client', 'ics', 'text/calendar');
