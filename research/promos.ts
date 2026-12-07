// Checks research/promos.json and renders research/report.md from it.
// Run with `npm run research`. Exits 1 when the data has errors, so the weekly job notices and fixes them.
// Not part of the app: nothing here is bundled or deployed.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const CATEGORIES = {
  'current-account': 'Current accounts',
  'savings': 'Savings accounts and term deposits',
  'credit-card': 'Credit cards',
  'referral': 'Referral bonuses',
  'building-savings': 'Building savings (stavební spoření)',
  'investment': 'Investment platforms',
  'other': 'Other',
} as const;
export type Category = keyof typeof CATEGORIES;

export type Status = 'active' | 'upcoming' | 'ended' | 'unclear';

/** How the promotion would look as a goal in the app (see src/logic.ts). Optional: only when it maps cleanly. */
export type GoalTemplate = {
  schedule: 'monthly' | 'once' | 'window';
  months?: number;   // monthly: fixed run length
  required?: number; // monthly: months that must be met, when fewer than all
  perMonth?: boolean; // monthly: each month met pays out on its own (e.g. 500 Kč for every month with 10 card payments)
  days?: number;     // window: days from the start (e.g. from signing up)
  conditions: { kind: 'count' | 'spend' | 'deposit' | 'balance' | 'check'; target?: number; currency?: string; label?: string }[];
};

export type Source = { url: string; kind: 'bank' | 'terms' | 'aggregator'; checked: string };

export type Promo = {
  id: string;              // stable slug, e.g. 'rb-novy-ucet-6x500-2026'; never reused for a different offer
  bank: string;            // 'Raiffeisenbank'
  product: string;         // 'Chytrý účet'
  category: Category;
  title: string;           // one-line English summary
  reward: string;          // as the bank states it: '6 × 500 Kč', '5,5 % p.a. up to 250 000 Kč'
  rewardCzk?: number;      // best-case value in CZK, for sorting; leave out when it can't be estimated honestly
  audience?: string;       // who qualifies: 'new clients 18+, no RB account in the last 6 months'
  conditions: string[];    // what must be done, in plain English, with numbers and deadlines
  goal?: GoalTemplate;
  validFrom?: string;      // 'YYYY-MM-DD': first day you can sign up
  validUntil?: string;     // 'YYYY-MM-DD': last day you can sign up
  status: Status;
  confidence: 'confirmed' | 'aggregator-only'; // confirmed = read on the bank's own page or terms PDF
  sources: Source[];
  firstSeen: string;       // 'YYYY-MM-DD' run that first recorded it
  lastSeen: string;        // last run that found it still offered
  lastChanged: string;     // last run that changed its terms
  notes?: string;          // catches, fine print, doubts
};

/** One line of the change log, shown on the app's Offers page. Newest first. */
export type Change = {
  date: string;            // 'YYYY-MM-DD' of the run that saw it
  id: string;              // the promotion's id
  kind: 'new' | 'changed' | 'ended';
  text: string;            // what changed, one short English sentence: 'Bonus raised from 3 000 to 4 000 Kč.'
};

export type Dataset = { updated: string; promos: Promo[]; changes: Change[] };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (s: unknown): s is string => typeof s === 'string' && DAY.test(s) && !Number.isNaN(Date.parse(s));

/** Problems that must be fixed before the data is committed. */
export function check(d: Dataset, today: string): string[] {
  const errs: string[] = [];
  if (!isDay(d.updated)) errs.push('`updated` must be a YYYY-MM-DD date.');
  const ids = new Set<string>();
  for (const p of d.promos) {
    const at = `${p.id ?? '(no id)'}:`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id ?? '')) errs.push(`${at} id must be a lowercase slug.`);
    if (ids.has(p.id)) errs.push(`${at} duplicate id.`);
    ids.add(p.id);
    for (const k of ['bank', 'product', 'title', 'reward'] as const) if (!p[k]?.trim()) errs.push(`${at} ${k} is empty.`);
    if (!(p.category in CATEGORIES)) errs.push(`${at} unknown category "${p.category}".`);
    if (!['active', 'upcoming', 'ended', 'unclear'].includes(p.status)) errs.push(`${at} unknown status "${p.status}".`);
    if (!['confirmed', 'aggregator-only'].includes(p.confidence)) errs.push(`${at} unknown confidence "${p.confidence}".`);
    if (!p.conditions?.length) errs.push(`${at} list at least one condition.`);
    if (!p.sources?.length) errs.push(`${at} needs at least one source.`);
    for (const s of p.sources ?? []) {
      if (!/^https?:\/\//.test(s.url)) errs.push(`${at} source URL "${s.url}" isn't a link.`);
      if (!isDay(s.checked)) errs.push(`${at} source ${s.url} needs a checked date.`);
    }
    if (p.confidence === 'confirmed' && !p.sources?.some((s) => s.kind !== 'aggregator')) errs.push(`${at} "confirmed" needs a bank or terms source.`);
    for (const k of ['validFrom', 'validUntil', 'firstSeen', 'lastSeen', 'lastChanged'] as const) {
      if (p[k] != null && !isDay(p[k])) errs.push(`${at} ${k} must be YYYY-MM-DD.`);
    }
    for (const k of ['firstSeen', 'lastSeen', 'lastChanged'] as const) if (p[k] == null) errs.push(`${at} ${k} is missing.`);
    if (p.validFrom && p.validUntil && p.validUntil < p.validFrom) errs.push(`${at} validUntil is before validFrom.`);
    if (p.status === 'active' && p.validUntil && p.validUntil < today) errs.push(`${at} marked active, but validUntil ${p.validUntil} has passed: set it to ended.`);
    if (p.status === 'upcoming' && p.validFrom && p.validFrom <= today) errs.push(`${at} marked upcoming, but it started on ${p.validFrom}.`);
    if (p.rewardCzk != null && !(p.rewardCzk >= 0)) errs.push(`${at} rewardCzk must be a number ≥ 0.`);
    const g = p.goal;
    if (g) {
      if (!['monthly', 'once', 'window'].includes(g.schedule)) errs.push(`${at} goal.schedule is invalid.`);
      if (!g.conditions?.length) errs.push(`${at} goal needs conditions.`);
      if (g.required != null && (g.months == null || g.required > g.months)) errs.push(`${at} goal.required needs months, and not more than it.`);
    }
  }
  if (!Array.isArray(d.changes)) errs.push('`changes` must be a list.');
  for (const c of d.changes ?? []) {
    const at = `change ${c.date} ${c.id}:`;
    if (!isDay(c.date)) errs.push(`${at} date must be YYYY-MM-DD.`);
    if (!ids.has(c.id)) errs.push(`${at} no promotion has this id.`);
    if (!['new', 'changed', 'ended'].includes(c.kind)) errs.push(`${at} unknown kind "${c.kind}".`);
    if (!c.text?.trim()) errs.push(`${at} text is empty.`);
  }
  if ((d.changes ?? []).some((c, i, a) => i > 0 && c.date > a[i - 1]!.date)) errs.push('`changes` must be newest first.');
  return errs;
}

