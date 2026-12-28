import { useState } from 'react';
import Icon from '../Icon';
import { askNumber, notify, toast } from '../Dialog';
import EntryRow from '../EntryRow';
import {
  type Condition, type Data, type Goal, BACKUP_DAYS, BEHIND_DAYS, activeGoals, addMonths, backupDue, behind, behindText, conditionCurrency, conditionText, currencySymbol,
  dayLabel, dayOf, daysBetween, daysInMonth, daysLeft, entriesFor, entrySubject, formatMoney, goalMet, monthLabel, monthOf, nextId, parseAmount, progress, progressText, runStatus, sharedWith, windowDaysLeft,
} from '../logic';
import { dayShort, offerOf, unseenChange } from '../offers';
import { dueRewards, total } from '../rewards';
import { go } from '../route';
import { accountColor, TabScreen } from '../Shell';
import { backupSnooze, exportBackup, lastExport, snoozeBackup, update, useData } from '../store';

// Today; logged into a past or future month, it is dated on that month's last day. A window goal's entry stays inside the window.
const entryDate = (m: string, g: Goal) => {
  const now = new Date();
  let day = m === monthOf(now) ? dayOf(now) : `${m}-${daysInMonth(m)}`;
  if (g.schedule === 'window' && g.start && g.end) day = day < g.start ? g.start : day > g.end ? g.end : day;
  return day;
};

// Account activity is logged once, against the account, and counts for every goal that measures the same thing.
function addEntry(m: string, g: Goal, c: Condition, value: number) {
  let id = 0;
  const date = entryDate(m, g);
  update((d) => { id = nextId(d.entries); return { ...d, entries: [...d.entries, { id, month: date.slice(0, 7), date, value, ...entrySubject(c) }] }; });
  return id;
}
const removeEntries = (pred: (e: Data['entries'][number]) => boolean) => update((d) => ({ ...d, entries: d.entries.filter((e) => !pred(e)) }));

function ConditionRow({ d, g, c, m }: { d: Data; g: Goal; c: Condition; m: string }) {
  const [open, setOpen] = useState(false);
  const p = progress(d, g, c, m);
  const acc = d.accounts.find((a) => a.id === c.accountId);
  const entries = entriesFor(d, g, c, m).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const pct = c.kind === 'balance' ? (p.met ? 100 : p.logged && p.target ? Math.max(0, Math.min(100, (p.done / p.target) * 100)) : 0)
    : Math.min(100, p.target ? (p.done / p.target) * 100 : 0);
  const cur = conditionCurrency(c);
  const sym = currencySymbol(cur);
  const scope = g.schedule === 'window' ? 'in this period' : 'this month';
  const shared = open ? sharedWith(d, g, c, m) : [];

  const plusOne = () => {
    const id = addEntry(m, g, c, 1);
    toast(`Payment ${p.done + 1} of ${p.target} logged`, 'Undo', () => removeEntries((e) => e.id === id));
  };
  const addAmount = async () => {
    const s = await askNumber(c.kind === 'spend' ? `Amount spent with ${acc?.name ?? 'card'} (${cur})` : `Amount received to ${acc?.name ?? 'account'} (${cur})`);
    if (s == null) return;
    const n = parseAmount(s);
    if (n == null) return notify(`Enter an amount in ${cur}, e.g. 1 250 or 99,90.`);
    const id = addEntry(m, g, c, n);
    toast(`${formatMoney(n, cur)} added`, 'Undo', () => removeEntries((e) => e.id === id));
  };
  const setBalance = async () => {
    const s = await askNumber(`Current balance of ${acc?.name ?? 'account'} (${cur})`, 'Save');
    if (s == null) return;
    const n = parseAmount(s, true);
    if (n == null) return notify(`Enter the balance in ${cur}, e.g. 25 000 or -150,50.`);
    const id = addEntry(m, g, c, n);
    toast(`Balance ${formatMoney(n, cur)} saved`, 'Undo', () => removeEntries((e) => e.id === id));
  };
  const toggle = () => (p.done ? removeEntries((e) => entries.some((x) => x.id === e.id)) : addEntry(m, g, c, 1));

  return (
    <div className={'cond' + (p.met ? ' met' : '')}>
      <div className="cond-main">
        {c.kind === 'check' ? (
          <button className={'checkbox' + (p.done ? ' on' : '')} role="checkbox" aria-checked={!!p.done} onClick={toggle}>
            {p.done ? <Icon name="check" size={18} /> : null}
            <span className="sr-only">{conditionText(c, d.accounts)}</span>
          </button>
        ) : null}
        <button className="cond-text" aria-expanded={c.kind === 'check' ? undefined : open} onClick={() => (c.kind === 'check' ? toggle() : setOpen(!open))}>
          <span className="cond-label">
            {acc && <span className="dot" style={{ background: accountColor(acc.color) }} />}
            {conditionText(c, d.accounts)}
          </span>
          {c.kind !== 'check' && <span className="cond-progress">{progressText(c, p)}{p.met ? ' ✓' : ''}</span>}
        </button>
        {c.kind === 'count' && <button className="quick" onClick={plusOne} aria-label={`Log a payment with ${acc?.name}`}>+1</button>}
        {(c.kind === 'spend' || c.kind === 'deposit') && <button className="quick" onClick={addAmount} aria-label={`Add an amount for ${acc?.name}`}>+ {sym}</button>}
        {c.kind === 'balance' && <button className="quick" onClick={setBalance} aria-label={`Log the balance of ${acc?.name}`}>= {sym}</button>}
      </div>
      {c.kind !== 'check' && <div className="bar" aria-hidden><span style={{ width: `${pct}%` }} /></div>}
      {open && (
        <ul className="entries">
          {entries.length === 0 && <li className="muted">Nothing logged {scope}.</li>}
          {c.kind === 'balance' && entries.length > 0 && <li className="muted">The balance logged last counts. Log it again near the end.</li>}
          {entries.map((e) => <EntryRow key={e.id} e={e} inPeriod={(date) => entriesFor({ ...d, entries: [{ ...e, date, month: date.slice(0, 7) }] }, g, c, m).length > 0} />)}
          {shared.length > 0 && <li className="muted">Also counts for {shared.map((x) => `“${x.title}”`).join(', ')}.</li>}
        </ul>
      )}
    </div>
  );
}

