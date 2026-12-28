import { ask } from '../Dialog';
import Icon from '../Icon';
import { importBackup } from '../importBackup';
import { EMPTY } from '../logic';
import { type Unreadable, save, shareFile } from '../store';

/** Shown instead of the app when the stored data can't be read. It stays untouched until the person replaces it. */
export default function Recovery({ data }: { data: Unreadable }) {
  const startOver = async () => {
    if (await ask('Delete the saved data and start with an empty app? Save a copy first if you may need it.', 'Delete', true)) save(EMPTY);
  };
  return (
    <div className="screen">
      <header className="topbar"><h1>Bonus Board</h1></header>
      <main className="content sub">
        <div className="banner warn" role="alert">
          <Icon name="alert" />
          <span>{data.newer ? 'Your data was saved by a newer version of this app.' : 'Your saved data is damaged and can’t be read.'} Nothing has been deleted.</span>
        </div>
        {data.newer && (
          <section className="panel">
            <h2>Update the app</h2>
            <p>Go online and reload. The update can take a moment, so try again if this message comes back.</p>
            <button className="primary" onClick={() => location.reload()}>Reload</button>
          </section>
        )}
        <section className="panel">
          <h2>Your data</h2>
          <p>Save a copy of the data as it is now, then restore your last backup or start over.</p>
          <div className="row two">
            <button className="secondary" onClick={() => shareFile(data.raw, 'goals-unreadable')}><Icon name="download" />Save a copy</button>
            <label className="secondary file-btn">
              <Icon name="upload" />Restore
              <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { importBackup(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
          </div>
          <button className="link" onClick={startOver}>Start over</button>
        </section>
      </main>
    </div>
  );
}
