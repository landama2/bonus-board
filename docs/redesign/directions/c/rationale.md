# Direction C · Agenda: rationale

Mockup: `mockup.html` (rendered to `mockup.png`, 9 frames). Sample date: Tue 8 Dec 2026.

## 1. Concept

Bonus Board stops being a dashboard of goals and becomes a **to-do-next coach**. People open it with one question: "what do I have to do, and by when, so I don't lose money?" Home (**Agenda**) is a single prioritised list of next actions across all goals. Each action is written as a verb with what is left, a weekly pace and the money it protects, for example "Make 3 more payments with ČSOB Visa · by 31 Dec · ≈ 1 a week · protects the 99 Kč fee waiver and 500 Kč Plus Konto month". Actions are grouped by *when to act* rather than by goal.

Behind each action sits a promo with a full **lifecycle**: planned → signed up → meeting conditions → waiting for payout → received → keep open → can close. Each stage produces dated events, which feed a **Calendar** view and an `.ics` export. **Offers** becomes a discovery feed ranked by value for effort, and its "track this" flow is a three-question guided setup. **Rewards** replaces History with money: received, waiting and missed.

## 2. Information architecture

| Tab | Job | Replaces |
|---|---|---|
| **Agenda** (home) | What to do next, across all goals | Month + Goals |
| **Calendar** | Every date: month ends, promo windows, sign-up closing dates of saved offers, expected payouts, keep-open-until | new |
| **Offers** | Discover, compare, save, start tracking | Offers |
| **Rewards** | Money received, waiting and missed; back-fill unlogged months | History |
| Gear → Settings | Cards & accounts, backup, reminders/calendar export, persistent storage | Accounts tab, Settings |

Sub-screens:
- **Promo detail**, opened from any task, date, offer or reward. It holds the lifecycle, the current period, a per-goal month grid, terms and sources, Edit, and "Add dates to calendar".
- **Goal editor**: conditions first, then "how often".
- **Guided offer setup**.
- **Log sheet**.

A global **Log payment** FAB on Agenda is also a PWA manifest `shortcut`. This cuts the tab bar from five to four items and removes the Month/Goals duplication.

### Agenda grouping (pushback on the brief)
The brief's "Today / This week / Later / Done" grouping fits poorly: bank conditions rarely fall due *today*, and a payment counts whichever day you make it. Calendar buckets would leave "Today" empty and push a behind-pace goal into "Later". Instead:

1. **Needs attention**: behind pace, at risk, or a hard due date within 5 days.
2. **This week**: on-pace items whose weekly quota is still open this week, plus payouts expected this week.
3. **Later this month**: balance snapshots, end-of-month items and sign-up deadlines.
4. **Upcoming**: next-period items and keep-open dates.
5. **Done this month**: collapsed to one row.

Sort order within a group: `urgency × value`, where urgency = remaining work ÷ remaining days, relative to the goal's pace.

### Other pushbacks
- **Calendar.** The month grid is secondary. With 5–10 dated events a month, a 7×5 grid is mostly empty, so the **date list is the primary view**. The grid stays compact, with distinct marker shapes.
- **Offer ranking.** "Value per effort" must be **transparent, not a score**. Each card shows the effort level, the value per action or the lock-in, and the sign-up date, and the user can re-sort by value or deadline. A hidden score would undermine the trust that the no-affiliates stance earns.
- **Reminders.** A local-only PWA cannot reliably schedule notifications: Notification Triggers was abandoned, and Web Push needs a server. Reminders are therefore:
  - the app-icon badge (existing; it now counts "Needs attention");
  - the PWA shortcut;
  - an **`.ics` export with `VALARM`s** that the phone's calendar delivers, with stable `UID`s so re-exporting updates the events rather than duplicating them.

  No server, so the privacy promise holds.

## 3. Key screens and interactions

