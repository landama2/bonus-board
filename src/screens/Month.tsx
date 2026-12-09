import { useState } from 'react';
import Icon, { type IconName } from '../Icon';
import { askNumber, toast } from '../Dialog';
import {
  type Condition, type Data, type Goal, type Money, type Status, BEHIND_DAYS, URGENCY, countsTowards, deadlines, icsOf, logPayment, moneyText, stakes, sumMoney, toCzk, elapsed, hasPace, status, activeGoals, addMonths, behind, conditionCurrency, conditionText, currencySymbol,
  dayLabel, dayOf, daysBetween, daysInMonth, daysLeft, entriesFor, formatMoney, isActive, monthLabel, scheduleText, monthOf, nextId, parseAmount, progress, progressText, runStatus, windowDaysLeft, periodOf,
} from '../logic';
import { go } from '../route';
import { COLORS, accountColor, TabScreen } from '../Shell';
import { exportBackup, lastExport, load, save, shareFile, update, useData } from '../store';
import { HOME_BANKS } from '../offers';

const CHIP: Record<Status, [string, string, IconName]> = {
  met: ['Met', 'ok', 'check'], missed: ['Missed', 'bad', 'close'], unlogged: ['Not logged', 'neutral', 'help'],
  'at-risk': ['At risk', 'bad', 'alert'], behind: ['Behind pace', 'soon', 'alert'], 'on-track': ['On track', 'track', 'clock'], open: ['Open', 'neutral', 'clock'],
};

// Today; logged into a past or future month, it is dated on that month's last day. A window goal's entry stays inside the window.
const entryDate = (m: string, g: Goal) => {
  const now = new Date();
  let day = m === monthOf(now) ? dayOf(now) : `${m}-${daysInMonth(m)}`;
  if (g.schedule === 'window' && g.start && g.end) day = day < g.start ? g.start : day > g.end ? g.end : day;
  return day;
};

function addEntry(m: string, g: Goal, c: Condition, value: number) {
  let id = 0;
  const date = entryDate(m, g);
  update((d) => { id = nextId(d.entries); return { ...d, entries: [...d.entries, { id, month: date.slice(0, 7), conditionId: c.id, value, date }] }; });
  return id;
}
const removeEntries = (pred: (e: Data['entries'][number]) => boolean) => update((d) => ({ ...d, entries: d.entries.filter((e) => !pred(e)) }));

