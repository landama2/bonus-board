# Direction A: Money-first evolution

Mockup: `mockup.html` (rendered to `mockup.png`, 1920 × 3322). It has 8 frames at 390 × 844, and frame 1 is shown as one full scroll. Sample date: Tue 8 Dec 2026. Frame 7 is set on 27 Dec.

## Concept

Bonus Board keeps its mental model: a goal is a set of conditions, tracked one month (or one promo period) at a time. What changes is the hierarchy. Today every screen starts with the calendar and the data model. Here they start with money and pace.

- The home screen answers "how much is on the line, and am I on pace to get it?" with one hero: **X Kč at stake · Y Kč secured**.
- Every goal card leads with its reward. Cards are grouped by state (**At risk → Needs attention → On track → To check → Done**), so urgency orders the list all month, not just in the last 5 days.
- A Monzo-style pace tick shows where you should be today.
- Logging becomes one action per real payment.
- History becomes **Rewards**, a ledger of what the app has earned you.

This is the low-risk direction. Every screen maps onto an existing route and the existing `logic.ts` functions. The data model grows by a handful of optional fields, and nothing is removed.

## IA / tab map

| Before (5 tabs + gear) | After (3 tabs + gear) |
|---|---|
| Month | **Now** (`#/now`, home): this month plus any running promo periods. The ‹ › month switcher stays in the header. |
| Goals | Merged into Now. Tap a card to open **Goal detail** (`#/goal/:id`), then **Edit**. Finished and stopped goals sit behind a "Finished goals" row at the end of Now. |
| History | **Rewards** (`#/rewards`): earned total, payouts to confirm, and the per-goal month grid. |
| Offers | **Offers** (`#/offers`, `#/offer/:id`), list first. |
| Accounts | **Settings → Cards & accounts**. Cards can also be created inline from the goal editor and from the offer sheet. |
| Settings (gear) | Settings (gear): Cards & accounts, Backup (with a reminder), Reminders, About the data. |

Global actions:
- The **Log payment** FAB on Now.
- A PWA manifest `shortcuts` entry, "Log payment", that opens the same sheet.

## Key screens and interactions

1. **Now** (frame 1)
   - **Hero:** the at-stake total, secured total, and a stacked meter split by state (secured / on track / needs attention / to check). Rewards in another currency are converted with "≈" (see the data model).
   - **Goal card:**
     - Bank badge, then the reward (`title-2`/22 px, 800 weight), then a status chip (icon + word), then the goal title.
     - One row per condition: label and value, a meter, a "remaining" hint ("80 € to go · ≈ 7 € a day"), and a 44 px quick action.
     - Goals without a cash reward show "No cash reward" in place of the amount and sort after the money goals.
   - **Meters:**
     - Count targets of 10 or fewer use **dots**. Larger counts and amounts use an 8 px **bar**.
     - Both carry a 3 px **pace tick**, where you should be today = target × elapsed share of the month or window.
     - On dot meters the tick snaps to the gap between dots, so it never cuts a dot in half.
     - A balance that hasn't been logged yet gets a dashed placeholder bar and a reminder date, never an empty "failed" bar.
   - **Done:** met goals collapse into one "N goals met · Y Kč" row that expands on tap.
2. **Log a payment** (frame 2), a bottom sheet:
   - Card picker, optional amount with a visible currency suffix, date chips (Today / Yesterday / recent days / calendar).
   - A live **Counts towards** list: every active count or spend condition on that card, each row with a checkbox so the user can exclude it.
   - Saving writes one entry per selected condition, all sharing a `txId` so they undo together.
   - Validation is inline and the sheet never closes on an error.
   - The per-condition +1 / + Kč / Set balance buttons stay as fast paths.
3. **Goal detail** (frame 3), new:
   - Reward this month, a run strip (months 1…N with paid / current / upcoming), and "Earned so far / Still possible".
   - Conditions with pace, this month's entries (with amounts, each deletable with Undo), and a link to the source offer's terms.
   - **Edit** opens the existing editor, reordered to name → conditions → "How often?". It gets two new guards:
     - "This will delete 7 logged payments" before a change of type or currency, or the removal of a condition.
     - "Apply from December on / also to past months" for edits to recurring goals.