1. **Agenda.**
   - Hero: "At stake in December: 1 269 Kč + 50 €", a stacked meter, and done / on pace / behind counts written as words with icons.
   - Task cards show:
     - a bank badge;
     - an action sentence;
     - a "why" line with pace and value;
     - dots (counts ≤ 10) or a bar with a **pace tick**;
     - a state chip;
     - a 44 px quick action (`+1`, `+ €`, Set, a whole-row checkbox, or Arrived).
   - A condition shared by two goals on the same account (ČSOB 5 payments for the fee waiver *and* Plus Konto) is shown as **one task**.
2. **Log sheet** (`role="dialog"`, labelled field):
   - Payment / Incoming / Balance segments.
   - Card chips, an optional amount with a currency suffix, and a Today / Yesterday / Pick date control.
   - A live preview, "This payment counts towards …", before committing.
   - Invalid input shows inline and is never discarded.
3. **After logging** (shown in the dark frame):
   - The task text rewrites itself ("2 more").
   - The card pulses once (only under `prefers-reduced-motion: no-preference`).
   - An `aria-live` toast says "Counted in 2 goals". Undo stays while the toast is focused or hovered, for at least 10 s.
4. **Calendar.** Compact month grid plus a date list. Event types have their own icons: flag = condition deadline, door = sign-up closes, coins = payout, lock / unlock = keep open / can close. Export (.ics) sits in the header.
5. **Promo detail.**
   - Money split: up to / waiting / received.
   - A 5-step lifecycle bar.
   - A current-period card.
   - A vertical timeline with "Arrived / Not yet" on the payout step.
   - A "Terms unchanged since you started" check (the offer link enables "terms changed" alerts, competition P15).
   - Terms and sources.
6. **Offers.**
   - Search first.
   - Filter pills: "For me" hides new-client offers at banks you already hold, computed on-device from Accounts.
   - Ranked by value for effort.
   - Cards carry effort (a 3-bar meter **plus a word**), per-action value or lock-in, sign-up-by date, trust chip, and a **Tracking / Saved** state.
7. **Guided setup.** Three steps:
   1. "Have you opened the account? When?" sets the start date. Answering "Not yet" creates a *planned* promo, with a sign-up deadline in Agenda and Calendar.
   2. "Which account?", where a new account is created inline from the offer's bank.
   3. "What we'll track": conditions, numeric reward, payout and keep-open dates, and an "add dates to my calendar" toggle.

   Saving lands on the new promo detail with a toast.
8. **Rewards.**
   - "Received in 2026" with monthly bars (waiting is hatched, not just tinted).
   - Tiles for fees avoided, waiting and missed.
   - "Check these months": **Not logged** (dashed "?" icon) with "Mark met / Missed".
   - Waiting-on-bank and received lists.
9. **First run.** Three paths: start from an offer (primary), standing-benefit templates, restore a backup. An "Everything stays on this phone" card with Install, which also calls `navigator.storage.persist()`.

## 4. Review findings addressed