/** `share`: how much of the period is gone, for the pace tick (null when the period isn't running). */
function ConditionRow({ d, g, c, m, share, days, expanded }: { d: Data; g: Goal; c: Condition; m: string; share: number | null; days: number; expanded?: boolean }) {
  const [open, setOpen] = useState(!!expanded);
  const p = progress(d, g, c, m);
  const acc = d.accounts.find((a) => a.id === c.accountId);
  const entries = entriesFor(d, g, c, m).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const pct = c.kind === 'balance' ? (p.met ? 100 : p.logged && p.target ? Math.max(0, Math.min(100, (p.done / p.target) * 100)) : 0)
    : Math.min(100, p.target ? (p.done / p.target) * 100 : 0);
  const cur = conditionCurrency(c);
  const sym = currencySymbol(cur);
  const scope = g.schedule === 'window' ? 'in this period' : 'this month';
  const tick = share != null && share > 0 && hasPace(c) && !p.met ? share * 100 : null;
  // "3 to go · ≈ 1 a week" while the period runs.
  const left = p.target - p.done;
  const togo = share == null || p.met || !hasPace(c) ? null
    : `${c.kind === 'count' ? left : formatMoney(left, cur)} to go` + (days >= 14 && c.kind === 'count' ? ` · ≈ ${Math.ceil(left / (days / 7))} a week` : '');
  const metNow = (add: number) => (p.done + add >= p.target ? ' · condition met' : '');

  const plusOne = () => {
    const id = addEntry(m, g, c, 1);
    toast(`Payment ${p.done + 1} of ${p.target} logged${metNow(1)}`, 'Undo', () => removeEntries((e) => e.id === id));
  };
  const addAmount = async () => {
    const s = await askNumber(c.kind === 'spend' ? `Amount spent with ${acc?.name ?? 'card'} (${cur})` : `Amount received to ${acc?.name ?? 'account'} (${cur})`, 'Add',
      (x) => (parseAmount(x) == null ? `Enter an amount in ${cur}, e.g. 1 250 or 99,90.` : null));
    if (s == null) return;
    const n = parseAmount(s)!;
    const id = addEntry(m, g, c, n);
    toast(`${formatMoney(n, cur)} added${metNow(n)}`, 'Undo', () => removeEntries((e) => e.id === id));
  };
  const setBalance = async () => {
    const s = await askNumber(`Current balance of ${acc?.name ?? 'account'} (${cur})`, 'Save',
      (x) => (parseAmount(x, true) == null ? `Enter the balance in ${cur}, e.g. 25 000 or -150,50.` : null));
    if (s == null) return;
    const n = parseAmount(s, true)!;
    const id = addEntry(m, g, c, n);
    toast(`Balance ${formatMoney(n, cur)} saved`, 'Undo', () => removeEntries((e) => e.id === id));
  };
  const toggle = () => (p.done ? removeEntries((e) => entries.some((x) => x.id === e.id)) : addEntry(m, g, c, 1));

  return (
    <div className={'cond' + (p.met ? ' met' : '')}>
      <div className="cond-main">
        {/* A checkbox condition is one control: the whole row, with the box drawn inside. */}
        <button className="cond-text" role={c.kind === 'check' ? 'checkbox' : undefined} aria-checked={c.kind === 'check' ? !!p.done : undefined}
          aria-expanded={c.kind === 'check' ? undefined : open} onClick={() => (c.kind === 'check' ? toggle() : setOpen(!open))}>
          <span className="cond-label">
            {c.kind === 'check' && <span className={'checkbox' + (p.done ? ' on' : '')} aria-hidden>{p.done ? <Icon name="check" size={18} /> : null}</span>}
            {acc && <span className="dot" style={{ background: accountColor(acc.color) }} />}
            {conditionText(c, d.accounts)}
          </span>
          {c.kind !== 'check' && <span className="cond-progress">{progressText(c, p)}{p.met ? ' ✓' : ''}{togo && <span className="togo"> · {togo}</span>}</span>}
        </button>
        {c.kind === 'count' && <button className="quick" onClick={plusOne} aria-label={`Log a payment with ${acc?.name}`}>+1</button>}
        {(c.kind === 'spend' || c.kind === 'deposit') && <button className="quick" onClick={addAmount} aria-label={`Add an amount for ${acc?.name}`}>+ {sym}</button>}
        {c.kind === 'balance' && <button className="quick" onClick={setBalance} aria-label={`Log the balance of ${acc?.name}`}>= {sym}</button>}
      </div>
      {c.kind !== 'check' && (
        <div className="bar" aria-hidden>
          <span style={{ width: `${pct}%` }} />
          {tick != null && <i className="pace" style={{ left: `${tick}%` }} title="Where you should be today" />}
        </div>
      )}
      {open && (
        <ul className="entries">
          {entries.length === 0 && <li className="muted">Nothing logged {scope}.</li>}
          {c.kind === 'balance' && entries.length > 0 && <li className="muted">The balance logged last counts. Log it again near the end.</li>}
          {entries.map((e) => (
            <li key={e.id}>
              <span>{dayLabel(e.date)}</span>
              <span>{c.kind === 'count' ? '1 payment' : formatMoney(e.value, cur)}</span>
              <button className="icon-btn small" aria-label="Delete entry" onClick={() => removeEntries((x) => x.id === e.id)}><Icon name="trash" size={18} /></button>
            </li>
          ))}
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

/** A goal's card on Now; on its detail screen `expanded` opens every condition's entries and drops the title link. */
export function GoalCard({ d, g, m, st, now, expanded }: { d: Data; g: Goal; m: string; st: Status; now: Date; expanded?: boolean }) {
  const n = g.conditions.filter((c) => progress(d, g, c, m).met).length;
  const tag = [g.conditions.length > 1 ? `${n} of ${g.conditions.length} conditions met` : null, scheduleTag(d, g, m, now)].filter(Boolean).join(' · ');
  const share = st === 'met' || st === 'missed' || st === 'unlogged' || dayOf(now) < periodOf(g, m)[0] ? null : elapsed(g, m, now);
  const days = g.schedule === 'window' ? windowDaysLeft(g, now) : daysLeft(now);
  const [word, tone, icon] = CHIP[st];
  return (
    <article className={'goal' + (st === 'met' ? ' met' : st === 'at-risk' ? ' late' : '')}>
      <header>
        <div className="goal-title">
          {g.reward && <p className="reward">{formatMoney(g.reward.amount, g.reward.currency)}<small>{g.reward.cadence === 'perMonth' ? ' a month' : g.reward.cadence === 'perRun' ? ' for the run' : ''}</small></p>}
          <h2>{expanded ? g.title : <button className="goal-link" onClick={() => go(`/goal/${g.id}?m=${m}`)}>{g.title}</button>}</h2>
          {g.benefit && <p className="benefit">{g.benefit}</p>}
        </div>
        <span className={'chip ' + tone}><Icon name={icon} size={14} />{word}</span>
      </header>
      {g.conditions.map((c) => <ConditionRow key={c.id} d={d} g={g} c={c} m={m} share={share} days={days} expanded={expanded} />)}
      {tag && <p className="tag">{tag}</p>}
    </article>
  );
}

/**
 * A card that two or more goals count payments on gets one row: "3 more payments with ČSOB Visa · for A + B",
 * whose +1 logs once for all of them (one txId, one Undo).
 */
function SharedRows({ d, month }: { d: Data; month: string }) {
  const today = dayOf(new Date());
  const rows = d.accounts.map((a) => {
    const items = countsTowards(d, a.id, today).filter(({ g, c }) => c.kind === 'count' && !progress(d, g, c, month).met);
    return { a, items, left: Math.max(0, ...items.map(({ g, c }) => progress(d, g, c, month).target - progress(d, g, c, month).done)) };
  }).filter((r) => new Set(r.items.map((x) => x.g.id)).size > 1);
  if (!rows.length) return null;
  const plusOne = (r: (typeof rows)[number]) => {
    const { data, txId } = logPayment(load(), r.items, today, 1, null);
    save(data);
    toast(`Payment logged for ${r.items.length} goals`, 'Undo', () => update((x) => ({ ...x, entries: x.entries.filter((e) => e.txId !== txId) })));
  };
  return (
    <section className="panel shared">
      <h2 className="section-label">Shared card payments</h2>
      {rows.map((r) => (
        <div className="cond-main" key={r.a.id}>
          <span className="cond-text">
            <span className="cond-label"><span className="dot" style={{ background: accountColor(r.a.color) }} />{r.left} more {r.left === 1 ? 'payment' : 'payments'} with {r.a.name}</span>
            <span className="cond-progress">for {[...new Set(r.items.map((x) => x.g.title))].join(' + ')}</span>
          </span>
          <button className="quick" onClick={() => plusOne(r)} aria-label={`Log a payment with ${r.a.name} for all its goals`}>+1</button>
        </div>
      ))}
    </section>
  );
}

/** The next dates that matter across all goals, and the lot as a calendar file. */
function ComingUp({ d, now }: { d: Data; now: Date }) {
  const [all, setAll] = useState(false);
  const xs = deadlines(d, now);
  if (!xs.length) return null;
  const exportIcs = () => {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    shareFile(new File([icsOf(xs, stamp)], 'bonus-board-dates.ics', { type: 'text/calendar' }));
  };
  return (
    <section className="panel coming">
      <h2 className="section-label">Coming up</h2>
      <ul className="plain">
        {(all ? xs : xs.slice(0, 5)).map((x) => (
          <li key={x.uid}>
            <button className="coming-row" onClick={() => go(`/goal/${x.goalId}`)}>
              <span className="coming-date">{dayLabel(x.date)}</span>
              <span><strong>{x.title}</strong><span className="sub">{x.detail}</span></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="row two">
        {xs.length > 5 && <button className="secondary" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `All ${xs.length}`}</button>}
        <button className="secondary" onClick={exportIcs}><Icon name="calendar" />Add to calendar</button>
      </div>
    </section>
  );
}

/** No goals yet: start from an offer or a standing benefit, and add your banks in one go. */
function FirstRun({ d }: { d: Data }) {
  const [banks, setBanks] = useState<string[]>([]);
  const toggle = (b: string) => setBanks(banks.includes(b) ? banks.filter((x) => x !== b) : [...banks, b]);
  const addBanks = () => update((x) => {
    let id = nextId(x.accounts);
    return { ...x, accounts: [...x.accounts, ...banks.map((b, i) => ({ id: id++, name: `${b} account`, bank: b, color: COLORS[(x.accounts.length + i) % COLORS.length] }))] };
  });
  return (
    <section className="panel intro">
      <h2>See what your bank pays you for</h2>
      <p>Track the conditions behind bonuses, cashback and fee waivers, and see each month how much is at stake.</p>
      <button className="primary" onClick={() => go('/offers')}><Icon name="gift" />Start with an offer</button>
      <p className="muted">Or a benefit you already have:</p>
      <div className="pills">
        <button onClick={() => go('/goal/new?tpl=count')}>Card payments a month</button>
        <button onClick={() => go('/goal/new?tpl=deposit')}>Salary or income</button>
        <button onClick={() => go('/goal/new?tpl=balance')}>Balance to keep</button>
        <button onClick={() => go('/goal/new')}>From scratch</button>
      </div>
      {d.accounts.length === 0 && (
        <div className="field">
          <span className="field-label" id="banks-label">Which banks do you use? (optional)</span>
          <div className="pills" role="group" aria-labelledby="banks-label">
            {HOME_BANKS.map((b) => <button key={b} aria-pressed={banks.includes(b)} onClick={() => toggle(b)}>{b}</button>)}
          </div>
          {banks.length > 0 && <button className="secondary" onClick={addBanks}><Icon name="plus" />Add {banks.length === 1 ? 'it' : `these ${banks.length}`}</button>}
        </div>
      )}
      <p className="muted"><Icon name="alert" size={16} /> Everything stays on this phone. Export a backup from Settings now and then.</p>
    </section>
  );
}

const SNOOZE = 'goals.backupSnooze';

/** Data only lives here: after some logging, a nudge to export when there's no backup from the last 30 days. */
function BackupNudge({ d }: { d: Data }) {
  const [, redraw] = useState(0);
  const last = lastExport();
  const month = 30 * 86_400_000;
  if (d.entries.length < 10 || (last && Date.now() - last < month) || Number(localStorage.getItem(SNOOZE)) > Date.now()) return null;
  return (
    <div className="banner info" role="status">
      <Icon name="download" />
      <span>
        Your goals are only on this phone. Last backup: {last ? new Date(last).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : 'never'}.
        <span className="banner-actions">
          <button className="link" onClick={async () => { await exportBackup(); redraw((n) => n + 1); }}>Back up now</button>
          <button className="link" onClick={() => { localStorage.setItem(SNOOZE, String(Date.now() + 7 * 86_400_000)); redraw((n) => n + 1); }}>Later</button>
        </span>
      </span>
    </div>
  );
}

const SPLIT = 'goals.perCurrency'; // display preference, kept apart from the data

/** "2 059 Kč at stake · 99 Kč secured", a meter split by state, and the ≈ Kč / per-currency switch. */
function Hero({ d, month, now }: { d: Data; month: string; now: Date }) {
  const [split, setSplit] = useState(() => localStorage.getItem(SPLIT) === '1');
  const s = stakes(d, month, now);
  const total = sumMoney(s.secured, s.open);
  const kc = (x: Money) => toCzk(x).czk + Object.values(toCzk(x).rest).reduce((a, n) => a + n, 0); // meter widths only
  const all = kc(total) || 1;
  const parts: [string, Money | undefined][] = [
    ['secured', s.secured], ['track', s.byState['on-track']], ['attention', sumMoney(s.byState.behind ?? {}, s.byState['at-risk'] ?? {})], ['open', s.byState.open],
  ];
  const multi = new Set([...Object.keys(total), ...Object.keys(s.lost)]).size > 1;
  const toggle = () => { localStorage.setItem(SPLIT, split ? '0' : '1'); setSplit(!split); };
  if (!Object.keys(total).length && !Object.keys(s.lost).length) return null;
  const past = month < monthOf(now);
  return (
    <section className="hero" aria-label="Money this month">
      <p className="hero-big"><strong>{moneyText(past ? s.secured : total, split)}</strong> {past ? 'earned' : 'at stake'}</p>
      <p className="hero-sub">
        {!past && <span className="secured">{moneyText(s.secured, split)} secured</span>}
        {Object.keys(s.lost).length > 0 && <span>{moneyText(s.lost, split)} missed</span>}
      </p>
      {!past && (
        <div className="hero-meter" aria-hidden>
          {parts.map(([k, x]) => (x && kc(x) ? <span key={k} className={k} style={{ width: `${(kc(x) / all) * 100}%` }} /> : null))}
        </div>
      )}
      {multi && <button className="link hero-switch" onClick={toggle}>{split ? 'Show the total in Kč' : 'Show per currency'}</button>}
    </section>
  );
}

export default function Month({ month }: { month: string }) {
  const d = useData();
  const now = new Date();
  const current = monthOf(now);
  const goals = activeGoals(d, month);
  const late = behind(d, month, now);
  // Finished, stopped or not started yet: kept out of the way, one tap from their detail.
  const others = [...d.goals].filter((g) => !isActive(g, month)).sort((a, b) => a.order - b.order);
  const st = new Map(goals.map((g) => [g.id, status(d, g, month, now)]));
  // Most urgent first, all month (stable, so equal goals keep their order).
  const sorted = [...goals].sort((a, b) => URGENCY.indexOf(st.get(a.id)!) - URGENCY.indexOf(st.get(b.id)!));
  const met = goals.filter((g) => st.get(g.id) === 'met').length;
  const left = daysLeft(now);
  const nav = (n: number) => go(`/now?m=${addMonths(month, n)}`);

  return (
    <TabScreen
      tab="now"
      title={
        <span className="month-nav">
          <button className="icon-btn small" aria-label="Previous month" onClick={() => nav(-1)}><Icon name="back" /></button>
          <span>{monthLabel(month)}</span>
          <button className="icon-btn small" aria-label="Next month" onClick={() => nav(1)}><Icon name="next" /></button>
        </span>
      }
    >
      <Hero d={d} month={month} now={now} />
      <p className="summary">
        {goals.length ? `${met} of ${goals.length} goals met` : 'No goals this month'}
        {month === current && ` · ${left === 1 ? 'last day' : `${left} days left`}`}
        {month !== current && <> · <button className="link" onClick={() => go('/now')}>Back to this month</button></>}
      </p>

      {late.length > 0 && (
        <div className="banner warn" role="status">
          <Icon name="alert" />
          <span><strong>At risk:</strong> {late.length === 1 ? '1 goal ends' : `${late.length} goals end`} within {BEHIND_DAYS} days and {late.length === 1 ? 'isn’t' : 'aren’t'} met yet.</span>
        </div>
      )}

      {d.goals.length === 0 && <FirstRun d={d} />}
      {d.goals.length > 0 && <BackupNudge d={d} />}
      {d.accounts.length > 0 && goals.length === 0 && (
        <div className="empty">
          <p>No goals for {monthLabel(month)}.</p>
          <button className="secondary" onClick={() => go(`/goal/new?m=${month}`)}><Icon name="plus" />Add a goal</button>
        </div>
      )}

      {month === current && <SharedRows d={d} month={month} />}

      {sorted.map((g) => <GoalCard key={g.id} d={d} g={g} m={month} st={st.get(g.id)!} now={now} />)}

      {month === current && <ComingUp d={d} now={now} />}

      {others.length > 0 && (
        <details className="others">
          <summary>{others.length} {others.length === 1 ? 'goal' : 'goals'} not running in {monthLabel(month)}</summary>
          {others.map((g) => (
            <button className="row-card" key={g.id} onClick={() => go(`/goal/${g.id}`)}>
              <span className="text"><span className="name">{g.title}</span><span className="sub">{scheduleText(g, now)}</span></span>
              <Icon name="next" />
            </button>
          ))}
        </details>
      )}

      {goals.length > 0 && month === current && (
        <button className="fab log-fab" onClick={() => go('/log')}><Icon name="plus" size={24} />Log payment</button>
      )}

      {goals.length > 0 && (
        <button className="secondary add-more" onClick={() => go(`/goal/new?m=${month}`)}><Icon name="plus" />Add a goal</button>
      )}
    </TabScreen>
  );
}
