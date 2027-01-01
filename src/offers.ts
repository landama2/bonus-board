// The Offers screen's data: research/promos.json, bundled at build time (nothing is fetched at run time),
// and the pure helpers that shape it for display. Unit-tested in offers.test.ts.

import raw from '../research/promos.json';
import { type Audience, type Category, type Change, type Dataset, type Promo, AUDIENCES, CATEGORIES } from '../research/types.ts';
import { type Condition, type Data, type Goal, type OfferPrefs, addDays, addMonthsToDay, dayOf, daysBetween, formatKc } from './logic';

export { AUDIENCES };
export type { Audience, Category, Change, Promo };
export const DATA = raw as unknown as Dataset;
/** Date of the newest thing in the data: single offers get corrected between the weekly updates, which `updated` leaves out. */
export const DATA_DATE = DATA.changes.reduce((a, c) => (c.date > a ? c.date : a), DATA.updated);

/** Shown in this order; a category appears only when it has offers. */
export const CATEGORY_LABELS: Record<Category, string> = {
  'current-account': 'Bank accounts', 'savings': 'Savings', 'building-savings': 'Building savings', 'credit-card': 'Cards',
  'investment': 'Brokers', 'crypto': 'Crypto', 'fintech': 'Fintech', 'other': 'Other',
};
export const CATEGORY_NAMES = CATEGORIES;

/** Referral bonuses ("invite a friend"), shown in their own view on the Offers screen. */
export const isReferral = (p: Promo) => !!p.referral;

/**
 * Over: marked ended, or its last sign-up day has passed since the weekly update. An unclear offer stays unclear
 * after its date: the research marks it so when it may have been extended.
 */
export const isEnded = (p: Promo, today: string) => p.status === 'ended' || (p.status !== 'unclear' && !!p.validUntil && p.validUntil < today);

/** Offers worth showing as current: active, upcoming or not yet clear. */
export const isCurrent = (p: Promo, today: string) => !isEnded(p, today);

/** The headline number: a rate for savings (`4,41 %`), else the best-case value in CZK. */
export function headline(p: Promo): string {
  const rate = p.reward.match(/\d+(,\d+)?\s?%/);
  if (p.category === 'savings' && rate) return rate[0].replace(/\s?%/, ' %');
  if (p.rewardCzk != null) return formatKc(p.rewardCzk);
  return rate ? rate[0] : '–';
}

/** Days from today to the last sign-up day, today included; null when open-ended. */
export const daysLeft = (p: Promo, today: string) => (p.validUntil ? daysBetween(today, p.validUntil) + 1 : null);

/** How soon sign-up closes, for the colour of the "until" chip: within 7 days, within 30 (as in endingSoon), or neither. */
export function deadlineLevel(p: Promo, today: string): 'urgent' | 'soon' | null {
  const left = daysLeft(p, today);
  if (p.status !== 'active' || left == null || left <= 0 || left > 30) return null;
  return left <= 7 ? 'urgent' : 'soon';
}

/** The small "until" chip on a card. */
export function untilText(p: Promo, today: string): string {
  if (isEnded(p, today)) return p.validUntil ? `Ended ${dayShort(p.validUntil)}` : 'Ended';
  if (p.status === 'unclear') return 'Unclear';
  if (p.status === 'upcoming') return p.validFrom ? `From ${dayShort(p.validFrom)}` : 'Upcoming';
  const left = daysLeft(p, today);
  if (left == null) return 'No end date';
  if (left <= 7) return left === 1 ? 'Last day' : `${left} days left`;
  return `Until ${dayShort(p.validUntil!)}`;
}

/** Active offers whose sign-up closes within `days`, soonest first. */
export function endingSoon(ps: Promo[], today: string, days = 30): Promo[] {
  return ps.filter((p) => p.status === 'active' && p.validUntil && p.validUntil >= today && daysBetween(today, p.validUntil) < days)
    .sort((a, b) => a.validUntil!.localeCompare(b.validUntil!) || (b.rewardCzk ?? 0) - (a.rewardCzk ?? 0));
}

/** Biggest value first; savings (no CZK value) after the cash offers, by rate. */
export function byValue(a: Promo, b: Promo): number {
  const rate = (p: Promo) => Number(p.reward.match(/(\d+(?:,\d+)?)\s?%/)?.[1]?.replace(',', '.') ?? 0);
  return (b.rewardCzk ?? -1) - (a.rewardCzk ?? -1) || rate(b) - rate(a) || a.bank.localeCompare(b.bank, 'cs');
}

