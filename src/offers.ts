// The Offers screen's data: research/promos.json, bundled at build time (nothing is fetched at run time),
// and the pure helpers that shape it for display. Unit-tested in offers.test.ts.

import raw from '../research/promos.json';
import { type Category, type Change, type Dataset, type Promo, CATEGORIES } from '../research/types.ts';
import { type Condition, type Goal, addDays, cadenceOf, dayOf, daysBetween, formatKc } from './logic';

export type { Change, Promo };
export const DATA = raw as unknown as Dataset;

/** Shown in this order; a category appears only when it has offers. */
export const CATEGORY_LABELS: Record<Category, string> = {
  'current-account': 'Accounts', 'savings': 'Savings', 'credit-card': 'Cards', 'referral': 'Referrals',
  'building-savings': 'Building savings', 'investment': 'Investing', 'other': 'Other',
};
export const CATEGORY_NAMES = CATEGORIES;

/** Referral bonuses ("invite a friend"), shown in their own view on the Offers screen. */
export const isReferral = (p: Promo) => p.category === 'referral';

/** Offers worth showing as current: active, upcoming or not yet clear. */
export const isCurrent = (p: Promo) => p.status !== 'ended';

/** The headline number: a rate for savings (`4,41 %`), else the best-case value in CZK. */
export function headline(p: Promo): string {
  const rate = p.reward.match(/\d+(,\d+)?\s?%/);
  if (p.category === 'savings' && rate) return rate[0].replace(/\s?%/, ' %');
  if (p.rewardCzk != null) return formatKc(p.rewardCzk);
  return rate ? rate[0] : '–';
}

/** Days from today to the last sign-up day, today included; null when open-ended. */
export const daysLeft = (p: Promo, today: string) => (p.validUntil ? daysBetween(today, p.validUntil) + 1 : null);

/** The small "until" chip on a card. */
export function untilText(p: Promo, today: string): string {
  if (p.status === 'ended') return p.validUntil ? `Ended ${dayShort(p.validUntil)}` : 'Ended';
  if (p.status === 'unclear') return 'Unclear';
  if (p.status === 'upcoming') return p.validFrom ? `From ${dayShort(p.validFrom)}` : 'Upcoming';
  const left = daysLeft(p, today);
  if (left == null) return 'No end date';
  if (left <= 0) return 'Ended';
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

// ---------- effort and fit ----------

/** "5 payments a month · 6 months", "Spend 500 € within 30 days": what the offer asks, from its goal template. */
export function effortText(p: Promo): string | null {
  const t = p.goal;
  if (!t?.conditions.length) return null;
  const n = (x?: number) => x?.toLocaleString('cs-CZ') ?? '';
  const parts = t.conditions.map((c) => c.kind === 'count' ? `${c.target} payments`
    : c.kind === 'spend' ? `spend ${n(c.target)} ${c.currency ?? 'CZK'}`
      : c.kind === 'deposit' ? `${n(c.target)} ${c.currency ?? 'CZK'} incoming`
        : c.kind === 'balance' ? `keep ${n(c.target)} ${c.currency ?? 'CZK'}`
          : c.label ?? 'one step');
  const what = parts.join(' + ');
  const cap = what[0]!.toUpperCase() + what.slice(1);
  if (t.schedule === 'window') return `${cap} within ${t.days ?? 30} days`;
  if (t.schedule === 'once') return `${cap}, once`;
  return `${cap} a month${t.months ? ` · ${t.months} months` : ''}`;
}

/** Kč per card payment over the whole offer, when it pays cash for payments: "≈ 40 Kč per payment". */
export function perPayment(p: Promo): number | null {
  const count = p.goal?.conditions.find((c) => c.kind === 'count')?.target;
  const t = p.goal!;
  // An open-ended monthly offer has no fixed number of payments to spread its value over.
  if (!count || !p.rewardCzk || (t.schedule === 'monthly' && !t.months)) return null;
  const runs = t.schedule === 'monthly' ? t.months! : 1;
  return Math.round(p.rewardCzk / (count * runs));
}

/** Only for people who aren't (recent) clients of the bank, going by the offer's audience text. */
export const newClientsOnly = (p: Promo) => /new clients?|never had|first .* account|no .* account in the last/i.test(p.audience ?? '') && !/existing/i.test(p.audience ?? '');

/** The user has a card or account at the offer's bank. */
export const atMyBank = (p: Promo, banks: string[]) => banks.some((b) => b.toLowerCase() === p.bank.toLowerCase());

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
/** Czech banks offered in the first-run picker. */
export const HOME_BANKS = ['ČSOB', 'Česká spořitelna', 'Komerční banka', 'Raiffeisenbank', 'MONETA Money Bank', 'Air Bank', 'mBank', 'Fio banka', 'UniCredit Bank', 'Partners Banka', 'Revolut'];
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

/** A draft goal for the editor; conditions still need their accounts picked. `ids` hands out condition ids. */
export function goalFromOffer(p: Promo, now: Date, ids: () => number): Goal | null {
  const t = p.goal;
  if (!t?.conditions.length) return null;
  const conditions: Condition[] = t.conditions.map((c) => ({
    id: ids(), kind: c.kind, target: c.kind === 'check' ? undefined : c.target,
    currency: c.kind === 'spend' || c.kind === 'deposit' || c.kind === 'balance' ? (c.currency ?? 'CZK') : undefined,
    label: c.kind === 'check' ? c.label : undefined,
  }));
  const base = { id: 0, title: `${p.bank}: ${p.product}`, benefit: p.reward, conditions, order: 0, month: dayOf(now).slice(0, 7) };
  let g: Goal;
  if (t.schedule === 'window') {
    const start = dayOf(now);
    g = { ...base, schedule: 'window', start, end: addDays(start, t.days ?? 30) };
  } else if (t.schedule === 'once') g = { ...base, schedule: 'once' };
  else g = { ...base, schedule: 'monthly', months: t.months, required: t.perMonth ? undefined : t.required, perMonth: t.perMonth || undefined };
  // rewardCzk is the best case over the whole offer; a per-month reward is that spread over the run.
  const cadence = cadenceOf(g);
  const amount = p.rewardCzk && (cadence === 'perMonth' && t.months ? Math.round(p.rewardCzk / t.months) : p.rewardCzk);
  // No rewardCzk (interest rates, shares): no amount. The reward text often names a cap, not a payout.
  return { ...g, reward: amount ? { amount, currency: 'CZK', cadence } : undefined, signUpBy: p.validUntil };
}
