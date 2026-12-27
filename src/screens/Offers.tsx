import { useState } from 'react';
import Icon from '../Icon';
import { dayOf } from '../logic';
import {
  type Promo, CATEGORY_LABELS, DATA, bankBadge, byValue, changesByDate, dayLong, dayShort, daysLeft, endingSoon, hasGoal, headline,
  isCurrent, isReferral, sourceLabel, untilText,
} from '../offers';
import { go } from '../route';
import { SubScreen, TabScreen } from '../Shell';

const KIND_LABEL = { new: 'New', changed: 'Changed', ended: 'Ended' } as const;
const promoName = (id: string) => { const p = DATA.promos.find((x) => x.id === id); return p ? `${p.bank} · ${p.product}` : id; };

function Badge({ bank, size = 44 }: { bank: string; size?: number }) {
  const b = bankBadge(bank);
  return <span className={'bank-badge' + (b.initials.length > 2 ? ' long' : '')} aria-hidden="true" style={{ background: b.color, width: size, height: size }}>{b.initials}</span>;
}

function Trust({ p }: { p: Promo }) {
  return p.confidence === 'confirmed'
    ? <span className="chip ok">Confirmed by the bank</span>
    : <span className="chip tip">From comparison sites</span>;
}

function OfferCard({ p, today }: { p: Promo; today: string }) {
  return (
    <button className="offer" onClick={() => go(`/offer/${p.id}`)}>
      <Badge bank={p.bank} />
      <span className="offer-text">
        <span className="offer-top"><span className="offer-bank">{p.bank}</span><span className="offer-value">{headline(p)}</span></span>
        <span className="offer-title">{p.title}</span>
        <span className="offer-chips"><span className="chip neutral">{untilText(p, today)}</span><Trust p={p} /></span>
      </span>
    </button>
  );
}

export default function Offers() {
  const today = dayOf(new Date());
  const [view, setView] = useState<'promos' | 'referrals'>('promos');
  const [cat, setCat] = useState<string>('all');
  const [allChanges, setAllChanges] = useState(false);
  const current = DATA.promos.filter(isCurrent);
  const ended = DATA.promos.filter((p) => !isCurrent(p));
  const soon = endingSoon(current, today);
  const thisMonth = current.filter((p) => p.status === 'active' && p.validUntil && p.validUntil >= today && p.validUntil.slice(0, 7) === today.slice(0, 7));
  // Referral bonuses get their own view: they run all year and need someone's invite, unlike the banks' own promotions.
  const inView = (p: Promo) => isReferral(p) === (view === 'referrals');
  const promoCount = current.filter((p) => !isReferral(p)).length;
  const referralCount = current.length - promoCount;
  const cats = (Object.keys(CATEGORY_LABELS) as (keyof typeof CATEGORY_LABELS)[])
    .filter((k) => k !== 'referral' && current.some((p) => p.category === k));
  // Active offers first, then upcoming and unclear ones; biggest value first within each.
  const rank = (p: Promo) => (p.status === 'active' ? 0 : 1);
  const sorted = (ps: Promo[]) => ps.sort((a, b) => rank(a) - rank(b) || byValue(a, b));
  const endedHere = ended.filter(inView);
  const shown = view === 'referrals'
    ? sorted(current.filter(inView))
    : sorted(cat === 'ended' ? endedHere : current.filter((p) => inView(p) && (cat === 'all' || p.category === cat)));
  const groups = changesByDate(DATA.changes);
  const latest = groups[0];

  return (
    <TabScreen tab="offers" title="Offers">
      <p className="summary">Czech bank, broker and fintech promotions · updated {dayLong(DATA.updated)}</p>
      <div className="stats">
        <div className="stat"><strong>{current.filter((p) => p.status === 'active').length}</strong><span>active</span></div>
        <div className="stat"><strong className="soon-ink">{thisMonth.length}</strong><span>end this month</span></div>
        <div className="stat"><strong className="ok-ink">{current.filter((p) => p.confidence === 'confirmed').length}</strong><span>confirmed</span></div>
      </div>

      <button className="row-card" onClick={() => go('/savings')}>
        <span className="swatch calc"><Icon name="calculator" /></span>
        <span className="text"><span className="name">Savings calculator</span><span className="sub">Compare how much different banks would earn you</span></span>
        <Icon name="next" />
      </button>

      {latest && (
        <section className="panel changes">
          <div className="panel-head"><h2>What changed</h2>{!allChanges && <span>{dayLong(latest.date)}</span>}</div>
          {(allChanges ? groups : [{ ...latest, changes: latest.changes.slice(0, 5) }]).map((g) => (
            <div key={g.date}>
              {allChanges && <h3 className="change-date">{dayLong(g.date)}</h3>}
              {g.changes.map((c, i) => (
                <button key={`${c.id}-${i}`} className="change" onClick={() => go(`/offer/${c.id}`)}>
                  <span className={`kind ${c.kind}`}>{KIND_LABEL[c.kind]}</span>
                  <span className="change-text"><strong>{promoName(c.id)}</strong><span>{c.text}</span></span>
                </button>
              ))}
            </div>
          ))}
          {DATA.changes.length > 5 && (
            <button className="panel-more" onClick={() => setAllChanges(!allChanges)}>{allChanges ? 'Show fewer' : `All ${DATA.changes.length} changes`}</button>
          )}
        </section>
      )}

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

      {referralCount > 0 && (
        <div className="segmented" role="group" aria-label="Kind of offer">
          <button aria-pressed={view === 'promos'} onClick={() => setView('promos')}>Promotions {promoCount}</button>
          <button aria-pressed={view === 'referrals'} onClick={() => setView('referrals')}>Referrals {referralCount}</button>
        </div>
      )}
      {view === 'promos' ? (
        <div className="pills scroll" role="group" aria-label="Category">
          <button aria-pressed={cat === 'all'} onClick={() => setCat('all')}>All {promoCount}</button>
          {cats.map((k) => <button key={k} aria-pressed={cat === k} onClick={() => setCat(k)}>{CATEGORY_LABELS[k]}</button>)}
          {endedHere.length > 0 && <button aria-pressed={cat === 'ended'} onClick={() => setCat('ended')}>Ended</button>}
        </div>
      ) : (
        <p className="summary">Bonuses for joining through an existing customer’s invite link or code. Most run all year; ask a friend who already uses the service.</p>
      )}
      {shown.map((p) => <OfferCard key={p.id} p={p} today={today} />)}
      {view === 'referrals' && endedHere.length > 0 && (
        <>
          <h2 className="section-label">Ended</h2>
          {sorted(endedHere).map((p) => <OfferCard key={p.id} p={p} today={today} />)}
        </>
      )}
      <p className="legend">Collected weekly from the banks’ sites and comparison sites. Always check the bank’s terms before signing up.</p>
    </TabScreen>
  );
}

