# Bonus Board redesign: principal critique of Directions A, B and C

Reviewer: principal design review, 8 Dec 2026. I read the three reviews, the three rationales and the current code (`src/`, about 2 300 lines; data model `version: 2` in `src/logic.ts`). I rendered every frame of every mockup with Playwright at DPR 1, and I ran axe (WCAG 2 A/AA) over the frames. Nothing in the repo was changed.

Frame crops (390 px wide) are in `/tmp/claude-0/s/134101730261/scratchpad/critique/`. They are named in DOM order, which is not always the order used in the rationale:

| Direction | File | Frame |
|---|---|---|
| A | `a-f1` | Now (full scroll) |
| A | `a-f2` | Log a payment |
| A | `a-f3` | Goal detail |
| A | `a-f4` | Dark / 27 Dec |
| A | `a-f5` | Offers |
| A | `a-f6` | Track this offer |
| A | `a-f7` | Rewards |
| A | `a-f8` | First run |
| B | `b-f1` | Wallet |
| B | `b-f2` | Log step 1 |
| B | `b-f3` | Log step 2 |
| B | `b-f4` | Card detail |
| B | `b-f5` | Perk detail |
| B | `b-f6` | Edit perk |
| B | `b-f7` | Offers |
| B | `b-f8` | Rewards |
| B | `b-f9` | Dark wallet |
| B | `b-f10` | First run |
| C | `c-f1` | Agenda |
| C | `c-f2` | Log |
| C | `c-f3` | Calendar |
| C | `c-f4` | Promo detail |
| C | `c-f5` | Offers |
| C | `c-f6` | Guided setup, step 2 |
| C | `c-f7` | Rewards |
| C | `c-f8` | Dark, after logging |
| C | `c-f9` | First run |

The scripts are `critique/shoot.cjs` and `critique/axe.cjs`.

Persona assumed throughout: one owner, 3–6 Czech accounts, logs by hand on a phone, and maintains the app alone.

---

## 1. Scorecard (1 = poor, 5 = excellent)

| Criterion | A Money-first | B Wallet | C Agenda | Notes |
|---|:-:|:-:|:-:|---|
| Speed of daily logging | **4** | 3 | **5** | **A:** an inline +1 / + € on each condition, plus a one-sheet Log (card → amount → Log). **B:** the tiles have no inline actions, so every log goes through a 2-step sheet (Log → kind → card → Next → amount → Log). **C:** inline quick actions on *merged* tasks plus a one-sheet Log; one +1 on "ČSOB Visa" counts for both goals. |
| "Am I on track" clarity | **5** | 3 | 4 | **A:** cards are grouped by state, lead with the reward, and carry a pace tick and "3 to go · ≈ 1 a week". **B:** grouping by bank hides per-goal state, and only about 2 tiles fit above the fold. **C:** excellent "what to do" copy, but a goal's status is spread across several tasks. |
| Set-up of a new promo | 4 | 4 | **5** | **A:** a 3-question sheet with an inline card and a "Sign up by" to-do. **B:** the best manual editor (reward field, conditions first, a versioning banner). **C:** a guided 3-step flow that also captures payout timing, keep-open date and calendar dates. |
| Offer discovery | 4 | 4 | **5** | **A:** search, "Can get", effort line. **B:** the smartest eligibility split (My banks / New to me) and a fit check. **C:** the clearest comparison (effort meter + word, per-action value, lock-in, "4 hidden (you're already a client)"). |
| Rewards / history | **4** | **4** | 3 | **A** and **B** keep a goal × month grid with "?" and near-miss states, plus "Did it arrive?". **C** has a good money chart and back-fill, but no per-goal month grid anywhere. |
| Accessibility | 4 | 4 | 3 | The token sets are nearly identical and all pass AA on text. **C** has 47 text nodes under 12 px, 5–6 px calendar markers, and a toast that covers content. **A** has 25 nodes under 12 px; **B** has 11. |
| Visual quality / polish | 4 | **5** | 4 | **B** is the most ownable look (card faces, tone bands), but it has the most placeholder bugs (§3). **A** is clean but card-heavy. **C** is calm, though its sentence cards are text-dense. |
| Data-model risk & migration (5 = low risk) | **4** | 2 | 1 | **A** adds optional fields (`reward`, `offerId`, `txId`, `payouts`) on top of `Entry`. **B** replaces `Entry` with `Txn`, adds cards and per-condition `from/until`. **C** does all of that plus `stage`, `verdicts`, `offerSaves`, and heuristic `offerId` back-matching. |
| Implementation cost, solo (5 = cheap) | **3** | 2 | 1 | A is about L (3–4 weeks, honestly estimated), and it can be sliced. B is about L+, with a rewrite of the matching engine and editor. C is L++ and adds a new Calendar tab and `.ics`. |
| Scalability (10+ goals, multi-currency, 2-bank goals, plain to-dos) | 4 | 2 | 4 | See §2. **B** is weakest: perks are nested per bank, cross-bank perks are duplicated, and to-dos go in a tile at the bottom. **A** converts other currencies with ≈ (fake precision risk). **B** and **C** show "914 Kč + 50 €" (honest, but untidy with 3 currencies). |
| **Total / 50** | **40** | **33** | **35** | |