/** The line under a goal: which month of a fixed run, or the window's dates and days left. */
function scheduleTag(d: Data, g: Goal, m: string, now: Date): string | null {
  if (g.schedule === 'once') return 'Only this month';
  if (g.schedule === 'window') {
    if (!g.start || !g.end) return null;
    const range = `${dayLabel(g.start)} – ${dayLabel(g.end, true)}`;
    const today = dayOf(now);
    if (today < g.start) return `${range} · starts in ${daysBetween(today, g.start)} ${daysBetween(today, g.start) === 1 ? 'day' : 'days'}`;
    if (today > g.end) return `${range} · ended`;
    const left = windowDaysLeft(g, now);
    return `${range} · ${left === 1 ? 'last day' : `${left} days left`}`;
  }
  const r = runStatus(d, g, m, now);
  if (!r) return null;
  if (r.perMonth) return `Month ${r.index} of ${r.months} · each month pays · ${r.met} met so far`;
  const need = r.required < r.months ? `${r.required} of ${r.months}` : `all ${r.months}`;
  const state = r.earned ? 'reward earned' : r.reachable ? `${r.met} met so far` : `${r.met} met, can’t reach ${r.required} any more`;
  return `Month ${r.index} of ${r.months} · needs ${need} · ${state}`;
}

function GoalCard({ d, g, m, late, now }: { d: Data; g: Goal; m: string; late: boolean; now: Date }) {
  const met = goalMet(d, g, m);
  const n = g.conditions.filter((c) => progress(d, g, c, m).met).length;
  const tag = scheduleTag(d, g, m, now);
  const offer = offerOf(g);
  const change = offer && unseenChange(g);
  return (
    <article className={'goal' + (met ? ' met' : late ? ' late' : '')}>
      <header>
        <div className="goal-title">
          <h2>{g.title}</h2>
          {g.benefit && <p className="benefit">{g.benefit}</p>}
        </div>
        <span className={'chip ' + (met ? 'ok' : late ? 'soon' : 'neutral')}>
          {met ? 'Met' : g.conditions.length > 1 ? `${n} of ${g.conditions.length}` : late ? 'Behind' : 'Open'}
        </span>
      </header>
      {g.conditions.map((c) => <ConditionRow key={c.id} d={d} g={g} c={c} m={m} />)}
      {change && (
        <div className="banner warn offer-changed">
          <Icon name="info" />
          <span><strong>The offer changed on {dayShort(change.date)}:</strong> {change.text} <button className="link" onClick={() => go(`/offer/${offer.id}`)}>Check the terms</button></span>
        </div>
      )}
      {(tag || offer) && (
        <p className="tag">{tag}{tag && offer && ' · '}{offer && <button className="link" aria-label={`Offer terms for ${g.title}`} onClick={() => go(`/offer/${offer.id}`)}>Offer terms</button>}</p>
      )}
    </article>
  );
}

