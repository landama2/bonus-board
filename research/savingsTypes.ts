// Shape of research/savings.json: savings rates as numbers, for the app's savings calculator.
// No Node or DOM imports here: the checker (savings.ts) and the app both compile this file.

import type { Source } from './types.ts';

/** One slice of the balance: money up to `upTo` (counted from 0) earns `rate` % p.a. The last tier has no `upTo`. */
export type Tier = { upTo?: number; rate: number };

/**
 * Rates for a stretch of time. A phase lasts `months` months from opening, or `until` a date (included); the last
 * one has neither and runs on. A phase follows the one before it.
 */
export type Phase = {
  tiers: Tier[];
  months?: number;
  until?: string;    // 'YYYY-MM-DD'
  assumed?: string;  // set when the sources don't state these rates: what was assumed instead, shown in the app
};

/** One way of holding the account: which conditions are met, the loyalty level, with or without investing. */
export type Variant = {
  id: string;            // stable slug within the account; saved combinations refer to it
  label: string;         // 'Conditions met', 'Level 2, basic'
  conditions: string[];  // what must be done to get these rates; empty = nothing
  payments?: number;     // card payments a month
  income?: number;       // CZK that must arrive a month
  phases: Phase[];
};

export type SavingsAccount = {
  id: string;            // stable slug; saved combinations refer to it, so never rename or reuse one
  bank: string;
  product: string;
  offerId?: string;      // the matching promotion in promos.json
  variants: Variant[];   // the first is the default
  links: { product: string; rates: string }; // the bank's own page about the account, and its rate list (sazebník, úrokový lístek)
  confidence: 'confirmed' | 'aggregator-only';
  sources: Source[];
  notes?: string;
};

export type SavingsData = { updated: string; accounts: SavingsAccount[] };
