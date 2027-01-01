// Shapes of research/promos.json, shared by the checker (promos.ts) and the app's Offers screen.
// No Node or DOM imports here: both sides compile this file.

export const CATEGORIES = {
  'current-account': 'Current accounts',
  'savings': 'Savings accounts and term deposits',
  'credit-card': 'Credit cards',
  'building-savings': 'Building savings (stavební spoření)',
  'investment': 'Brokers and investment platforms',
  'crypto': 'Crypto exchanges',
  'fintech': 'Fintech (cards, wallets, transfers)',
  'other': 'Other',
} as const;
export type Category = keyof typeof CATEGORIES;

/** Groups an offer can be limited to; the app can hide them. */
export const AUDIENCES = {
  'children': 'Children',
  'young': 'Students and under-30s',
  'seniors': '65+',
  'business': 'Business',
} as const;
export type Audience = keyof typeof AUDIENCES;

export type Status = 'active' | 'upcoming' | 'ended' | 'unclear';

/** How the promotion would look as a goal in the app (see src/logic.ts). Optional: only when it maps cleanly. */
export type GoalTemplate = {
  schedule: 'monthly' | 'once' | 'window';
  months?: number;   // monthly: fixed run length
  required?: number; // monthly: months that must be met, when fewer than all
  perMonth?: boolean; // monthly: each month met pays out on its own (e.g. 500 Kč for every month with 10 card payments)
  days?: number;     // window: days from the start (e.g. from signing up)
  reward?: number;   // CZK for meeting these conditions: per month with perMonth, else once. Only when `reward` below isn't one plain amount
  conditions: { kind: 'count' | 'spend' | 'deposit' | 'balance' | 'check'; target?: number; currency?: string; label?: string }[];
};

export type Source = { url: string; kind: 'bank' | 'terms' | 'aggregator'; checked: string };

export type Promo = {
  id: string;              // stable slug, e.g. 'rb-novy-ucet-6x500-2026'; never reused for a different offer
  bank: string;            // 'Raiffeisenbank'
  product: string;         // 'Chytrý účet'
  category: Category;      // what you open, also for referrals
  referral?: true;         // only through an existing customer's invite link or code
  only?: Audience;         // only for this group; leave out when any adult can get it
  newClients?: true;       // an existing client of the bank can't get it; leave out when unsure
  newAfter?: number | string; // with newClients: when a former client counts as new. A number: after that many months without an
                           // account; a date: when the account was closed before it. Leave out when never, or the terms don't say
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