---

## 2. Strongest idea and biggest weakness

### A: Money-first evolution

**Strongest idea: a reward-led, state-grouped home on an additive data model.**
- `a-f1` (Now) answers "am I on track" in one glance:
  - the hero "2 059 Kč at stake · 99 Kč secured";
  - sections Needs attention → On track → To check → Done;
  - each card leads with "500 Kč month 2 of 6";
  - dot meters with a pace tick that snaps between dots;
  - balance shown as a dashed "Not logged" bar with "We'll remind you on 28 Dec" rather than a failing 0 %.
- `a-f4` (dark, 27 Dec) shows the same model escalating to **At risk** ("4 payments in 5 days"). It replaces the 5-day banner without a new screen.
- All of this maps onto existing routes and `logic.ts` (`behind()`, `runStatus`). That is why A is the only direction a solo maintainer can ship in slices.
- Also strong:
  - the goal detail run strip with "Earned so far / Still possible" (`a-f3`);
  - Rewards' **4/5 near-miss** cell (`a-f7`).

**Biggest weakness: it is still goal-card-centric, so shared conditions are not merged, and it has no deadline view.**
- In `a-f1`, the ČSOB "5 card payments" row sits on the Plus Konto card. The ČSOB fee waiver, which needs the same payments, is a separate goal.
- The inline **+1** on that card logs only one condition. Only the Log sheet (`a-f2`) fans out. The double-entry problem (UX P0-5) is therefore solved only if the user remembers to use the FAB.
- Cards are about 220 px tall: `a-f1` needs 1 480 px for 5 goals. With 10+ goals, the Now screen becomes a long scroll.
- Window ends, payouts and keep-open dates have no shared home. The rationale defers them.

### B: Wallet

**Strongest idea: transaction honesty in the Log sheet, and an eligibility model that understands Czech terms.**
- `b-f3` (Log step 2) is the best logging screen of the three:
  - a count stepper ("3 payments yesterday");
  - a "This counts toward" preview with the resulting state for each perk (Plus Konto "3 of 5 · On track", fee waiver "3 of 3 · Done");
  - the honest line "No spend targets on this card. The amount is kept for your records."
- `b-f7` (Offers) correctly pushes back on a naive "banks I have" filter:
  - **My banks** holds standing perks for existing clients, with a fit check ("You already meet '3 card payments' on your RB card");
  - **New to me** holds welcome bonuses.
- `b-f6` (Edit perk) has the clearest guard against rewriting history: "Target changed: 5 → 6 payments. This applies from December. October and November keep their result."

