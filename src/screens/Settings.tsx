import { useState } from 'react';
import Icon from '../Icon';
import { importBackup } from '../importBackup';
import { addToCalendar } from '../addToCalendar';
import { BEHIND_DAYS, isFinished } from '../logic';
import { SubScreen } from '../Shell';
import { exportBackup, lastExport, useData } from '../store';

export default function Settings() {
  const d = useData();
  const [last, setLast] = useState(lastExport);
  const doExport = async () => { if (await exportBackup()) setLast(lastExport()); };

  const goals = d.goals.filter((g) => !isFinished(g, new Date()));
  return (
    <SubScreen title="Settings" back="/month">
      <section className="panel">
        <h2>Backup</h2>
        <p>Everything is stored only on this device. Export a backup now and then, to keep it safe or move it to another phone.</p>
        <p>{last ? `Last export: ${new Date(last).toLocaleDateString('en-GB', { dateStyle: 'medium' })}` : 'Never exported.'} · {d.goals.length} goals, {d.accounts.length} accounts.</p>
        <div className="row two">
          <button className="secondary" onClick={doExport}><Icon name="download" />Export</button>
          <label className="secondary file-btn">
            <Icon name="upload" />Import
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { importBackup(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
      </section>
      <section className="panel">
        <h2>Reminder</h2>
        <p>In the last {BEHIND_DAYS} days of each month, the Month screen shows a banner with the goals that are still behind. When the app is installed, its icon also shows that number, where the phone supports it.</p>
        <p>To be reminded without opening the app, add the goals to your calendar: one event each, at 9:00 when its last {BEHIND_DAYS} days begin. They don’t follow later changes, so after editing or deleting a goal, update the calendar too.</p>
        <button className="secondary" disabled={!goals.length} onClick={() => addToCalendar(goals)}><Icon name="calendar" />Add {goals.length === 1 ? '1 goal' : `${goals.length} goals`} to calendar</button>
      </section>
    </SubScreen>
  );
}
