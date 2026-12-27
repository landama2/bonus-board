// Checks research/savings.json (the savings calculator's rates). Runs as part of `npm run research`.

import type { SavingsData } from './savingsTypes.ts';

const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Problems that must be fixed before the data is committed. `offerIds`: the ids in promos.json. */
export function checkSavings(d: SavingsData, offerIds: Set<string>): string[] {
  const errs: string[] = [];
  if (!isDay(d.updated)) errs.push('`updated` must be a YYYY-MM-DD date.');
  const ids = new Set<string>();
  for (const a of d.accounts) {
    const at = `${a.id ?? '(no id)'}:`;
    if (!SLUG.test(a.id ?? '') || a.id === 'custom') errs.push(`${at} id must be a lowercase slug other than "custom".`);
    if (ids.has(a.id)) errs.push(`${at} duplicate id.`);
    ids.add(a.id);
    if (!a.bank?.trim() || !a.product?.trim()) errs.push(`${at} bank and product are required.`);
    if (a.offerId && !offerIds.has(a.offerId)) errs.push(`${at} no promotion has the id "${a.offerId}".`);
    if (!['confirmed', 'aggregator-only'].includes(a.confidence)) errs.push(`${at} unknown confidence "${a.confidence}".`);
    for (const k of ['product', 'rates'] as const) if (!/^https:\/\//.test(a.links?.[k] ?? '')) errs.push(`${at} links.${k} must be an https link to the bank.`);
    if (!a.sources?.length) errs.push(`${at} needs at least one source.`);
    for (const s of a.sources ?? []) if (!/^https?:\/\//.test(s.url) || !isDay(s.checked)) errs.push(`${at} each source needs a link and a checked date.`);
    if (a.confidence === 'confirmed' && !a.sources?.some((s) => s.kind !== 'aggregator')) errs.push(`${at} "confirmed" needs a bank or terms source.`);
    if (!a.variants?.length) errs.push(`${at} needs at least one variant.`);
    const vids = new Set<string>();
    for (const v of a.variants ?? []) {
      const vat = `${a.id}/${v.id}:`;
      if (!SLUG.test(v.id ?? '')) errs.push(`${vat} id must be a lowercase slug.`);
      if (vids.has(v.id)) errs.push(`${vat} duplicate id.`);
      vids.add(v.id);
      if (!v.label?.trim()) errs.push(`${vat} label is empty.`);
      if (!Array.isArray(v.conditions)) errs.push(`${vat} conditions must be a list.`);
      if (!v.phases?.length) errs.push(`${vat} needs at least one phase.`);
      v.phases?.forEach((p, i) => {
        const last = i === v.phases.length - 1;
        if (last && (p.months != null || p.until != null)) errs.push(`${vat} the last phase must run on (no months or until).`);
        if (!last && (p.months != null) === (p.until != null)) errs.push(`${vat} phase ${i + 1} needs either months or until.`);
        if (p.months != null && !(Number.isInteger(p.months) && p.months > 0)) errs.push(`${vat} months must be a whole number above 0.`);
        if (p.until != null && !isDay(p.until)) errs.push(`${vat} until must be YYYY-MM-DD.`);
        if (!p.tiers?.length) errs.push(`${vat} phase ${i + 1} needs tiers.`);
        p.tiers?.forEach((t, j) => {
          if (!(t.rate >= 0 && t.rate <= 15)) errs.push(`${vat} rate ${t.rate} isn't a sensible % p.a.`);
          if (j === p.tiers.length - 1) { if (t.upTo != null) errs.push(`${vat} the last tier must have no upTo.`); }
          else if (!(t.upTo! > (p.tiers[j - 1]?.upTo ?? 0))) errs.push(`${vat} tiers must have rising upTo limits.`);
        });
      });
    }
  }
  return errs;
}