**Biggest weakness: organising home by bank makes it slower and less scalable for this user.**
- The tiles in `b-f1` have no quick actions, so even a +1 means a 2-step sheet (`b-f2` → `b-f3`).
- Per-goal state is folded into the bank tile ("2 perks · ≈ 216 Kč interest").
- About two tiles are visible above the fold, and the raised Log button covers the third (`b-f1`, `b-f9`).
- Edge cases from the brief get worse:
  - cross-bank goals are shown on both tiles ("Shared perk · also needs Air Bank ›");
  - plain to-dos go into a To-dos tile at the very end.
- The `Txn` source-of-truth rewrite, with pinned legacy entries and card sub-entities, is a large and risky refactor for a 2 300-line app.
- The bank-tone tiles imply affiliation with the banks.

### C: Agenda

**Strongest idea: next-action sentences with merged shared conditions, and the promo lifecycle.**
- `c-f1` and `c-f8` turn the data into instructions: "Make 2 more payments with ČSOB Visa · by 31 Dec · ≈ 1 a week · protects the 99 Kč fee waiver and 500 Kč Plus Konto month".
  - This is the only direction where one inline +1 correctly feeds two goals.
  - Checkbox to-dos ("Pay the Air Bank card statement in full · Due Sat 12 Dec · Due in 4 days") are first-class.
- `c-f4` (Promo detail) and `c-f6` (Guided setup) capture what the reviews call the real money leaks:
  - "Paid by the 20th of next month";
  - "Keep open until 3 Dec 2027";
  - the "Arrived / Not yet" payout step;
  - "Terms unchanged since you started".
- `c-f5` (Offers) is the best comparison card: Effort ▮▯▯ Light · Per action ≈ 167 Kč · Sign up by 31 Dec.

**Biggest weakness: the most scope and the most data risk, for a Calendar tab this user barely needs.**
- C admits that a month has 5–10 dated events, so the `c-f3` grid is mostly empty. A deadline list or an `.ics` export would deliver the same value without a fourth tab.
- The v3 model adds `Txn`, `Payout`, `Verdict`, `stage`, `offerSaves` and `prefs`, plus heuristic offer back-matching. It is the riskiest migration of the three, on localStorage-only data.
- The whole home depends on the prioritisation logic being right. `c-f8` already introduces an "Ahead of pace" state that is not in its own status table.
- Rewards (`c-f7`) drops the per-goal month grid, so "which months did the Air Bank goal fail?" has no answer.

---

## 3. Visual bugs and inconsistencies

### A
1. **`a-f1`: the Revolut "Needs attention" chip contradicts A's own rule.**
   - At 120 / 200 € on 8 Dec in a 20 Nov–19 Dec window, the pace is about 127 €.
   - With the rationale's grace band (about 10 % of the target), the goal is On track. The chip and the rule disagree.
2. **`a-f1` hero:**
   - The legend has no entry for the green "Secured" segment.
   - The sub-line "4 bonuses running" sits over 6 goals (two are done), which is ambiguous.
3. **`a-f4`, the "3 goals met · Revolut · ČSOB × 2" row:**
   - The sixth goal, "Revolut card paid in full", disappears.
   - At-risk progress dots are filled **red**. That paints completed work as danger, against the "gentle tone" principle (P19).
4. **`a-f3` vs `a-f7`:** goal detail counts November's 500 Kč as "Earned so far". Rewards lists the same 500 Kč as "Expected by 15 Dec · Did it arrive?". Earned and waiting are conflated.
5. **`a-f3`:** "5 card payments · ČSOB Visa" wraps and leaves "Visa" alone on the second line.
6. **`a-f5`:**
   - The filter row clips the Sort chip ("S…"), so sort is effectively hidden.
   - The category chip "Accounts" clashes with the old Accounts entity name.
7. **`a-f7`:**
   - The grid shows 3 of the 6 goals.
   - The legend omits ✕ (missed), "–" (not active) and the blue current-month cell.
   - The column letters are 11 px.
8. **`a-f8`:** the "0 Kč" display is rendered pale blue on the hero gradient, with weak contrast for the largest text on the screen.
9. **`a-f1` header:** ‹ calendar › packs three targets into one pill about 64 px wide, so each target is likely under 44 px.

