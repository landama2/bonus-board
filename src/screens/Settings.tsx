import { useState } from 'react';
import Icon from '../Icon';
import { importBackup } from '../importBackup';
import { BEHIND_DAYS } from '../logic';
import { SubScreen } from '../Shell';
import { exportBackup, lastExport, useData } from '../store';

export default function Settings() {
  const d = useData();
  const [last, setLast] = useState(lastExport);
  const doExport = async () => { if (await exportBackup()) setLast(lastExport()); };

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
      </section>
    </SubScreen>
  );
}