function BackupBanner({ d, now }: { d: Data; now: Date }) {
  const [, redraw] = useState(0); // the export and snooze times aren't part of the data
  const last = lastExport();
  if (!backupDue(d, last, backupSnooze(), now)) return null;
  const done = () => redraw((n) => n + 1);
  return (
    <div className="banner tip" role="status">
      <Icon name="download" />
      <span>
        <strong>{last ? `No backup for over ${BACKUP_DAYS} days.` : 'No backup yet.'}</strong> Your data is only on this device.{' '}
        <button className="link" onClick={async () => { if (await exportBackup()) done(); }}>Export now</button>{' · '}
        <button className="link" onClick={() => { snoozeBackup(7); done(); }}>Later</button>
      </span>
    </div>
  );
}

export default function Month({ month }: { month: string }) {
  const d = useData();
  const now = new Date();
  const current = monthOf(now);
  const goals = activeGoals(d, month);
  const late = behind(d, month, now);
  const lateIds = new Set(late.map((g) => g.id));
  // In the reminder window, the goals that are behind come first.
  const sorted = late.length ? [...goals].sort((a, b) => Number(lateIds.has(b.id)) - Number(lateIds.has(a.id))) : goals;
  const met = goals.filter((g) => goalMet(d, g, month)).length;
  const left = daysLeft(now);
  const overdue = month === current ? dueRewards(d, now).filter((x) => x.overdue) : [];
  const reminder = behindText(late, now);
  const nav = (n: number) => go(`/month?m=${addMonths(month, n)}`);

  return (
    <TabScreen
      tab="month"
      title={
        <span className="month-nav">
          <button className="icon-btn small" aria-label="Previous month" onClick={() => nav(-1)}><Icon name="back" /></button>
          <span>{monthLabel(month)}</span>
          <button className="icon-btn small" aria-label="Next month" onClick={() => nav(1)}><Icon name="next" /></button>
        </span>
      }
    >
      <p className="summary">
        {goals.length ? `${met} of ${goals.length} goals met` : 'No goals this month'}
        {month === current && ` · ${left === 1 ? 'last day' : `${left} days left`}`}
        {month !== current && <> · <button className="link" onClick={() => go('/month')}>Back to this month</button></>}
      </p>

      {late.length > 0 && (
        <div className="banner warn" role="status">
          <Icon name="alert" />
          <span><strong>{reminder.lead}:</strong> {reminder.text}</span>
        </div>
      )}

      {overdue.length > 0 && (
        <div className="banner warn" role="status">
          <Icon name="gift" />
          <span><strong>{overdue.length === 1 ? '1 reward is' : `${overdue.length} rewards are`} overdue:</strong> {formatMoney(total(overdue))}. <button className="link" onClick={() => go('/history')}>Check</button></span>
        </div>
      )}

      {month === current && <BackupBanner d={d} now={now} />}

      {d.accounts.length === 0 && d.goals.length === 0 && (
        <div className="panel intro">
          <h2>Start here</h2>
          <p>1. Add the bank cards and accounts your goals are about.</p>
          <p>2. Add goals, e.g. “5 payments with ČSOB Visa”, “Receive 15 000 Kč to the Air Bank account”, or “Spend 200 € within 30 days of signing up”.</p>
          <p>3. Log each payment here with +1. In the last {BEHIND_DAYS} days of the month, goals that are behind are flagged.</p>
          <button className="primary" onClick={() => go('/account/new')}>Add a card or account</button>
        </div>
      )}
      {d.accounts.length > 0 && goals.length === 0 && (
        <div className="empty">
          <p>No goals for {monthLabel(month)}.</p>
          <button className="secondary" onClick={() => go(`/goal/new?m=${month}`)}><Icon name="plus" />Add a goal</button>
        </div>
      )}

      {sorted.map((g) => <GoalCard key={g.id} d={d} g={g} m={month} late={lateIds.has(g.id)} now={now} />)}

      {goals.length > 0 && (
        <button className="secondary add-more" onClick={() => go(`/goal/new?m=${month}`)}><Icon name="plus" />Add a goal</button>
      )}
    </TabScreen>
  );
}