### B
1. **All frames:** the status bar uses the `#i-spark` icon in place of signal and wifi, so it reads as a loading spinner.
2. **`b-f5` (Perk detail):** the bank badge is an empty navy rectangle with no initials.
3. **Promo length is inconsistent:**
   - "month 3 of 3" (`b-f4`);
   - "December · Month 3 of 3" plus a "Jan–Mar 10 % back" segment (`b-f5`);
   - "3 × 500 Kč bonus" (`b-f10`).
4. **`b-f1` vs `b-f9`:** the ČSOB tile is full in light mode but collapsed to one line in dark mode, although it is not done.
5. **`b-f8`:**
   - The missed cell is a red ✕ on pink, although the rationale says "missed in grey, not red".
   - The hero says "missed 400 Kč in 2 months", but the grid shows one miss.
6. **`b-f1`, Air Bank:**
   - "Behind pace" at 0/5 on day 8. The pace is 1.3 payments, within any sensible grace band, so this nags.
   - The dot meter has no pace tick, while the Revolut bar above it does.
7. **`b-f1`, `b-f7`:** the raised Log button covers content ("Locks savings fo… n up by 31 Dec").
8. **Tab bar:**
   - It has 5 slots, with Settings as a tab, although the rationale says "gear".
   - The raised centre button breaks the even spacing.
9. **`b-f6`:**
   - "Once, within days of sign-up" is missing its N.
   - "+ Condition" sits beside bare "Balance" / "To-do" buttons, which are mixed affordances.
   - The jargon "each month met" survives.
10. **`b-f10`:**
    - The Revolut, RB and KB swatches are all near-black and indistinguishable.
    - The disabled Log button is 1.81:1.
11. **`b-f7`:** "My banks 6 · New to me 24 · All 37" leaves 7 offers unexplained.
12. **axe (mockup hygiene):**
    - `aria-label` on generic `div`s (×5);
    - `role="radio"` without `aria-checked` (×2).

### C
1. **ČSOB is badged "ČS"** (`c-f1`, `c-f2`, `c-f4`, `c-f6`, `c-f9`). In Czech banking, "ČS" means Česká spořitelna. This is a real comprehension bug.
2. **`c-f8`:**
   - The header says "Needs attention 2", but only one card is shown.
   - The toast covers the next task, which reproduces UX P2 "toast covers content".
   - The clock shows 21:14 while every other frame shows 9:41.
   - "Ahead of pace" is a state that is not in the status model.
3. **`c-f1`:** the Log payment FAB covers the first "This week" task.
4. **Data mismatch:** `c-f3` and `c-f7` have UniCredit paying 400 Kč, but UniCredit is missing from the Log card chips in `c-f2`.
5. **`c-f4`:**
   - The dots have no pace tick, though the Agenda frame says it shows one.
   - "● ✓ 15 000 Kč" shows a double status glyph.
   - The lifecycle labels are 11 px.
6. **`c-f3`:**
   - Day markers are 5–6 px dots or diamonds.
   - The orange "Needs attention" dot and the orange flag icon carry different meanings in the same colour.
   - Export is an unlabelled download icon.
7. **`c-f2`:** the "Kč" suffix is drawn as a grey button and reads as a tappable currency switcher.
8. **`c-f9`:** the "Custom…" chip is truncated.
9. **`c-f7`:**
   - The month initials (J F M A M J J A S O N D) are ambiguous.
   - There is no per-goal history.
10. **Small text:** 47 text nodes under 12 px (weekday headers at 11 px, badges at 10 px).
11. **axe:**
    - `aria-label` on `div`s (×9);
    - an unnamed `progressbar`;
    - unnamed toggle and checkbox (×2).

---

## 4. Shared foundation: ship regardless of direction

All three directions converge, nearly verbatim, on the reviews' token set and fixes. Ship these in this order. Each step is independently releasable on the current 5-tab IA.