// ---------- filters ----------

export const REWARD_LABELS = { cash: 'Cash', rate: 'Interest', perk: 'Shares and discounts' } as const;
export type RewardKind = keyof typeof REWARD_LABELS;
// ponytail: read from the free-text reward; make it a field in promos.json if the wording ever fools it (offers.test.ts checks today's data).
export const rewardKind = (p: Promo): RewardKind => (/p\.\s?[ab]\./.test(p.reward) ? 'rate' : /share|fee/i.test(p.reward) ? 'perk' : 'cash');

export type Filters = {
  view: 'promos' | 'referrals'; types: Category[]; hide: Audience[]; reward: RewardKind | null;
  confirmed: boolean; goal: boolean; sort: 'value' | 'ending';
};

/** The filters live in the address (`#/offers?type=savings`), so Back from an offer keeps them. Unknown values are dropped. */
export function parseFilters(q: URLSearchParams): Filters {
  const list = <T extends string>(key: string, known: Record<T, string>) => {
    const vs = (q.get(key) ?? '').split(',');
    return (Object.keys(known) as T[]).filter((k) => vs.includes(k));
  };
  return {
    view: q.get('view') === 'referrals' ? 'referrals' : 'promos',
    types: list('type', CATEGORY_LABELS), hide: list('hide', AUDIENCES), reward: list('reward', REWARD_LABELS)[0] ?? null,
    confirmed: q.has('confirmed'), goal: q.has('goal'), sort: q.get('sort') === 'ending' ? 'ending' : 'value',
  };
}

/** The other way round: '' when nothing is set, else '?…'. */
export function filterQuery(f: Filters): string {
  const q = new URLSearchParams();
  if (f.view !== 'promos') q.set('view', f.view);
  if (f.types.length) q.set('type', f.types.join());
  if (f.hide.length) q.set('hide', f.hide.join());
  if (f.reward) q.set('reward', f.reward);
  if (f.confirmed) q.set('confirmed', '1');
  if (f.goal) q.set('goal', '1');
  if (f.sort !== 'value') q.set('sort', f.sort);
  const s = q.toString();
  return s && `?${s}`;
}

/** The types a view has offers of, in display order. */
export const typesIn = (ps: Promo[], view: Filters['view']) =>
  (Object.keys(CATEGORY_LABELS) as Category[]).filter((k) => ps.some((p) => p.category === k && isReferral(p) === (view === 'referrals')));

/** The offers to list, sorted: active ones first, then upcoming and unclear. A chosen type the view has none of is ignored. */
export function filterOffers(ps: Promo[], f: Filters): Promo[] {
  const types = typesIn(ps, f.view).filter((k) => f.types.includes(k));
  const rank = (p: Promo) => (p.status === 'active' ? 0 : 1);
  const end = (p: Promo) => p.validUntil ?? '9999';
  return ps.filter((p) => isReferral(p) === (f.view === 'referrals')
    && (!types.length || types.includes(p.category))
    && !(p.only && f.hide.includes(p.only))
    && (!f.reward || rewardKind(p) === f.reward)
    && (!f.confirmed || p.confidence === 'confirmed')
    && (!f.goal || hasGoal(p)))
    .sort((a, b) => rank(a) - rank(b) || (f.sort === 'ending' ? end(a).localeCompare(end(b)) : 0) || byValue(a, b));
}

/** Changes grouped by run date, newest first. */
export function changesByDate(cs: Change[]): { date: string; changes: Change[] }[] {
  const out: { date: string; changes: Change[] }[] = [];
  for (const c of cs) {
    const last = out[out.length - 1];
    if (last?.date === c.date) last.changes.push(c); else out.push({ date: c.date, changes: [c] });
  }
  return out;
}