export function OfferDetail({ id }: { id: string }) {
  const p = DATA.promos.find((x) => x.id === id);
  const today = dayOf(new Date());
  if (!p) return <SubScreen title="Offer" back="/offers"><p className="empty">This offer is no longer listed.</p></SubScreen>;
  const history = DATA.changes.filter((c) => c.id === p.id);
  const t = p.goal;
  return (
    <SubScreen title="Offer" back="/offers">
      <section className="panel">
        <div className="offer-head">
          <Badge bank={p.bank} size={48} />
          <div><span className="offer-bank">{p.bank} · {CATEGORY_LABELS[p.category]}</span><h2 className="offer-name">{p.product}</h2></div>
        </div>
        <p className="lead">{p.title}.</p>
        <div className="facts">
          <div className="fact"><span>Reward</span><strong>{headline(p)}</strong><small>{p.reward}</small></div>
          <div className={'fact' + (p.status === 'active' && p.validUntil ? ' soon' : '')}>
            <span>{p.status === 'ended' ? 'Ended' : 'Sign up by'}</span>
            <strong>{p.validUntil ? dayShort(p.validUntil) : p.status === 'unclear' ? 'Unclear' : 'No end'}</strong>
            {p.validFrom && <small>from {dayShort(p.validFrom)}</small>}
          </div>
        </div>
        <div className="offer-chips"><Trust p={p} /><span className="chip neutral">{untilText(p, today)}</span></div>
      </section>

      {p.audience && <section className="panel"><h2>Who can get it</h2><p className="body">{p.audience[0]!.toUpperCase() + p.audience.slice(1)}.</p></section>}

      <section className="panel">
        <h2>What to do</h2>
        <ol className="steps">{p.conditions.map((c, i) => <li key={i}>{c}</li>)}</ol>
      </section>

      {t && hasGoal(p) && p.status !== 'ended' && (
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
          <button className="primary" onClick={() => go(`/goal/new?offer=${encodeURIComponent(p.id)}`)}>Add as a goal</button>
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
      <button className="secondary" onClick={() => go('/offers')}><Icon name="back" />All offers</button>
    </SubScreen>
  );
}