| Finding | Decision |
|---|---|
| UX P0-1 Add-as-goal dead end without accounts | Guided setup creates the account inline; the draft is never lost |
| UX P0-2 No confirmation or link after adding an offer | Goal stores `offerId`; lands on the detail with a toast; offer card shows "Tracking"; detail links to terms and sources |
| UX P0-3 Re-typing a condition silently deletes entries | Editor: confirm with a count ("This removes 7 logged payments"); entries log against an *account* (see the data model), so changing a condition no longer orphans them |
| UX P0-4 "Missed" when nothing was logged | Separate **Not logged** state and one-tap back-fill in Rewards; misses never shown in red ✗ |
| UX P0-5 Logging is per condition | Transaction-first Log sheet and PWA shortcut; merged tasks for shared conditions |
| UX P0-6 / Visual P0-3 No pace before the last 5 days | Pace model from day 1: chip, pace tick on bars, "≈ 1 a week" copy, urgency sort |
| Visual P0-1 Amount input has no name | `<label for>`, visible currency suffix, `role="dialog"` with `aria-labelledby` / `aria-modal` |
| Visual P0-2 Focus hidden under the tab bar | `scroll-padding-bottom: calc(var(--tabbar) + var(--fab) + 16px)`; the FAB sits above the tab bar and the last item gets bottom padding |
| Visual P1-1 Account colours collide with status | Separate 8-hue account palette, used only on initials badges |
| Visual P1-2 History cells unnamed | Rewards / month grid cells use an SVG icon + `.sr-only` word |
| Visual P1-3 Non-text contrast | `--control-border` 3.21:1 (light) / 3.49:1 (dark) |
| Visual P1-4 px sizes | rem type scale; tab labels may wrap or hide at large text |
| Visual P1-5 Toast / feedback | ≥ 10 s, pauses on focus, `aria-live`, success pulse under reduced-motion guard |
| Visual P1-7 Money subordinate | Money hero; the reward in every "why" line; detail headline is money |
| Visual P1-8 Chip inconsistency | Chip always holds a state word + icon; counts move to the meta line |
| Visual P1-9 Google Fonts | System font stack (no third-party request at all) |
| Visual P1-10 Duplicate checkbox stop | Whole-row `role="checkbox"`, 44 px |
| UX P1 Goals vs Month, Accounts tab | Merged into Agenda + detail; Accounts moved to Settings |
| UX P1 Offers first card ~1 000 px down | List above the fold; "What changed" becomes "3 new since you looked" in the header |
| UX P2 Reminder setting not real | Real settings: .ics export, alarm lead time, badge on/off |
| Competition P1, P2, P3, P4, P5, P6, P9, P11, P12, P13, P15, P17, P18, P19 | Remaining framing, pace tick, dots, money header, log once, done collapses, payout lifecycle, eligibility filter, effort line, sort, terms changed, shortcut, small celebration, gentle tone |

**Status is never colour alone.** Each state has a unique icon *shape* and a word:

| Icon shape | State |
|---|---|
| ✓ | Done |
| stopwatch | On pace |
| triangle | Behind pace |
| octagon | At risk |
| hourglass | Waiting on bank |
| dashed "?" | Not logged |

## 5. Design tokens

**Colour** (light / dark). Contrast was measured with the WCAG formula.

| Token | Light | Dark | Contrast |
|---|---|---|---|
| ink-900 on surface | #111318 | #eef0f4 | 17.0 / 14.8 |
| ink-700 | #3b414c | #c9cdd6 | 10.3 on white |
| ink-500 (min text) | #5b616e | #a3a9b5 | 6.21 white, 5.70 surface-0 / 7.15 |
| brand-600 | #1d4ed8 | #93b4ff | 6.70 / 8.21; on-brand text 6.70 / 8.77 |
| brand-600 on brand-50 | #eef3ff | #1c2744 | 6.03 |
| control-border (non-text) | #8a909c | #6b7280 | 3.21 / 3.49 |
| track | #d9dce3 | #3a404b | 1.37: decorative only, value always given in text |
| success fg/bg | #1e5e40 / #e7f5ee | #7fdcae / #13301f | 6.85 / 8.67 |
| warning fg/bg | #8a3c00 / #fff1e0 | #ffbf7a / #3a2410 | 6.93 / 9.02 |
| danger fg/bg | #b42318 / #fdecea | #ff9b90 / #3d1714 | 5.75 |
| info fg/bg | #1a3f9e / #e8eefc | #a9c2ff / #1c2744 | 8.03 / 8.33 |
| wait fg/bg (new) | #5b3fa8 / #f1ecfd | #c9b6ff / #2a2140 | 6.67 / 8.36 |
| neutral fg/bg | #3b414c / #eceef2 | #c9cdd6 / #2a2f38 | 8.83 / 8.44 |
| fills (bars, non-text) | success #1f9d63, warning #e07a10 | #3fbf80, #f59e3b | 3.46, 3.02 / 7.91 |

**Account palette** (white initials). All pass 4.5:1, and none sits in the semantic hues.

