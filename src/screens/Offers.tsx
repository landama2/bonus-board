import { type RefObject, useEffect, useRef, useState } from 'react';
import Icon from '../Icon';
import { dayOf } from '../logic';
import {
  type Audience, type Filters, type Promo, type RewardKind, AUDIENCES, CATEGORY_LABELS, DATA, DATA_DATE, REWARD_LABELS, bankBadge, changesByDate, dayLong,
  dayShort, daysLeft, deadlineLevel, eligibleFrom, endingSoon, filterOffers, freshOffers, filterQuery, hasGoal, headline, hiddenBy, isCurrent, isEnded, isReferral, markSeen, newAgain, offerOf, offerPrefs, parseFilters, rewardKind, sourceLabel, togglePref, typesIn, unseenChange, untilText,
} from '../offers';
import { go, leave, swap } from '../route';
import { SubScreen, TabScreen } from '../Shell';
import { update, useData } from '../store';

const KIND_LABEL = { new: 'New', changed: 'Changed', ended: 'Ended' } as const;
const promoName = (id: string) => { const p = DATA.promos.find((x) => x.id === id); return p ? `${p.bank} · ${p.product}` : id; };

function Badge({ bank, size = 44 }: { bank: string; size?: number }) {
  const b = bankBadge(bank);
  return <span className={'bank-badge' + (b.initials.length > 2 ? ' long' : '')} aria-hidden="true" style={{ background: b.color, width: size, height: size }}>{b.initials}</span>;
}

/** Opening the tab marks everything as seen, but the labels stay until the app is next opened. */
let visit: { seen?: string } | null = null;
const useFresh = (today: string) => {
  const d = useData();
  return freshOffers(d, (visit ?? offerPrefs(d)).seen, today);
};

const REWARD_WORD: Record<RewardKind, string> = { cash: 'cash', rate: 'interest', perk: 'perk' };
const DEADLINE_CHIP = { urgent: 'urgent', soon: 'due' } as const;

/** The amount, coloured by what you get. Without an amount, only the kind. */
function Reward({ p }: { p: Promo }) {
  const kind = rewardKind(p);
  const amount = headline(p);
  return <span className={`offer-value ${kind}`}>{amount !== '–' && `${amount} `}<small>{REWARD_WORD[kind]}</small></span>;
}

/** Orange is only for deadlines; how sure we are stays plain text. */
function Labels({ p, today, fresh }: { p: Promo; today: string; fresh?: 'new' | 'changed' }) {
  const d = useData();
  const added = d.goals.some((g) => offerOf(g) === p);
  const level = deadlineLevel(p, today);
  return (
    <span className="offer-chips">
      {fresh && <span className={`chip fresh ${fresh}`}>{KIND_LABEL[fresh]}</span>}
      {added && <span className="chip added"><Icon name="target" size={14} />Your goal</span>}
      {newAgain(p, d, today) && <span className="chip added">New client again</span>}
      <span className={`chip ${level ? DEADLINE_CHIP[level] : 'neutral'}`}>{untilText(p, today)}</span>
      <span className="trust">{p.confidence === 'confirmed' ? <><Icon name="check" size={14} />Confirmed</> : 'From comparison sites'}</span>
      {p.only && <span className="chip only">Only {AUDIENCES[p.only].replace(/^[A-Z]/, (c) => c.toLowerCase())}</span>}
    </span>
  );
}

function OfferCard({ p, today, fresh }: { p: Promo; today: string; fresh?: 'new' | 'changed' }) {
  return (
    <button className="offer" onClick={() => go(`/offer/${p.id}`)}>
      <Badge bank={p.bank} />
      <span className="offer-text">
        <span className="offer-top"><span className="offer-bank">{p.bank}</span><Reward p={p} /></span>
        <span className="offer-title">{p.title}</span>
        <Labels p={p} today={today} fresh={fresh} />
      </span>
    </button>
  );
}

