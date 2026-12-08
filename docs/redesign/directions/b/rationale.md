# Bonus Board: Direction B, "Wallet"

Mockup: `mockup.html` (rendered as `mockup.png`). There are 10 frames at 390 × 844, plus a design-system strip. The sample date is Tue 8 Dec 2026, with 24 days left in the month.

## Concept

People don't think "condition 101 of goal 10". They think "I just paid with my ČSOB card". Direction B makes the **wallet** the home screen. Each tile is a bank relationship (the account and its cards). It says, in remaining terms, what that card still needs this month across every perk attached to it: "3 more card payments · 15 000 Kč incoming ✓".

- A single **Log** button records a real *transaction* (card, kind, amount, date). The app fans it out to every matching condition on that card, so one payment is logged once.
- Promos and standing benefits become **perks** attached to cards.
- Offers become **perks you could add**.
- History becomes **Rewards**, a money view: earned, waiting for payout, and missed.
- Card colour is identity only. Every status is an icon plus a word.

## IA: tab map

| Slot | Screen | Replaces | Contents |
|---|---|---|---|
| 1 | **Wallet** (home, `#/`) | Month, Goals, Accounts | Money at stake, then card tiles sorted by urgency, then the To-dos tile → Card detail → Perk detail → Edit perk |
| 2 | **Offers** (`#/offers`) | Offers | Segments *My banks · New to me · All*, search, sort, a one-line "What changed" → Offer detail → "Add to <card>" |
| 3 | **Log** (centre button and PWA shortcut) | +1 / + Kč / = Kč / tick | A two-step bottom sheet |
| 4 | **Rewards** (`#/rewards`) | History | Earned this year, payouts to confirm, a perk × month grid, earned by card |
| 5 | **Settings** | gear | Cards & accounts (archive, currencies), backup and persistent storage, reminders |

Five tabs become four destinations plus one action. Goals and Accounts are no longer tabs: perks live inside cards, and cards are edited from their tile. Past months are reached from Rewards (tap a cell) or by back-dating in Log, so Wallet is always "now". That removes the easy-to-miss past-month mode (UX P2).

## Key screens and interactions

1. **Wallet.**
   - The hero shows "914 Kč + 50 € at stake on 4 cards", with a segmented meter and chips: *99 Kč secured · 2 on track · 2 behind pace*.
   - Tiles are sorted by urgency (at risk → behind pace → on track → done). Done tiles collapse to one line.
   - Each tile lists only what remains:
     - dots for counts of 10 or fewer (●●○○○);
     - a bar with a pace tick for amounts;
     - "about 1 every 5 days" pacing copy;
     - balance shows **Not checked** with "Check it from 28 Dec", not 0 %.
   - Checkbox tasks with no account live in a **To-dos** tile at the end of the wallet.
2. **Log, step 1.** Choose the kind (*Payment · Money in · Balance*) and the card. The cards are ordered by "still needs something", and each shows its need inline. There are escape links for "Add a card" (inline creation) and "Tick a to-do instead".
3. **Log, step 2.**
   - A labelled amount field with a currency suffix. The amount is optional for payment counts.
   - Date chips: *Today · Yesterday · Other date*. A past date files the entry into the right month or window.
   - A count stepper for batches ("3 payments yesterday").
   - A live **"This counts toward"** preview listing each perk with its new progress and resulting status.
   - On submit, a toast: "Logged · counted for 2 perks · Undo". It lasts 10 s, pauses on focus or hover, and is announced through `aria-live`.
   - Bad input is validated inline and never cleared.
4. **Card detail.**
   - A big card face.
   - "Still needed in December", combined across perks ("3 more payments · for 2 perks").
   - The perks on this card.
   - Transactions, each with its amount and "counted for N perks". Tap one to edit or delete it, with Undo.
   - "You could add" offers for this bank.
5. **Perk detail.**
   - Status chip and a structured reward ("500 Kč each month you qualify").
   - This period's conditions, with remaining framing and a "today" pace tick.
   - A run timeline (Oct Done · paid, Nov Done · due 20 Dec, Dec On track, Jan–Mar cashback).
   - A link to the source offer: terms, trust level, checked date, and counting rules ("payment must post in December").
   - A "Terms changed" banner appears when the weekly dataset changes the source offer.
6. **Edit perk.**
   - Order: Name → Reward (amount + cadence) → **Conditions first** → "How often?" presets (*Every month · Every month for a promo period · Once, within N days of sign-up*).
   - Edits are **versioned from the current month**, and a banner says so: "October and November keep their result".
   - Any change that orphans entries says how many before Save: "Removing this deletes 7 logged payments".
   - Stop and Save sit together in the bottom bar, so Stop no longer discards unsaved edits.