### Step 0: current-app P0 bug fixes (about 3–5 days total; no redesign needed)
1. **Amount dialog a11y** (visual P0-1):
   - a `<label>` / `aria-labelledby` on the input;
   - `role="dialog"` on a wrapper (`alertdialog` only for confirms);
   - a visible currency suffix;
   - **inline validation that keeps the typed value** (UX P1).
2. **Focus hidden under the tab bar** (visual P0-2): `scroll-padding-bottom` / `scroll-padding-top`, tied to the tab-bar and bottom-bar heights.
3. **Silent entry loss** (UX P0-3): before saving an edit that re-types, re-currencies or removes a condition, show a confirm with the count ("This deletes 7 logged payments").
4. **"Not logged" ≠ "missed"** (UX P0-4):
   - History shows a dashed "?" with a sr-only word;
   - tapping it gives a one-tap "Mark met / Missed" back-fill;
   - fix `aria-prohibited-attr` on the cells (visual P1-2).
5. **Add-as-goal dead end** (UX P0-1): an inline "New <bank> account…" option in the account select, prefilled from the offer, so the draft is never lost.
6. **Add-as-goal confirmation** (UX P0-2):
   - store `offerId` on the goal;
   - after save, show a toast and land on the goal;
   - the offer shows "Tracking ✓".
7. **Small but cheap:**
   - one 44 px `role="checkbox"` row (visual P1-10);
   - the toast at ≥ 10 s, pausing on focus or hover, with `aria-live`;
   - Undo for untick and entry delete;
   - fix the wrong route in `shoot.cjs` (`#/goal?id=10`).

### Step 1: tokens and accessibility pass (M, CSS only)
- rem type scale (6 sizes, nothing meaningful under 12 px);
- `--control-border` at #8a909c (3.21:1);
- semantic fg/bg/fill tokens;
- an account palette kept clear of the status hues (all three use teal, olive, plum, slate, rose, indigo, sky and brown);
- **system font stack**, so there is no Google Fonts request, which keeps the privacy claim (visual P1-9);
- one button family and one chip family;
- `prefers-reduced-motion`;
- dark manifest colours.

### Step 2: pace and status logic (S–M, pure `logic.ts` with tests)
- the state chip is always an icon plus a word: Met / On track / Needs attention / At risk / Not logged;
- `pace = target × elapsed share`, with a **grace band**;
- pace only for count and spend; incoming and balance use an "expected by" date;
- urgency sort all month;
- remaining framing ("3 to go · ≈ 1 a week");
- dots for counts of 10 or fewer;
- the badge counts At risk.

### Step 3: structured reward plus `offerId` (M; additive v3 migration)
- `reward {amount, currency, cadence}`;
- parse the free-text `benefit` and keep it as a note;
- the "at stake / secured" hero.

### Step 4: IA consolidation (M)
- Month + Goals → one home with a **goal detail** sub-screen (edit from home);
- Accounts → Settings "Cards & accounts", with inline creation;
- History → Rewards.

### Step 5: transaction-first Log sheet (M)
- card, optional amount, date chips, and a "counts towards" preview with per-goal opt-out;
- a manifest `shortcuts` entry, "Log payment".

### Step 6: Offers declutter (M)
- list first;
- the changelog collapsed to "N new since you looked";
- search, sort, an eligibility filter, an effort line, Tracking state;
- an offer-first first run with templates and `navigator.storage.persist()`.

---

## 5. Recommendation

**Build Direction A as the spine, and graft on C's task language and lifecycle dates and B's logging and editing details. Do not adopt B's Wallet home or C's Calendar tab, and do not adopt the `Txn` data-model rewrite in either.**

A is the only direction whose data change is additive on top of the current `Entry`/`Condition` model, whose home answers "am I on track" best, and that a solo maintainer can ship in safe slices. Its two gaps, unmerged shared conditions and no deadlines, are exactly what C does best, and both can be added without C's data model.

### Take from each