const czk = (n: number) => `${n.toLocaleString('cs-CZ').replace(/\s/g, ' ')} Kč`;
const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

/** The human-readable report: what to act on first, then everything by category. */
export function render(d: Dataset, today: string): string {
  const soon = (p: Promo) => p.status === 'active' && p.validUntil && Date.parse(p.validUntil) - Date.parse(today) <= 30 * 86_400_000;
  const byValue = (a: Promo, b: Promo) => (b.rewardCzk ?? -1) - (a.rewardCzk ?? -1) || a.bank.localeCompare(b.bank, 'cs');
  const active = d.promos.filter((p) => p.status === 'active').sort(byValue);
  const row = (p: Promo) => `| ${esc(p.bank)} | ${esc(p.product)} | ${esc(p.reward)} | ${p.rewardCzk != null ? czk(p.rewardCzk) : '–'} | ${p.validUntil ?? 'open'} | ${p.confidence === 'confirmed' ? '✓' : 'aggregator'} |`;
  const head = '| Bank | Product | Reward | Max value | Sign up by | Checked |\n|---|---|---|---|---|---|';
  const out: string[] = [
    '# Czech bank promotions',
    '',
    `Updated ${d.updated}. Generated from \`promos.json\` by \`npm run research\`: don't edit by hand.`,
    '',
    `${active.length} active, ${d.promos.filter((p) => p.status === 'upcoming').length} upcoming, ${d.promos.filter((p) => p.status === 'unclear').length} unclear, ${d.promos.filter((p) => p.status === 'ended').length} ended.`,
    '',
  ];
  const recent = (d.changes ?? []).filter((c) => c.date === d.updated);
  if (recent.length) {
    const name = (id: string) => { const p = d.promos.find((x) => x.id === id); return p ? `${p.bank}: ${p.product}` : id; };
    out.push(`## Changes on ${d.updated}`, '', ...recent.map((c) => `- **${c.kind}** · ${name(c.id)}: ${c.text}`), '');
  }
  const ending = active.filter(soon);
  if (ending.length) out.push('## Ending within 30 days', '', head, ...ending.map(row), '');
  out.push('## Active, by value', '', head, ...active.map(row), '');
  for (const [cat, label] of Object.entries(CATEGORIES)) {
    const ps = d.promos.filter((p) => p.category === cat && p.status !== 'ended').sort(byValue);
    if (!ps.length) continue;
    out.push(`## ${label}`, '');
    for (const p of ps) {
      out.push(`### ${p.bank}: ${p.product}${p.status !== 'active' ? ` (${p.status})` : ''}`, '', `**${p.title}.** Reward: ${p.reward}.`, '');
      if (p.audience) out.push(`Who: ${p.audience}.`, '');
      out.push(...p.conditions.map((c) => `- ${c}`), '');
      const when = [p.validFrom && `from ${p.validFrom}`, p.validUntil && `until ${p.validUntil}`].filter(Boolean).join(' ');
      if (when) out.push(`Sign up ${when}.`, '');
      if (p.notes) out.push(`Note: ${p.notes}`, '');
      out.push(`Sources: ${p.sources.map((s) => `[${s.kind}](${s.url}) (${s.checked})`).join(', ')}${p.confidence === 'aggregator-only' ? ' · not yet confirmed on the bank’s own site' : ''}`, '');
    }
  }
  const ended = d.promos.filter((p) => p.status === 'ended').sort((a, b) => (b.validUntil ?? '').localeCompare(a.validUntil ?? ''));
  if (ended.length) out.push('## Ended', '', ...ended.map((p) => `- ${p.bank}: ${p.product}, ${p.reward}${p.validUntil ? ` (until ${p.validUntil})` : ''}`), '');
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = new URL('.', import.meta.url);
  const today = new Date().toISOString().slice(0, 10);
  const data = JSON.parse(readFileSync(new URL('promos.json', dir), 'utf8')) as Dataset;
  const errs = check(data, today);
  if (errs.length) {
    console.error(`promos.json has ${errs.length} problem(s):\n- ${errs.join('\n- ')}`);
    process.exit(1);
  }
  writeFileSync(new URL('report.md', dir), render(data, today));
  console.log(`OK: ${data.promos.length} ${data.promos.length === 1 ? "promotion" : "promotions"}, report.md written.`);
}