| Colour | Hex | Contrast | Bank in mockup |
|---|---|---|---|
| indigo | #4f46e5 | 6.29 | Revolut |
| teal | #0e7490 | 5.36 | ČSOB SS |
| plum | #9333ea | 5.38 | KB |
| slate | #475467 | 7.69 | |
| rose | #be185d | 6.04 | UniCredit |
| olive | #4d7c0f | 4.99 | Air Bank |
| sky | #0369a1 | 5.93 | ČSOB |
| brown | #92400e | 7.09 | RB |

**Type.** System stack (`system-ui, -apple-system, "Segoe UI", Roboto, …`), with tabular numerals on all amounts. Sizes are in rem: display 2 / title-1 1.5 / title-2 1.125 / body 1 / label .875 / caption .8125 / overline .75 uppercase +.06em. There is no meaningful text below 12 px.

**Spacing.** 4-pt grid: 4, 8, 12, 16, 20, 24, 32. Card padding is 14–16, the gap between cards 8, and the screen gutter 16.

**Radii.** sm 8 (badges, chips in fields) · md 12 (buttons, fields, options) · lg 16 (cards) · sheet 24 · full.

**Targets.** 44 px minimum: quick actions are 44 × ≥56, pills 36 visual inside a 44 hit area.

**Elevation.** e1 card, e2 FAB / toast, e3 sheet. In dark mode these become surface steps.

**Motion.** 120 / 200 / 320 ms, `cubic-bezier(.2,.8,.2,1)`, all inside `prefers-reduced-motion: no-preference`.

## 6. Data model changes (v3) and migration

```ts
type Reward = { amount: number; currency: string; cadence: 'once' | 'perPeriod' | 'perMonth'; cap?: number; kind?: 'cash' | 'feeWaiver' | 'rate' | 'cashback' };
type Stage = 'planned' | 'active' | 'awaitingPayout' | 'kept' | 'closable' | 'closed' | 'abandoned';

type Goal = /* v2 fields */ & {
  reward?: Reward;               // replaces free-text benefit for maths; `benefit` kept as the note
  offerId?: string;              // link to research/promos.json id
  stage: Stage;                  // lifecycle of the promo; standing benefits stay 'active'
  signUpBy?: string;             // planned: sign-up deadline (from offer.validUntil)
  signedUp?: string;             // 'YYYY-MM-DD'
  payoutLagDays?: number;        // expected payout = period end + lag (offer template, editable)
  keepOpenUntil?: string;        // clawback / minimum holding date
  validFrom?: string;            // definition versioning: edits create a new version from this month
};

type Payout = { id: number; goalId: number; period: string; expected: string; amount: number; currency: string;
                status: 'waiting' | 'received' | 'late' | 'missed'; received?: string; receivedAmount?: number };

type Verdict = { goalId: number; period: string; result: 'met' | 'missed' }; // manual back-fill for unlogged periods

// Transaction-first logging: one event per real payment, matched to conditions at read time.
type Txn = { id: number; accountId: number; kind: 'payment' | 'incoming' | 'balance' | 'check';
             amount?: number; currency?: string; date: string; conditionId?: number /* only for check */ };

type Data = { version: 3; accounts; goals; txns: Txn[]; payouts: Payout[]; verdicts: Verdict[];
              offerSaves: { offerId: string; remind: boolean }[]; prefs: { icsLeadDays: number } };
```

**Derivations.** All of these are pure functions in `logic.ts` and unit-tested.

- **Progress.**
  - Count conditions count `payment` txns on the account in the period.
  - Spend conditions sum payment amounts in the condition's currency.
  - Deposit conditions sum `incoming`.
  - Balance conditions use the last `balance` txn.

  Because entries attach to *accounts*, re-typing a condition no longer orphans the log (UX P0-3).
- **Pace.** `expected = target × elapsedShare`. The state is:
  - `onPace` if done ≥ expected − tolerance;
  - `behind` otherwise;
  - `atRisk` when the remaining work per remaining day is above a per-kind ceiling (for example more than 2 payments a day), or a run becomes unreachable.

  Balance conditions are never "behind" before the snapshot day; they appear as a "Log on 31 Dec" task.