7. **Offers.**
   - **Pushback on the brief:** a single "banks I already have" filter is misleading. Most Czech welcome bonuses *exclude* existing clients (e.g. ČSOB: "no ČSOB account in the last 12 months"). The filter is therefore split:
     - **My banks** holds standing perks you can attach to an existing card (RB 4.5 % savings for active clients, Air Bank O2 300 Kč/month, ČSOB Stavební 360 Kč/yr). Each gets a **fit check** against your log: "You already meet 3 card payments on your RB card".
     - **New to me** holds welcome bonuses you are plausibly eligible for.
   - Every offer card has an effort or lock-in line ("Locks savings for 6 years").
   - Offers you already track show "Tracking ✓".
   - "Add to <card>" creates the perk on that card, prefilled with the sign-up date, a short title and a structured reward. On save you land on the new perk, with a toast.
8. **Rewards.**
   - Earned in 2026, and missed money (in grey, not red).
   - **Waiting for payout**: "500 Kč · Plus Konto, Nov · expected by 20 Dec · [Yes, arrived] [Not yet]".
   - A perk × month grid with SVG icons and sr-only words. **Not logged** (dashed "?", tap to fill in) is distinct from **Missed**. A missed cell carries partial credit for screen readers ("missed, 4 of 5").
   - Fixed runs show their slack ("can miss 1 more") rather than a streak.
   - Earned by card.
9. **Dark mode.** A dedicated token set. Surfaces step up in lightness instead of using shadows, and tiles get a 1 px edge. Bank tones are unchanged, so cards stay recognisable.
10. **First run.**
    - The user picks banks (chips), and the app creates one account and one card per bank. It then suggests standing perks and live offers for those banks, then "Create my wallet".
    - Privacy line: "Stays on this phone. No bank login, ever."

### Multi-account perks and checkbox tasks
- **Same-bank pairs** are the common case: ČSOB needs card payments *and* 15 000 Kč into the account. They are solved by making the tile a *bank relationship* (account + cards). Both conditions show on one tile.
- **Cross-bank perks** are rare, e.g. "move 5 000 Kč from RB to Air Bank". Each condition shows on its own card's tile, tagged "Shared perk · also needs Air Bank ›". The perk's status is computed once and shown identically on both tiles.
- **Account-less checkbox perks** (e.g. "Pay credit card in full", "Sign up for ČS Level Up by 31 Dec") sit in the To-dos tile. A check condition *with* an account (e.g. "Log in to the Air Bank app") appears on that card's tile as a tickable row.

## Review findings addressed

| Decision | Findings |
|---|---|
| Log sheet, fan-out to all matching conditions, preview | **UX P0-5** (per-condition logging); competition P5; P1 date choice; P1 invalid amount loses input |
| Labelled amount field, `role="dialog"` + `aria-labelledby`, `alertdialog` only for confirms | **Visual P0-1** |
| `scroll-padding-bottom: tabbar + 16px`; sheet and bottom bar heights in rem | **Visual P0-2** |
| Pace model (target × elapsed share), status chips *On track / Behind pace / At risk*, pace tick, urgency sort all month | **UX P0-6, Visual P0-3**; competition P1, P2, P6 |
| Inline card creation in first run, Log and Add-to-card; offers always land on a card | **UX P0-1** (add-as-goal dead end) |
| Perk keeps `offerId`; Tracking ✓ on the offer; toast and landing on the new perk | **UX P0-2**; competition P15 |
| Versioned conditions; counted warning before entries are orphaned | **UX P0-3** (silent entry loss), **P1** (edits rewrite history) |
| *Not logged* ≠ *Missed* in Rewards, with tap to back-fill | **UX P0-4**; Visual P1-2 (sr-only words in cells) |
| Bank tones as identity only; status chips on white on the card face; semantic hues reserved | **Visual P1-1, P1-8**; status = icon + word everywhere |
| Structured reward, at-stake hero, Rewards tab, payout confirmation | UX P1 (no money view); Visual P1-7; competition P4, P9 |
| Control border `#8a909c` (3.21:1), dots outlined at ≥ 3:1, tracks plus text values | **Visual P1-3** |
| rem type scale (6 sizes, none under 12 px); tab labels may wrap or hide at large text | **Visual P1-4**, P2-1 |
| Toast 10 s, pauses on focus, `aria-live`; Undo for entry delete and untick | Visual P1-5; UX P2 |
| One row = one checkbox (`role="checkbox"`, 44 px) | Visual P1-10 |
| No web fonts (system stack) | Visual P1-9 (privacy claim) |
| Offers: list first, changelog collapsed to one row, effort line, My banks / New to me, search, sort | UX P1 Offers; competition P11, P12, P13 |
| Plain terms: *Perk*, *Incoming payment*, *Promo period*, *Done / On track / Behind pace* | UX §3 terminology |

## Design tokens