4. **Offers** (frame 4):
   - Search, and filter chips that replace the stat tiles: **Can get** (hides new-client offers at banks you already hold, unless you're tracking them), Ending soon, the categories, and Sort.
   - The changelog collapses to one row: "5 new · 2 changed since you last looked".
   - Each card shows its value, an **effort line** ("10 payments a month · 10 months · ≈ 40 Kč per payment"), the sign-up deadline, and the trust chip. A tracked offer shows **Tracking · 500 Kč earned**.
5. **Offer → goal** (frame 5): a 3-question sheet replaces the jump into the full editor.
   - **Have you opened the account?**
     - "Not yet" adds a "Sign up by 31 Dec" check goal.
     - "Yes, on [date]" sets the start date.
   - **Which card counts?** The default is a new card **prefilled from the offer's bank**, created on save.
   - **What you'll track:** the conditions and the numeric reward.
   - On save, the app shows a toast ("Tracking UniCredit · Undo") and lands on the new goal detail. The offer is then marked Tracking.
6. **Rewards** (frame 6):
   - An "Earned in 2026" hero, plus waiting for payout, missed, and months met.
   - A **Did it arrive?** card for each met goal whose payout is due, with Arrived / Not yet.
   - A per-goal grid of the last 6 months (12 on wide screens). Each cell has an SVG icon and sr-only text:
     - ✓ met;
     - **4/5** near miss (amber);
     - **?** not logged, which opens a quick back-fill;
     - ✕ missed, in neutral grey rather than red;
     - "–" not active.
7. **Dark mode** (frame 7): the same layout on the dark token set. It also shows the end-of-month **At risk** state, which replaces the 5-day banner.
8. **First run** (frame 8):
   - The hero at 0 Kč with a one-line promise.
   - **Start with an offer** as the primary path.
   - Templates for standing benefits (N card payments, Salary ≥ X, Balance ≥ X, From scratch).
   - A "Stays on this phone" line about privacy and backup.
   - No "add an account first" step.

### Status model (replaces Open / 1 of 2 / Behind / Met)

| Chip | Icon | Rule (per goal = worst of its conditions) | Token |
|---|---|---|---|
| **Met** | check | all conditions met | ok |
| **On track** | trend-up | progress ≥ pace | info (brand blue) |
| **Needs attention** | clock | progress < pace with more than 5 days left; or a balance not logged in the last 5 days | warn |
| **At risk** | triangle | progress < pace with 5 days or fewer left (today's `behind()`), or `runStatus` says the reward can no longer be reached | risk |
| **Not logged** | dashed circle | a balance condition with no reading yet and more than 5 days left | neutral |

Pace = `target × elapsedDays / totalDays` for count, spend and deposit. Balance has no pace (it's a point-in-time reading).

"1 of 2 conditions" moves out of the chip into the card's own rows. The chip always shows a state word with an icon, never colour alone.

**Pushback on the brief.**
- **"Not logged" is a fifth state.** Merging it into "Needs attention" from day 1 would nag. Merging it into "On track" would lie.
- **The brief's "Met" is called "Done"** in the section header, to match the Rewards wording. The chip itself still says "Met".
- **The pace tick needs a grace band** (about 10 % of the target, or one payment). Without it, a goal flips to "Needs attention" on day 2 of the month, which is the nagging the competition review warns against (P19).
- **Log payment is in scope here, even though the brief frames A as low-risk.** It is UX P0-5, and Now is not credible without it. It is still additive: the per-condition buttons stay.

## Review findings addressed

| Finding | Where |
|---|---|
| UX P0-1 Add-as-goal dead end with no accounts | Frame 5: an inline new card, prefilled with the bank |
| UX P0-2 No confirmation; offer forgets it was added | Frame 5 (toast, lands on the goal), frame 4 "Tracking", frame 3 offer link (`Goal.offerId`) |
| UX P0-3 Silent entry loss on type or currency change | Edit guard with a count (frame 3 caption) |
| UX P0-4 Not logged shown as missed | Frame 6: "?" state plus back-fill; missed in neutral grey |
| UX P0-5 Per-condition logging | Frame 2: Log payment sheet |
| UX P0-6 / visual P0-3 No pace before the last 5 days | Pace tick, state chips, urgency sections (frames 1 and 7) |
| UX P1 Can't open a goal from Month; Goals duplicates Month; Accounts as a tab | IA: 3 tabs, goal detail |
| UX P1 No money view or "at stake" | Hero (frame 1), Rewards (frame 6), numeric reward |
| UX P1 Offers: first card about 1 000 px down, non-tappable tiles, no filter, no effort | Frame 4 |
| UX P1 Start date = today; sign-up deadline not tracked | Frame 5 |
| UX P1 Negative headline "0 of 4 met" | Hero framed as money at stake vs secured |
| UX P1 Balance reads as failing | Dashed bar, "Not logged", reminder date |
| UX P1 Invalid amount loses input; no date | Frame 2 |
| Visual P0-1 Unlabelled dialog input | Labelled field, currency suffix, `role="dialog"` |
| Visual P0-2 Focus hidden under the tab bar | `scroll-padding-bottom: calc(var(--tabbar) + var(--fab) + 16px)`; the FAB is part of that padding |
| Visual P1-1 Account colours equal status colours | A separate account palette (below) |
| Visual P1-2 History cell names | SVG plus sr-only words |
| Visual P1-3 Non-text contrast | `--control-border` 3.21:1 |
| Visual P1-4 px sizes ignore text size | rem type scale; the tab bar grows with the root size |
| Visual P1-5 Toast 6 s; no "met" moment | Toast ≥ 10 s, pauses on focus or hover; `aria-live` "Plus Konto: met · 500 Kč secured"; a check-draw only under `prefers-reduced-motion: no-preference` |
| Visual P1-7 Money visually subordinate | Reward leads every card; display-size hero |
| Visual P1-8 Chip inconsistency | Status model above |
| Visual P1-9 Google Fonts vs the privacy claim | System font stack: no webfont request at all |
| Visual P1-10 Duplicate checkbox tab stop | One 44 px row with `role="checkbox"` |
| Visual P2-1…4 Type, radius and button drift | Tokens below; one button family |
| Competition P1, P2, P3, P4, P5, P6, P8, P9, P11, P12, P13, P17, P19, P20, P21 | Remaining framing, pace tick, dots, money header, log once, done collapses, partial credit, payout check, Can get, effort line, sort and filter, shortcut, gentle tone, "since you last looked", templates |

Deferred to later work: the deadlines timeline / `.ics` export, tiered rewards (P14), "terms changed" flags on goals (P15; easy once `offerId` exists), the desktop layout (visual P1-6), and lowest/average balance conditions.

## Design tokens

Contrast is measured with WCAG relative luminance (`contrast.cjs`).

### Colour, light

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--bg` | #f4f5f7 | app background | — |
| `--surface` | #ffffff | cards, sheets | — |
| `--ink` | #111318 | primary text | 18.6:1 on surface |
| `--ink-2` | #3b414c | secondary text | 10.3:1 |
| `--muted` | #5b616e | captions (minimum for meaningful text) | 6.2:1 on surface, 5.7:1 on bg |
| `--control-border` | #8a909c | inputs, checkboxes, outline buttons, empty dots | 3.21:1 (non-text AA) |
| `--line` | #e3e5ea | dividers only (never a control boundary) | decorative |
| `--brand` / `--on-brand` | #1d4ed8 / #fff | primary buttons, focus, selection | 6.7:1 |
| `--brand-soft` / `--brand-ink` | #eef3ff / #1a3f9e | tonal buttons, selected chips | 8.4:1 |
| ok fg / bg / fill | #1e6b47 / #e7f5ee / #1f9d63 | Met, earned | fg on bg 5.75:1; fill on white 3.46:1 |
| info | #1a3f9e / #eef3ff / #1d4ed8 | On track | 8.4:1; fill 6.7:1 |
| warn | #8a3c00 / #fff1e0 / #c2620a | Needs attention | 6.9:1; fill 4.16:1 |
| risk | #b42318 / #fdecea / #d92d20 | At risk | 5.75:1; fill 4.83:1 |
| neutral | #3b414c / #eceef2 | Not logged, missed | 8.8:1 |
| hero | gradient #132a6b → #1d4ed8; text #fff; muted #c7d3f5; secured #86efac; warn #fcd34d | money hero | 11.2:1, 7.5:1, 8.0:1, 7.8:1 on #16367f |

### Colour, dark

| Token | Value | Contrast |
|---|---|---|
| `--bg` / `--surface` / `--surface-2` | #0f1115 / #181b21 / #1f232b | — |
| `--ink` | #f2f3f5 | 15.5:1 |
| `--ink-2` | #c9cdd4 | 10.8:1 |
| `--muted` | #9aa1ad | 6.6:1 |
| `--control-border` | #7a8291 | 4.5:1 on bg (≥3:1 on surface) |
| `--brand` / `--on-brand` | #93b4ff / #0f1115 | 8.4:1 on surface; 9.2:1 text on brand |
| ok fg / fill | #6fd4a0 / #34b37a | 9.5:1 / 6.5:1 |
| warn fg / fill | #ffb366 / #f59e0b | 9.8:1 / 8.0:1 |
| risk fg / fill | #ff8a80 / #f0544a | 7.6:1 / 5.0:1 |
| info fg on bg | #b9c8ff on #1c2744 | 9.0:1 |

Bar tracks are decorative: light 1.25:1, dark 1.34:1. That is allowed because the value is always given as text and as a ≥3:1 fill or pace tick.

### Account palette

Account colours are used for badges and dots only, never for status. White initials on each:

| Name | Value | Contrast |
|---|---|---|
| teal | #0e7490 | 5.4 |
| olive | #4d7c0f | 5.0 |
| plum | #9333ea | 5.4 |
| slate | #475467 | 7.7 |
| rose | #be185d | 6.0 |
| indigo | #4f46e5 | 6.3 |

Also planned: sky #0369a1 and brown #92400e. Offers' bank badges use the same component and the same palette. The old `#0f8a5f` green badge (4.36:1) goes.

### Type

The system stack is `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, …`, sized in rem.

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| display | 2.125rem (34) / 1.1 | 800 | money hero |
| title-1 | 1.75rem (28) / 1.15 | 800 | screen titles |
| reward | 1.375rem (22) / 1.15 | 800 | card reward |
| title-2 | 1.125rem (18) / 1.3 | 700 | sheet and detail titles |
| body | 1rem / 1.45 | 400–600 | |
| label | 0.875rem (14) / 1.35 | 500–600 | |
| caption | 0.8125rem (13) / 1.35 | 500 | |

- Captions are the minimum size for meaningful text. Nothing is below 12 px apart from the 10.5–11.5 px grid headers, which have an sr-only equivalent.
- Every amount uses `tabular-nums`.
- Amounts are formatted cs-CZ with non-breaking spaces ("5 000 Kč").

### Spacing, radii, elevation and sizing

- **Spacing:** a 4 pt grid of 4, 8, 12, 16, 20, 24, 32.
  - Card padding 14–16; 12 between cards; 12 between condition rows.
  - Page gutter 16; sheet gutter 20.
- **Radii:** sm 8 (cells, small badges), md 12 (buttons, fields, chips with a 44 px target), lg 16 (cards), xl 24–26 (sheets, hero 22), full (status chips, tab pill).
- **Elevation:**
  - e1 is the card hairline plus a 1 px shadow.
  - e2 is for the FAB and toast.
  - The sheet has its own shadow plus a 52 % scrim.
  - Dark mode uses surface steps in place of shadows.
- **Sizing:**
  - `--target-min` is 44 px. Quick actions are 44 × 60.
  - Selection chips are 44 px; filter chips are 36 px visual with a 44 px hit area.
- **Motion:** 120, 200 and 320 ms with `cubic-bezier(.2,.8,.2,1)`, all inside `prefers-reduced-motion: no-preference`.

## Data-model changes (`version: 3`, migrated on read)

```ts
type Reward = {
  amount: number;            // 500
  currency: string;          // 'CZK' | 'EUR' …
  cadence: 'once' | 'perMonth' | 'perRun';  // perMonth replaces Goal.perMonth (kept for read)
  czkEstimate?: number;      // for the Kč hero when currency ≠ CZK; from the offer or the user ("≈")
  kind?: 'cash' | 'fee' | 'interest';       // label only ("fee waived", "interest")
  payoutBy?: number;         // days after the period ends, from offer terms (e.g. 15)
};

type Goal = { …existing; reward?: Reward; offerId?: string; benefit?: string /* kept as free-text note */ };

type Entry = { …existing; txId?: number; amount?: number; note?: string };  // one Log-payment = n entries with one txId

type Payout = { goalId: number; period: string /* 'YYYY-MM' or window end */; status: 'expected' | 'arrived' | 'missing'; date?: string; amount?: number };

type Data = { version: 3; accounts; goals; entries; payouts: Payout[]; settings?: { lastBackup?: string; offersSeen?: string } };
```

**Migration.** Try to parse `benefit` ("Fee waived (99 Kč)" → amount 99 CZK). When parsing fails, leave `reward` empty and show "Add reward value" on the card.

**Derived, not stored:**
- per-condition and per-goal state (the status model above);
- pace;
- at-stake and secured totals;
- earned per year (from payouts marked arrived, or else from met periods);
- the "?" state in history (no entries for the period).

**Out of scope for A:**
- versioned goal definitions. A stays with "apply from this month on", stored as an `effectiveFrom` copy of the goal, a light version of definition versioning. This is the one risky model change; it can ship last.

## Effort estimate

| Area | Size | Notes |
|---|---|---|
| Design tokens + rem type + button, chip and field family + a11y fixes (scroll-padding, labels, sr-only, focus) | M | CSS rewrite of `style.css`; low logic risk |
| IA: 3 tabs, routes, Settings → Cards & accounts, goal detail screen | M | Mostly re-composition of existing components |
| Status model + pace + urgency sort (`logic.ts`, unit-tested) | S–M | Extends `behind()` and `runStatus` |
| Goal card: reward-led layout, dot meter, pace tick, Done collapse | M | |
| Numeric reward + migration v3 + hero totals | M | Parsing old `benefit`, plus `czkEstimate` for currencies |
| Log payment sheet (fan-out, `txId` undo, date) + manifest shortcut | M | |
| Offer → goal sheet (inline account, sign-up date, sign-up to-do, `offerId`, Tracking state) | M | Reuses offer `goal` templates |
| Offers list: search, Can get, sort, effort line, collapsed changelog | M | Effort needs a per-offer `effort` summary in `promos.json`, or one derived from the goal template |
| Rewards: earned ledger, payouts, grid with "?" / partial | M | New `payouts` store |
| Editor guards (entry-loss count, "from now on") | S / M | The count is S; `effectiveFrom` is M |
| Dark-mode token pass + manifest colours | S | |

Overall about **L** (roughly 3–4 focused weeks for one developer). It can ship in three safe slices:
1. tokens, a11y and status/pace;
2. IA, goal detail and Log payment;
3. rewards, payouts and the offer flow.

## Risks and trade-offs

- **Pace can nag.** A linear pace is wrong for salary (one lump on the 10th) and for payments people batch. Mitigations:
  - a grace band (above);
  - no pace for deposit or balance conditions;
  - an optional "expected on day X" for deposits;
  - never red before the last 5 days.
- **Currency estimates.** The "≈ 1 240 Kč" for 50 € is the user's or the offer's estimate, not a live rate (the app stays offline). It is always marked "≈", and the stored value is editable.
- **Reward parsing during migration** will be imperfect. Unparsed goals still work and simply show no amount.
- **"Can get" eligibility is a heuristic** (bank name match vs the offer's audience). It must say "probably" and be easy to switch off. It must never hide a tracked offer.
- **Fan-out logging can over-count** when a payment shouldn't count for one goal (e.g. a minimum amount per payment). The per-goal checkboxes in the sheet are the escape hatch, and P10 counting-rule notes can come later.
- **The money-first tone could feel transactional** for plain to-do goals ("Pay statement in full"). Those show a neutral "No cash reward", sort after the money goals, and still count in the Done row.
- **Three tabs hide Accounts one level deeper.** That's acceptable because accounts are created inline wherever they're needed.
- **A is evolutionary.** It doesn't solve the deadlines view or desktop. Bolder directions could restructure around a timeline; A leaves room to add a fourth "Deadlines" tab later without rework.