- **Next action text and weekly pace.** `ceil(remaining ÷ weeksLeft)`.
- **Events.** These come from goals, payouts, `signUpBy`, `keepOpenUntil` and saved offers, and feed Agenda, Calendar, the badge and the `.ics` file.
- **Mark.** `met | missed | notLogged | open | span`. `notLogged` means no txns touched the period and there is no verdict.

**Migration v2 → v3** (in `migrate`, which also accepts old backups):
1. Each `Entry` becomes a `Txn` on the condition's account, with its kind mapped (`count` → payment, with no amount).
   - A spend entry becomes a payment with an amount.
   - A count and a spend entry on the same account and date are **not** merged: there is no reliable key, so the data stays conservative.
   - Check entries keep `conditionId`.
2. `benefit` is parsed for a leading amount and currency ("Fee waived (99 Kč)" → 99 CZK, "50 € cashback" → 50 EUR). If that fails, `reward` stays unset, and the detail screen shows "Add the reward value to see it in totals".
3. The stage is `active` for current goals and `closed` for finished ones, and `validFrom` is the goal's `month`.
4. Goals created from offers are matched back to an `offerId` by title or bank where unambiguous. Otherwise there is no link.
5. Past months without entries now read as **Not logged** instead of ✗. This is intended, and a one-time note explains it.

## 7. Implementation effort

| Area | Size | Notes |
|---|---|---|
| Tokens, type scale in rem, StatusChip, AccountBadge, a11y fixes (P0-1, P0-2, P1-2, P1-3, P1-10) | M | Can ship first, independent of IA |
| Data v3 + migration + tests (txns, payouts, verdicts, reward, stage) | L | The riskiest part; property tests on migrate round-trips |
| Pace model, event derivation, task generator + sorting | M | Pure logic, well testable |
| Agenda screen + quick actions + merged shared tasks | M | |
| Log sheet (transaction-first) + PWA shortcut | M | |
| Promo detail (lifecycle, payouts, terms) + editor rework and versioning | L | |
| Calendar view + `.ics` export (VEVENT + VALARM, stable UIDs) | M | No dependency; about 80 lines of generator |
| Offers feed: search, For-me filter, effort model, Tracking / Saved | M | Effort needs new `effort` fields in `promos.json` (research pipeline) |
| Guided offer setup | M | |
| Rewards (totals, back-fill) | S–M | |
| First run, persist(), backup nudge | S | |

Overall about **L+**. Suggested order: tokens and a11y → v3 data and pace → Agenda and Log → detail and setup → Calendar and .ics → Offers ranking → Rewards.

## 8. Risks and trade-offs

- **Prioritisation logic is the product.** If the sort or pace is wrong ("behind" on day 3 after a weekend), trust erodes quickly.
  - Use a tolerance band and treat the first 20 % of a period as "early".
  - Never use red before "at risk".
  - Allow a per-task "snooze to next week".
- **Losing the goal-centric overview.** Some users want "all my ČSOB stuff". Mitigations:
  - the "Done this month" row;
  - promo detail;
  - a planned "By goal" toggle on Agenda (one tap, same data).
- **Merged tasks hide nuance.** One task for two goals must still show both rewards. If their targets differ, the task shows the larger target and lists both goals.
- **Transaction-first logging cannot express bank-specific counting rules** (minimum amount, merchant category, posting date). Mitigations:
  - an optional per-condition `minAmount`;
  - counting-rule notes;
  - a per-condition `+1` as an override.
- **Effort ranking needs curated data.** `promos.json` lacks effort and payout-lag fields. Until the research pipeline adds them, derive a rough estimate from the goal template and label it "estimated".
- **.ics is a one-way snapshot.** Changes require re-export. Stable UIDs make re-import update the events, but users must do it themselves. The app shows "Calendar out of date (3 changes)".
- **The bigger data model raises migration risk** on a localStorage-only app. Mitigations:
  - auto-export a v2 backup before migrating;
  - keep the v2 reader for import;
  - request persistent storage at install.
- **Scope.** This is the largest of the directions. The a11y and token work, and the pace model, are valuable even if the IA change is staged.