export const dayShort = (s: string) => new Date(`${s}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const dayLong = (s: string) => new Date(`${s}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// ---------- bank badges ----------

const BANKS: Record<string, [string, string]> = {
  'ČSOB': ['ČSOB', '#1f4fd1'], 'Česká spořitelna': ['ČS', '#0e7490'], 'Komerční banka': ['KB', '#475467'],
  'Raiffeisenbank': ['RB', '#a16207'], 'Raiffeisen stavební spořitelna': ['RSTS', '#a16207'], 'MONETA Money Bank': ['MO', '#0f8a5f'],
  'Air Bank': ['AB', '#0f8a5f'], 'mBank': ['mB', '#b42318'], 'Fio banka': ['Fio', '#1f4fd1'], 'UniCredit Bank': ['UC', '#b42318'],
  'Partners Banka': ['PB', '#7c3aed'], 'Revolut': ['R', '#14161a'],
  // brokers, robo-advisors and fintechs
  'XTB': ['XTB', '#b42318'], 'Trading 212': ['212', '#0e7490'], 'eToro': ['eT', '#0f8a5f'], 'Patria': ['Pa', '#1f4fd1'],
  'Portu': ['Po', '#7c3aed'], 'Fondee': ['Fo', '#c2410c'], 'Saxo Bank': ['Sx', '#14161a'], 'Anycoin': ['Any', '#c2410c'],
  'Coinbase': ['CB', '#1f4fd1'], 'Wise': ['W', '#0f8a5f'],
};
const FALLBACK = ['#1f4fd1', '#0f8a5f', '#c2410c', '#7c3aed', '#0e7490', '#475467'];

/** Short letters and a colour for a bank's badge. */
export function bankBadge(bank: string): { initials: string; color: string } {
  const known = BANKS[bank];
  if (known) return { initials: known[0], color: known[1] };
  const words = bank.replace(/\(.*\)/, '').trim().split(/\s+/);
  const initials = (words.length > 1 ? words[0]![0]! + words[1]![0]! : bank.slice(0, 2)).toUpperCase();
  const hash = [...bank].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return { initials, color: FALLBACK[hash % FALLBACK.length]! };
}

export function sourceLabel(s: Promo['sources'][number]): string {
  let host = s.url;
  try { host = new URL(s.url).hostname.replace(/^www\./, ''); } catch { /* keep the URL */ }
  return `${host} · ${s.kind === 'bank' ? 'the bank' : s.kind === 'terms' ? 'terms' : 'comparison site'}`;
}

// ---------- offer → goal ----------

/** Can this offer be added as a goal? Only when the research mapped it onto the app's goals. */
export const hasGoal = (p: Promo) => !!p.goal?.conditions.length;

/** The CZK a goal earns: as noted in the dataset, or when the reward is one plain amount ('500 Kč', '10 × 400 Kč', '300 Kč a month'); others are left to the user. */
export function goalReward(p: Promo): number | undefined {
  if (p.goal?.reward != null) return p.goal.reward;
  const m = p.reward.match(/^(?:\d+\s×\s)?(\d[\d\s]*)\sKč(?: a month)?$/);
  return m ? Number(m[1]!.replace(/\s/g, '')) : undefined;
}

const goalTitle = (p: Promo) => `${p.bank}: ${p.product}`;

/** The offer a goal was made from. Goals from before the link was stored are recognised by the texts they were given. */
export const offerOf = (g: Goal, ps: Promo[] = DATA.promos): Promo | undefined =>
  ps.find((p) => (g.offer ? p.id === g.offer : hasGoal(p) && g.title === goalTitle(p) && g.benefit === p.reward));

/** The newest change to the goal's offer that the user hasn't seen. An offer that merely ended doesn't matter once signed up. */
export const unseenChange = (g: Goal, cs: Change[] = DATA.changes): Change | undefined =>
  cs.filter((c) => c.id === g.offer && c.kind === 'changed' && !!g.offerSeen && c.date > g.offerSeen)
    .reduce<Change | undefined>((a, c) => (!a || c.date > a.date ? c : a), undefined);

// ---------- hidden offers ----------

export const offerPrefs = (d: Data): OfferPrefs => d.offers ?? { clientOf: [], hidden: [] };

/** First day someone who left on `left` counts as a new client; null when they don't, or the terms don't say. See `newAfter` in research/types.ts. */
export function eligibleFrom(newAfter: Promo['newAfter'], left: string): string | null {
  if (newAfter == null) return null;
  if (typeof newAfter === 'string') return left < newAfter ? addDays(left, 1) : null;
  return addDays(addMonthsToDay(left, newAfter), 1);
}

/** Months a bank usually waits, from all its offers, ended ones too; the longest, to be safe. */
export function bankWait(bank: string, ps: Promo[] = DATA.promos): number | undefined {
  const months = ps.filter((p) => p.bank === bank).map((p) => p.newAfter).filter((n) => typeof n === 'number');
  return months.length ? Math.max(...months) : undefined;
}

/**
 * Why the user doesn't see an offer: hidden by hand, or only for new clients of a bank they are with or left too
 * recently (unless it is already a goal).
 */
export function hiddenBy(p: Promo, d: Data, today: string): 'hand' | 'client' | 'left' | null {
  const { clientOf, hidden, left } = offerPrefs(d);
  if (hidden.includes(p.id)) return 'hand';
  if (!p.newClients || d.goals.some((g) => offerOf(g) === p)) return null;
  if (clientOf.includes(p.bank)) return 'client';
  const day = left?.[p.bank];
  if (!day) return null;
  const from = eligibleFrom(p.newAfter, day);
  return !from || from > today ? 'left' : null;
}

/** Left the bank long enough ago to get this offer for new clients. */
export const newAgain = (p: Promo, d: Data, today: string) => {
  const day = offerPrefs(d).left?.[p.bank];
  const from = p.newClients && day ? eligibleFrom(p.newAfter, day) : null;
  return !!from && from <= today;
};

/** Notes the last day the user had an account at a bank they left; null forgets it. */
export function setLeft(d: Data, bank: string, day: string | null): Data {
  const { left, clientOf, ...prefs } = offerPrefs(d);
  const { [bank]: _, ...others } = left ?? {};
  const next = day ? { ...others, [bank]: day } : others;
  return { ...d, offers: { ...prefs, clientOf: clientOf.filter((b) => b !== bank), ...(Object.keys(next).length && { left: next }) } };
}

/** Adds or removes a bank the user is with (then no longer one they left), or an offer hidden by hand. */
export function togglePref(d: Data, key: 'clientOf' | 'hidden', value: string): Data {
  if (key === 'clientOf' && offerPrefs(d).left?.[value]) d = setLeft(d, value, null);
  const prefs = offerPrefs(d);
  const xs = prefs[key];
  return { ...d, offers: { ...prefs, [key]: xs.includes(value) ? xs.filter((x) => x !== value) : [...xs, value] } };
}

// ---------- new since the last visit ----------

/**
 * What was added or changed after `seen`, by offer id, newest change first; an offer both added and changed is new.
 * Someone who never opened the Offers tab gets the latest update. Leaves out what they can't see: ended and hidden offers.
 */
export function freshOffers(d: Data, seen: string | undefined, today: string, { promos, changes }: Pick<Dataset, 'promos' | 'changes'> = DATA): Map<string, 'new' | 'changed'> {
  const latest = changes.reduce((a, c) => (c.date > a ? c.date : a), '');
  const shown = new Set(promos.filter((p) => isCurrent(p, today) && !hiddenBy(p, d, today)).map((p) => p.id));
  const out = new Map<string, 'new' | 'changed'>();
  for (const c of changes) {
    if (c.kind === 'ended' || !shown.has(c.id) || !(seen ? c.date > seen : c.date === latest)) continue;
    if (c.kind === 'new' || !out.has(c.id)) out.set(c.id, c.kind);
  }
  return out;
}

/** Remembers that the user has seen today's offer data. */
export const markSeen = (d: Data): Data => ({ ...d, offers: { ...offerPrefs(d), seen: DATA_DATE } });

/** A draft goal for the editor; conditions still need their accounts picked. `ids` hands out condition ids. */
export function goalFromOffer(p: Promo, now: Date, ids: () => number): Goal | null {
  const t = p.goal;
  if (!t?.conditions.length) return null;
  const conditions: Condition[] = t.conditions.map((c) => ({
    id: ids(), kind: c.kind, target: c.kind === 'check' ? undefined : c.target,
    currency: c.kind === 'spend' || c.kind === 'deposit' || c.kind === 'balance' ? (c.currency ?? 'CZK') : undefined,
    label: c.kind === 'check' ? c.label : undefined,
  }));
  const base = { id: 0, title: goalTitle(p), offer: p.id, offerSeen: DATA_DATE, benefit: p.reward, reward: goalReward(p), conditions, order: 0, month: dayOf(now).slice(0, 7) };
  if (t.schedule === 'window') {
    const start = dayOf(now);
    return { ...base, schedule: 'window', start, end: addDays(start, t.days ?? 30) };
  }
  if (t.schedule === 'once') return { ...base, schedule: 'once' };
  return { ...base, schedule: 'monthly', months: t.months, required: t.perMonth ? undefined : t.required, perMonth: t.perMonth || undefined };
}