**From A (base):**
- the 3-tab IA (Now / Offers / Rewards + gear);
- the state-grouped, reward-led Now;
- the pace tick, the dashed "Not logged" balance and the Done collapse;
- goal detail with a run strip;
- the 3-question offer sheet with an inline card;
- the Rewards grid with 4/5 and "?";
- the `Entry.txId` fan-out (n entries per log, undone together);
- the `payouts` store.

**From C:**
1. **Merge shared conditions on Now.**
   - When two active goals have the same kind on the same account, show one row with the C-style sentence: "3 more payments with ČSOB Visa · ≈ 1 a week · for fee waiver + Plus Konto".
   - Its +1 fans out with the same `txId` machinery.
   - This fixes A's biggest weakness without `Txn`.
2. **C's offer card layout** (`c-f5`): Effort meter plus word, per-action value or lock-in, "N hidden because you're a client".
3. **Lifecycle dates on the goal**, as optional fields on A's `Goal`:
   - `payoutLagDays`;
   - `keepOpenUntil`;
   - `signUpBy`.
   - Capture them in the offer sheet (from `c-f6`).
   - Show them as a short timeline on goal detail (`c-f4`).
4. **A "Coming up" list**, not a Calendar tab: a compact section at the end of Now or in Rewards, plus C's **`.ics` export** with stable UIDs (about 80 lines).
5. **Checkbox to-dos with due dates** treated as first-class rows ("Due in 4 days").

**From B:**
1. **Log sheet details** (`b-f3`):
   - the count stepper;
   - the per-goal resulting state in the preview;
   - "No spend targets on this card, amount kept".
   - Keep A's single step (no "What happened?" step).
2. **The editor versioning banner** (`b-f6`): "Target changed 5 → 6. Applies from December; Oct and Nov keep their result". Implement it with A's `effectiveFrom`.
3. **The Offers split My banks / New to me with a fit check** (`b-f7`), replacing A's single "Can get" heuristic.
4. **"Can miss 1 more"** slack on N-of-M runs (`b-f8`), and **Earned by card** as a small Rewards section.
5. **The first-run bank picker** that creates accounts in one step (`b-f10`), merged with A's offer-first start.

**Reject or defer:**
- B's bank-tone wallet tiles (affiliation risk; they slow logging);
- card sub-entities;
- `Txn` as the source of truth, with matching at read time;
- C's Calendar grid tab and `stage` state machine;
- desktop layout (later).
- Revisit `Txn` only if per-transaction editing proves necessary.

### Phased plan (one developer)

| Phase | Scope | Size |
|---|---|---|
| **1: Fix and foundation** (no IA change) | §4 Step 0 P0 fixes; tokens, a11y and the system font stack; pace and status chips with grace band, urgency sort, remaining copy and dots on the *existing* Month screen; `offerId` + Tracking state. **Exit criterion:** zero axe AA violations on all routes, and the "behind" logic is unit-tested. | **M**, about 1.5 weeks |
| **2: A's core** | v3 additive migration (`reward`, `txId`, `payouts`, `effectiveFrom`, optional `payoutLagDays/keepOpenUntil/signUpBy`), with an auto-backup of v2 before migrating; IA to Now / Offers / Rewards + goal detail; money hero; Log sheet (A frame + B preview/stepper) + manifest shortcut; **merged shared-condition rows** (C); offer sheet with inline card (A + C dates); editor guard + B's versioning banner. | **L**, about 2–2.5 weeks |
| **3: Money and discovery** | Rewards ledger: earned, waiting, "Did it arrive?", grid with "?" and 4/5, can-miss-N, earned by card. Offers: search, sort, My banks / New to me with fit check, C's effort cards (needs `effort`, `newClientsOnly` and `payoutLagDays` fields in `research/promos.json`). "Coming up" list + `.ics` export. First run: bank picker + offer-first + `persist()` + backup nudge. | **M–L**, about 2 weeks |

**Total:** about 6 weeks of focused work.
- Phase 1 alone fixes every P0 and most of the "am I on track" gap.
- Phases 2–3 can stop at any section boundary without leaving the app in a mixed state.
