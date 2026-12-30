import { useState } from 'react';
import { addBankToCalendar } from '../addToCalendar';
import Icon from '../Icon';
import { dayOf, isDay } from '../logic';
import { type Promo, DATA, bankWait, dayLong, eligibleFrom, headline, isCurrent, offerPrefs, setLeft, togglePref } from '../offers';
import { go } from '../route';
import { SubScreen } from '../Shell';
import { update, useData } from '../store';

/** What leaving on `left` means for the bank's offers for new clients. */
function Waiting({ bank, left, today, offers }: { bank: string; left: string; today: string; offers: Promo[] }) {
  const months = bankWait(bank);
  const from = months == null ? null : eligibleFrom(months, left);
  return (
    <>
      {from ? (
        <p>{from <= today ? <>By its usual rule you count as a new client again.</> : <>By its usual rule you count as a new client again from <strong>{dayLong(from)}</strong>, {months} months after leaving.</>}</p>
      ) : <p>No usual waiting time is known for this bank{offers.some((p) => { const day = eligibleFrom(p.newAfter, left); return day && day <= today; }) ? '.' : ', so its offers for new clients stay hidden.'}</p>}
      {offers.length > 0 && (
        <ul className="plain">
          {offers.map((p) => {
            const day = eligibleFrom(p.newAfter, left);
            const late = !!day && !!p.validUntil && day > p.validUntil;
            return (
              <li key={p.id}>
                <button className="link" onClick={() => go(`/offer/${p.id}`)}>{p.product} · {headline(p)}</button>
                <span className="muted">{!day ? 'not for you' : day <= today ? 'open to you' : late ? 'ends before then' : `from ${dayLong(day)}`}</span>
              </li>
            );
          })}
        </ul>
      )}
      {from && from > today && <button className="secondary" onClick={() => addBankToCalendar(bank, from)}><Icon name="calendar" />Remind me in my calendar</button>}
    </>
  );
}

function BankPanel({ bank, today }: { bank: string; today: string }) {
  const prefs = offerPrefs(useData());
  const left = prefs.left?.[bank];
  const client = prefs.clientOf.includes(bank);
  const [text, setText] = useState(left ?? '');
  const none = () => update((d) => (client ? togglePref(d, 'clientOf', bank) : setLeft(d, bank, null)));
  return (
    <section className="panel">
      <h2>{bank}</h2>
      <div className="segmented" role="group" aria-label={bank}>
        <button aria-pressed={!client && !left} onClick={none}>Never</button>
        <button aria-pressed={client} onClick={() => { if (!client) update((d) => togglePref(d, 'clientOf', bank)); }}>I’m with it</button>
        <button aria-pressed={!!left} onClick={() => { if (!left) { setText(today); update((d) => setLeft(d, bank, today)); } }}>I left</button>
      </div>
      {left && (
        <>
          <label className="field">
            <span className="field-label">Last day you had an account there</span>
            <input className="input" type="date" value={text} onChange={(e) => { const day = e.target.value; setText(day); if (isDay(day)) update((d) => setLeft(d, bank, day)); }} />
          </label>
          <Waiting bank={bank} left={left} today={today} offers={DATA.promos.filter((p) => p.bank === bank && p.newClients && isCurrent(p, today))} />
        </>
      )}
    </section>
  );
}

/** Which banks the user is with or has left, and when they count as a new client again. */
export default function Banks() {
  const today = dayOf(new Date());
  const { clientOf, left } = offerPrefs(useData());
  // Fixed while the screen is open, so a panel doesn't vanish under the finger.
  const [banks] = useState(() => [...new Set([...DATA.promos.filter((p) => p.newClients && isCurrent(p, today)).map((p) => p.bank), ...clientOf, ...Object.keys(left ?? {})])]
    .sort((a, b) => a.localeCompare(b, 'cs')));
  return (
    <SubScreen title="Your banks" back="/offers">
      <p className="summary">Offers for new clients are hidden for banks you’re with, and for banks you left until you count as new again.</p>
      {banks.map((b) => <BankPanel key={b} bank={b} today={today} />)}
      <p className="legend">Waiting times come from the offers’ terms and can change. Some offers also look at past bonuses, so check the terms before signing up.</p>
    </SubScreen>
  );
}