/** One line until opened: what is new to the user, else the latest run's changes, or all of them. */
function Changes({ fresh }: { fresh: Map<string, 'new' | 'changed'> }) {
  const [all, setAll] = useState(false);
  const groups = changesByDate(DATA.changes);
  const latest = groups[0];
  if (!latest) return null;
  // One line per offer: its newest entry of the kind it is labelled with.
  const news = [...fresh].map(([id, kind]) => DATA.changes.find((c) => c.id === id && c.kind === kind)!);
  const short = news.length ? news : latest.changes.slice(0, 5);
  return (
    <details className="panel changes">
      <summary><h2>What changed</h2>{news.length ? <span className="fresh">{news.length} new to you</span> : <span>{latest.changes.length} on {dayShort(latest.date)}</span>}<Icon name="down" size={18} /></summary>
      {(all ? groups : [{ ...latest, changes: short }]).map((g) => (
        <div key={g.date}>
          {all && <h3 className="change-date">{dayLong(g.date)}</h3>}
          {g.changes.map((c, i) => (
            <button key={`${c.id}-${i}`} className="change" onClick={() => go(`/offer/${c.id}`)}>
              <span className={`kind ${c.kind}`}>{KIND_LABEL[c.kind]}</span>
              <span className="change-text"><strong>{promoName(c.id)}</strong><span>{c.text}</span></span>
            </button>
          ))}
        </div>
      ))}
      {DATA.changes.length > short.length && (
        <button className="panel-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `All ${DATA.changes.length} changes`}</button>
      )}
    </details>
  );
}

/** Everything beyond the type pills. A native modal: it keeps the focus inside, and Esc or Android's Back closes it. */
function FilterSheet({ sheet, f, set, count, clear, today }: {
  sheet: RefObject<HTMLDialogElement | null>; f: Filters; set: (patch: Partial<Filters>) => void; count: number; clear: () => void; today: string;
}) {
  const groups = (Object.keys(AUDIENCES) as Audience[]).filter((k) => DATA.promos.some((p) => isCurrent(p, today) && p.only === k));
  const close = () => sheet.current?.close();
  const { clientOf } = offerPrefs(useData());
  const banks = [...new Set(DATA.promos.filter((p) => p.newClients && isCurrent(p, today)).map((p) => p.bank).concat(clientOf))].sort((a, b) => a.localeCompare(b, 'cs'));
  return (
    <dialog ref={sheet} className="sheet" aria-label="Filters" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="sheet-body">
        <div className="sheet-head"><h2>Filters</h2><button className="icon-btn small" aria-label="Close" onClick={close}><Icon name="close" /></button></div>
        <div className="field" role="group" aria-label="Sort by">
          <span className="field-label">Sort by</span>
          <div className="segmented">
            <button aria-pressed={f.sort === 'value'} onClick={() => set({ sort: 'value' })}>Biggest reward</button>
            <button aria-pressed={f.sort === 'ending'} onClick={() => set({ sort: 'ending' })}>Ending soonest</button>
          </div>
        </div>
        <div className="field" role="group" aria-label="Reward">
          <span className="field-label">Reward</span>
          <div className="pills">
            <button aria-pressed={!f.reward} onClick={() => set({ reward: null })}>Any</button>
            {(Object.keys(REWARD_LABELS) as RewardKind[]).map((k) => <button key={k} aria-pressed={f.reward === k} onClick={() => set({ reward: k })}>{REWARD_LABELS[k]}</button>)}
          </div>
        </div>
        <div className="field" role="group" aria-label="Hide offers only for">
          <span className="field-label">Hide offers only for</span>
          <div className="pills">
            {groups.map((k) => <button key={k} aria-pressed={f.hide.includes(k)} onClick={() => set({ hide: toggled(f.hide, k) })}>{AUDIENCES[k]}</button>)}
          </div>
        </div>
        <div className="field" role="group" aria-label="Banks I’m already with">
          <span className="field-label">Banks I’m already with</span>
          <div className="pills">
            {banks.map((b) => <button key={b} aria-pressed={clientOf.includes(b)} onClick={() => update((d) => togglePref(d, 'clientOf', b))}>{b}</button>)}
          </div>
          <p className="hint">Hides their offers for new clients. Remembered, also after Clear all.</p>
          <button className="link" onClick={() => go('/banks')}>I left a bank…</button>
        </div>
        <div>
          <label className="toggle"><input type="checkbox" checked={f.confirmed} onChange={(e) => set({ confirmed: e.target.checked })} />Confirmed by the bank</label>
          <label className="toggle"><input type="checkbox" checked={f.goal} onChange={(e) => set({ goal: e.target.checked })} />Can be added as a goal</label>
        </div>
        <div className="sheet-actions">
          <button className="secondary flat" onClick={clear}>Clear all</button>
          <button className="primary" onClick={close}>Show {count} {count === 1 ? 'offer' : 'offers'}</button>
        </div>
      </div>
    </dialog>
  );
}