### Colour, light (contrast measured against the stated background)

| Token | Value | Ratio |
|---|---|---|
| ink | `#111318` | 18.6 on white |
| ink-2 | `#3b414c` | 10.3 |
| muted | `#5b616e` | 6.2 on white / 5.7 on bg `#f4f5f7` |
| brand | `#1d4ed8` | 6.7 on white; white on brand 6.7 |
| control border | `#8a909c` | 3.21 on white (non-text, ≥ 3) |
| track | `#dfe2e8` | decorative; the value is always also text |
| success fg / bg | `#1e5e40` / `#e7f5ee` | 6.85 (7.69 on white chips) |
| warning fg / bg | `#8a3c00` / `#fff1e0` | 6.93 (7.70 on white) |
| danger fg / bg | `#b42318` / `#fdecea` | 5.75 (6.57 on white) |
| info fg / bg | `#1a3f9e` / `#e8eefc` | 8.03 |
| neutral fg / bg | `#3b414c` / `#eceef2` | 8.83 |
| fills | success `#1f9d63` (3.46), warning `#c2650a`, brand `#1d4ed8` (6.7) | ≥ 3:1 non-text |

### Colour, dark
- ink `#eef0f4` on `#0f1115`: 16.6.
- muted `#a3a9b5` on surface `#181b21`: 7.3.
- brand `#93b4ff`: 8.4; text on it `#0f1115`: 9.2.
- control `#6f7683`: 3.77.
- success `#7ddcaa`/`#15291f` 9.3 · warning `#ffb870`/`#2e2010` 9.3 · danger `#ff9a8f`/`#33181a` 8.0 · info `#a9c1ff`/`#1a2440` 8.6 · neutral `#c9ced8`/`#262a33` 9.1.

### Bank tones (identity only; white text on each)

| Bank | Tone | Ratio |
|---|---|---|
| ČSOB | `#13315c` | 12.9 |
| Air Bank | `#0b5d5b` (teal, kept clear of success green) | 7.7 |
| Revolut | `#23262d` | 15.1 |
| Raiffeisenbank | `#3b3a33` + `#f2cf3a` edge (decorative) | 11.4 |
| ČS | `#1b4a8f` | 8.7 |
| MONETA | `#5b2a86` | 9.9 |
| mBank | `#8a1450` | 9.1 |
| UniCredit | `#7a2335` | 9.9 |
| Fio | `#0e5b8a` | 7.3 |
| KB | `#2a2d34` | — |

- Tones are deep and desaturated, and shown with initials, never logos.
- User-defined cards pick from the same set plus 8 neutral categorical hues.
- **Rule:** no tile colour ever changes with status. Status chips on a face are always white with semantic text.

### Type (system stack; `tabular-nums` on all amounts)

| Token | Size / weight | Use |
|---|---|---|
| display | 2rem / 800 | money hero |
| title-1 | 1.5–1.75rem / 800 | screen titles |
| title-2 | 1.0625rem / 700 | tile names |
| body | 1rem / 400–600 | |
| label | .875rem / 600 | |
| caption | .8125rem / 500 | minimum size for meaning |
| overline | .75rem / 700 | uppercase, +.06em |

### Spacing, radii, elevation, targets, motion
- **Spacing:** 4-pt grid (4, 8, 12, 16, 20, 24, 32). Gutter 16, card padding 14–16, gap 12 between tiles.
- **Radii:** sm 8 · md 12 (buttons, fields) · lg 16 (cards) · xl 20 (wallet tiles) · sheet 24 · full.
- **Elevation:** e1 card · e2 toast and FAB · e3 sheet. In dark mode these become surface steps and 1 px edges.
- **Targets:** at least 44 px. Log button 76 × 60. Chips 40 (34 compact, with a 44 px hit area).
- **Motion:** 120 / 200 / 320 ms, only under `prefers-reduced-motion: no-preference`. A check-draw plays when a perk turns Done.

## Data model changes (v3) and migration

```ts
type Account = {                    // a bank relationship = one wallet tile
  id; name; bank?; tone?: string;   // tone from the bank palette
  currencies?: string[]; archived?; order: number;
  cards?: { id: number; name: string; last4?: string }[];  // payment instruments on it
};
type Perk = Goal & {                // rename in UI; type alias in code
  reward?: { amount: number; currency: string; cadence: 'once'|'perMonth'|'perRun'|'perYear'; estimate?: boolean };
  offerId?: string;                 // link to research/promos.json
  signedUp?: string;                // 'YYYY-MM-DD', starts windows
  payouts?: { period: string; expectedBy?: string; received?: { date: string; amount: number } }[];
};
type Condition = { ...; accountId?; cardId?;            // count/spend may target one card or any card on the account
  rules?: string;                                        // counting note, e.g. "must post this month"
  from?: string; until?: string;                         // versioning: active months for this definition
};
type Txn = {                        // replaces Entry as the source of truth
  id; date: string; accountId: number; cardId?: number;
  kind: 'payment'|'incoming'|'balance'|'check';
  amount?: number; currency?: string; count?: number;    // count defaults to 1
  conditionId?: number;             // only for check, or a manual "count only for this perk" override
  note?: string;
};
type Override = { goalId: number; month: string; result: 'met'|'missed'|'skip' }; // back-fill "Not logged"
type Data = { version: 3; accounts; goals: Perk[]; txns: Txn[]; overrides: Override[] };
```

**Progress is derived by matching.** A condition takes every transaction:
- of its kind;
- on its account, or on its specific card when one is set;
- in its currency;
- dated inside the period.

So one `Txn` feeds every matching condition and is never copied. Spend sums `amount`; count sums `count`; balance takes the latest; deposit sums incoming.

**Migration v2 → v3** (pure, unit-tested in `migrate`):
1. Each Entry becomes a Txn:
   - `kind` comes from its condition (count → payment with `count = value`; spend → payment with `amount`; deposit → incoming; balance → balance; check → check with `conditionId`);
   - `accountId` comes from the condition;
   - the date is kept.
2. **Pin legacy entries.** Migrated txns keep `conditionId`, so old logs never start double-counting into other perks on the same card. Only new transactions fan out. A one-time "Merge duplicate logs?" helper can later un-pin pairs with the same day and card.
3. Rewards: parse `benefit` free text for "N Kč" or "N €" into `reward` with `estimate: true`. Otherwise leave it empty and prompt on the perk.
4. Conditions get `from = goal.month`. Accounts get a `tone` mapped from the old colour into the bank palette (so the old red and green no longer clash with status).
5. Backups: import accepts v1, v2 and v3. Export writes v3.

## Implementation effort

| Area | Size | Notes |
|---|---|---|
| Data v3, migration, matching engine, tests | **L** | Core risk; `logic.ts` gains `matchTxns`, `pace`, `statusOf`, versioned conditions |
| Pace / status model and chips | M | Pure logic plus one component |
| Wallet home (hero, tiles, sorting, To-dos tile) | M | Replaces Month and Goals |
| Log sheet (2 steps, preview, toast, PWA `shortcuts`) | M | Reuses the matching engine for the preview |
| Card detail + transactions list (edit, delete, undo) | M | |
| Perk detail + timeline + offer link | M | |
| Perk editor rewrite (conditions first, presets, versioning warnings, inline card) | L | |
| Offers: segments, fit check, effort line, search and sort, Add-to-card | M | Eligibility heuristics need `research/` fields (`audience`, `newClientsOnly`, `effort`) |
| Rewards (earned, payouts, grid with overrides) | M | |
| First run (bank picker, presets) | S | |
| Tokens, dark set, rem type, a11y fixes (dialog, scroll-padding, focus, toast) | S–M | Mostly CSS |
| Self-hosted fonts → system stack | S | |

Rough total: about 3–4 focused weeks for one developer. Ship it in two releases: (1) data v3 + Log + Wallet + a11y; (2) Rewards, Offers fit and the editor.

## Risks and trade-offs

- **Over-matching.** A payment can count for a perk whose bank rules exclude it (ATM, transfers, or "shops only"). Mitigations:
  - the step-2 preview lets the user untick a perk for this transaction (stored as an exclusion);
  - `rules` notes are shown on the condition.
- **Goal-centric users lose a flat list.** Someone with 6 perks on one card sees them nested. Mitigations: the hero chips ("2 behind pace") filter to a flat perk list; Wallet search covers perks.
- **Card ≠ account confusion.** The tile is the relationship. Cards are a sub-level that only matters when a bank has several cards (e.g. an authorised user's card counts at Air Bank). Default: one card per account, hidden.
- **Bank-like colours.** They imply affiliation, and Air Bank teal and the RB accent sit near semantic hues. Mitigations: tones are deliberately desaturated, there are no logos, status never uses tile colour, and users can choose a neutral tone.
- **Estimates.** Interest-rate perks have no fixed amount, so "≈ 216 Kč" is marked as an estimate and excluded from "Earned" until confirmed.
- **Pace false alarms.** Salary arrives once a month, so a linear pace would flag incoming-payment conditions all month. Pace is linear only for count and spend. Incoming and balance use an "expected by" date instead (default 25th; per-condition setting).
- **Migration double-count.** Avoided by pinning legacy entries (step 2 above). The trade-off is that history before v3 doesn't show fan-out.
- **Four destinations + Log centre button.** The raised Log button breaks the evenly spaced tab bar. On wide screens (≥ 900 px) it becomes a left rail with Log as the top primary button (Visual P1-6).