const toggled = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

export default function Offers({ params }: { params: URLSearchParams }) {
  const today = dayOf(new Date());
  const f = parseFilters(params);
  const sheet = useRef<HTMLDialogElement>(null);
  const listTop = useRef<HTMLDivElement>(null);
  const set = (patch: Partial<Filters>) => {
    swap(`/offers${filterQuery({ ...f, ...patch })}`);
    // Scrolled into the list: show the new one from its start.
    if (listTop.current && listTop.current.getBoundingClientRect().top < 0) listTop.current.scrollIntoView();
  };
  const clear = () => set({ types: [], hide: [], reward: null, confirmed: false, goal: false, sort: 'value' });
  const d = useData();
  const fresh = useFresh(today);
  const { seen } = offerPrefs(d);
  useEffect(() => {
    visit ??= { seen };
    if (seen !== DATA_DATE) update(markSeen);
  }, [seen]);
  const listed = DATA.promos.filter((p) => isCurrent(p, today));
  const current = listed.filter((p) => !hiddenBy(p, d, today));
  const hidden = filterOffers(listed.filter((p) => hiddenBy(p, d, today)), f);
  const soon = endingSoon(current, today);
  const shown = filterOffers(current, f);
  const ended = filterOffers(DATA.promos.filter((p) => isEnded(p, today)), f);
  const countIn = (view: Filters['view']) => filterOffers(current, { ...f, view }).length;
  const types = typesIn(current, f.view);
  const noType = !types.some((k) => f.types.includes(k));
  const inSheet = Number(f.hide.length > 0) + Number(!!f.reward) + Number(f.confirmed) + Number(f.goal);

  return (
    <TabScreen tab="offers" title="Offers">
      <p className="summary">Czech bank, broker and fintech promotions · updated {dayLong(DATA.updated)}</p>
      <button className="row-card slim" onClick={() => go('/savings')}>
        <span className="swatch calc"><Icon name="calculator" size={18} /></span>
        <span className="text"><span className="name">Savings calculator</span></span>
        <Icon name="next" />
      </button>
      <Changes fresh={fresh} />

      {soon.length > 0 && (
        <>
          <h2 className="section-label">Sign up before it ends</h2>
          <div className="ending">
            {soon.map((p) => {
              const left = daysLeft(p, today)!;
              return (
                <button key={p.id} className="ending-card" onClick={() => go(`/offer/${p.id}`)}>
                  <span className="ending-left">{left === 1 ? 'Last day' : `${left} days left`}</span>
                  <span className="ending-bank">{p.bank} · {p.product}</span>
                  <span className="ending-value">{headline(p)}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      <div ref={listTop} className="list-top" />
      <div className="filter-bar">
        {/* Referral bonuses get their own view: they need someone's invite, unlike the banks' own promotions. */}
        <div className="segmented" role="group" aria-label="Kind of offer">
          <button aria-pressed={f.view === 'promos'} onClick={() => set({ view: 'promos' })}>Promotions {countIn('promos')}</button>
          <button aria-pressed={f.view === 'referrals'} onClick={() => set({ view: 'referrals' })}>Referrals {countIn('referrals')}</button>
        </div>
        <div className="filter-row">
          <div className="pills scroll" role="group" aria-label="Type">
            <button aria-pressed={noType} onClick={() => set({ types: [] })}>All</button>
            {types.map((k) => (
              <button key={k} aria-pressed={f.types.includes(k)} onClick={() => set({ types: toggled(f.types, k) })}>
                {CATEGORY_LABELS[k]} {filterOffers(current, { ...f, types: [k] }).length}
              </button>
            ))}
          </div>
          <button className={'filter-btn' + (inSheet ? ' on' : '')} aria-haspopup="dialog" aria-label={inSheet ? `Filters, ${inSheet} on` : 'Filters'} onClick={() => sheet.current?.showModal()}>
            <Icon name="filter" size={20} />{inSheet > 0 && inSheet}
          </button>
        </div>
      </div>
      <FilterSheet sheet={sheet} f={f} set={set} count={shown.length} clear={clear} today={today} />

      {f.view === 'referrals' && <p className="summary">Bonuses for joining through an existing customer’s invite link or code. Most run all year; ask a friend who already uses the service.</p>}
      {shown.map((p) => <OfferCard key={p.id} p={p} today={today} fresh={fresh.get(p.id)} />)}
      {shown.length === 0 && <div className="empty"><p>No offers match these filters.</p><button className="link" onClick={clear}>Clear filters</button></div>}
      {hidden.length > 0 && (
        <details className="ended">
          <summary>Hidden ({hidden.length})</summary>
          {hidden.map((p) => <OfferCard key={p.id} p={p} today={today} />)}
        </details>
      )}
      {ended.length > 0 && (
        <details className="ended">
          <summary>Ended ({ended.length})</summary>
          {ended.map((p) => <OfferCard key={p.id} p={p} today={today} />)}
        </details>
      )}
      <p className="legend">Collected weekly from the banks’ sites and comparison sites. Always check the bank’s terms before signing up.</p>
    </TabScreen>
  );
}

export function OfferDetail({ id }: { id: string }) {
  const p = DATA.promos.find((x) => x.id === id);
  const today = dayOf(new Date());
  const data = useData();
  const goals = data.goals.filter((g) => p && offerOf(g) === p);
  // Reading the offer is what marks its changes as seen; they stay listed under History.
  const unseen = goals.some((g) => unseenChange(g));
  useEffect(() => {
    if (unseen) update((d) => ({ ...d, goals: d.goals.map((g) => (g.offer === id ? { ...g, offerSeen: DATA_DATE } : g)) }));
  }, [unseen, id]);
  if (!p) return <SubScreen title="Offer" back="/offers"><p className="empty">This offer is no longer listed.</p></SubScreen>;
  const history = DATA.changes.filter((c) => c.id === p.id);
  const t = p.goal;
  const why = hiddenBy(p, data, today);
  const left = p.newClients && offerPrefs(data).left?.[p.bank];
  const from = left ? eligibleFrom(p.newAfter, left) : null;
  return (
    <SubScreen title="Offer" back="/offers">
      <section className="panel">
        <div className="offer-head">
          <Badge bank={p.bank} size={48} />
          <div><span className="offer-bank">{p.bank} · {CATEGORY_LABELS[p.category]}{isReferral(p) && ' · Referral'}</span><h2 className="offer-name">{p.product}</h2></div>
        </div>
        <p className="lead">{p.title}.</p>
        <div className="facts">
          <div className="fact"><span>Reward</span><strong>{headline(p)}</strong><small>{p.reward}</small></div>
          <div className={'fact' + (deadlineLevel(p, today) ? ' soon' : '')}>
            <span>{isEnded(p, today) ? 'Ended' : 'Sign up by'}</span>
            <strong>{p.validUntil ? dayShort(p.validUntil) : p.status === 'unclear' ? 'Unclear' : 'No end'}</strong>
            {p.validFrom && <small>from {dayShort(p.validFrom)}</small>}
          </div>
        </div>
        <Labels p={p} today={today} />
      </section>

      {goals.length > 0 && (
        <section className="panel">
          <h2>Your {goals.length === 1 ? 'goal' : 'goals'}</h2>
          {goals.map((g) => <button key={g.id} className="secondary" onClick={() => go(`/goal/${g.id}`)}><Icon name="target" />{g.title}</button>)}
        </section>
      )}

      {p.audience && <section className="panel"><h2>Who can get it</h2><p className="body">{p.audience[0]!.toUpperCase() + p.audience.slice(1)}.</p></section>}

      <section className="panel">
        <h2>What to do</h2>
        <ol className="steps">{p.conditions.map((c, i) => <li key={i}>{c}</li>)}</ol>
      </section>

      {t && hasGoal(p) && !isEnded(p, today) && (
        <section className="panel as-goal">
          <h2>As a goal</h2>
          <p>{t.schedule === 'window' ? `Within ${t.days ?? 30} days of signing up:`
            : t.months ? `Every month for ${t.months} months${t.perMonth ? ', each month met pays on its own' : t.required ? `, ${t.required} must be met` : ''}:`
              : `Every month${t.perMonth ? ', each month met pays on its own' : ''}:`}</p>
          {t.conditions.map((c, i) => (
            <span key={i} className="goal-line">{
              c.kind === 'count' ? `${c.target} card payments`
                : c.kind === 'spend' ? `Spend ${c.target?.toLocaleString('cs-CZ')} ${c.currency ?? 'CZK'}`
                  : c.kind === 'deposit' ? `Receive ${c.target?.toLocaleString('cs-CZ')} ${c.currency ?? 'CZK'}`
                    : c.kind === 'balance' ? `Balance at least ${c.target?.toLocaleString('cs-CZ')} ${c.currency ?? 'CZK'}`
                      : c.label}</span>
          ))}
          <button className={goals.length ? 'secondary' : 'primary'} onClick={() => go(`/goal/new?offer=${encodeURIComponent(p.id)}`)}>{goals.length ? 'Add again' : 'Add as a goal'}</button>
        </section>
      )}

      {p.notes && <section className="panel"><h2>Note</h2><p className="body">{p.notes}</p></section>}

      <section className="panel">
        {history.length > 0 && (
          <>
            <h2>History</h2>
            <ul className="plain">{history.map((c, i) => <li key={i}><span className="muted">{dayLong(c.date)}</span><span>{c.text}</span></li>)}</ul>
          </>
        )}
        <h2>Sources</h2>
        <ul className="plain">
          {p.sources.map((s) => (
            <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{sourceLabel(s)}</a><span className="muted">{dayShort(s.checked)}</span></li>
          ))}
        </ul>
      </section>
      {!isEnded(p, today) && (
        <section className="panel">
          {why && <p>{why === 'hand' ? 'You hid this offer.' : why === 'client' ? `Hidden, because it is only for new clients and you are with ${p.bank}.`
            : `Hidden, because it is only for new clients and you left ${p.bank} on ${dayLong(left as string)}. ${from ? `You count as new from ${dayLong(from)}${p.validUntil && from > p.validUntil ? ', after its sign-up ends' : ''}.` : 'It isn’t open to former clients, or its terms don’t say when it is.'}`}</p>}
          {left && !why && from && <p>You left {p.bank} on {dayLong(left)}, long enough ago to count as a new client.</p>}
          {(why === 'hand' || !why) && <button className="secondary" onClick={() => update((d) => togglePref(d, 'hidden', p.id))}>{why ? 'Show this offer again' : 'Hide this offer'}</button>}
          {why !== 'hand' && p.newClients && (offerPrefs(data).clientOf.includes(p.bank)
            ? <button className="secondary" onClick={() => update((d) => togglePref(d, 'clientOf', p.bank))}>I’m not with {p.bank}</button>
            : <button className="secondary" onClick={() => update((d) => togglePref(d, 'clientOf', p.bank))}>I’m already with {p.bank}</button>)}
          {p.newClients && <button className="secondary" onClick={() => go('/banks')}>{left ? 'Change when I left' : `I left ${p.bank}`}</button>}
        </section>
      )}
      <button className="secondary" onClick={() => leave('/offers')}><Icon name="back" />All offers</button>
    </SubScreen>
  );
}
