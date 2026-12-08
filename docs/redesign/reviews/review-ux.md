# Bonus Board: UX audit

Reviewer: senior UX review, 8 Dec 2026. Scope: every screen and flow in `src/` at 390×844 with the sample data from `shoot.cjs`, plus an empty profile. I didn't change any repo file.

Evidence: the screenshots in `/tmp/claude-0/s/134101730261/scratchpad/shots/` and the new ones in `/tmp/claude-0/s/134101730261/scratchpad/ux/` (01–18). The scripts that drove the flows are `/tmp/claude-0/s/134101730261/scratchpad/ux.cjs` and `/tmp/claude-0/s/134101730261/scratchpad/ux2.cjs`.

Note on the original shots: `shots/goal_id_10.png` shows the Month screen, not the goal editor, because `shoot.cjs` uses the route `#/goal?id=10` and the app expects `#/goal/10`. The editor as it really looks is in `ux/07_goal_edit.png`.

---

## 0. Summary

Bonus Board is carefully built. The copy is clear and polite, logging has Undo, destructive actions ask for confirmation, Back is handled for dialogs, and the domain model (count, spend, deposit, balance and check conditions; monthly, once and window schedules; "10 of 12" runs) covers real Czech bank terms well.

The main UX problem is structural. The app is organised around the data model (Accounts → Goals → Conditions → Entries), not around what the user is trying to do:

1. Logging is per condition, not per transaction.
2. Rewards are free text, so the app can never tell you how much you have earned or have at stake.
3. Deadlines exist in three places (month end, window end, offer sign-up date) but are never brought together.
4. Two of the five tabs (Goals, Accounts) are set-up screens the user rarely needs after week one, while Month, the screen used daily, can't even open a goal to edit it.

The Offers tab is the richest part of the app, but it is a separate silo: adding an offer is the weakest flow in the app (dead end without accounts, no confirmation, no link back).

| Job to be done | Friction | Main blockers |
|---|---|---|
| 1. Log a card payment right after paying | Medium | Logging is per condition, not per transaction. No date choice. A bad amount wipes the input. Toast covers the content. |
| 2. "Am I on track this month?" | Medium–High | No pacing until the last 5 days. Free-text rewards mean no "what's at stake". "0 of 4 met" reads as failure on day 8. |
| 3. Set up a new bank promo | High | The editor is long and jargon-heavy. Changing a condition's type or currency silently drops its log. Edits rewrite history. |
| 4. Find a good new offer and add it | High | First offer card sits about 1 000 px down. No search or "for me" filter. Add-as-goal dead-ends with no accounts and gives no confirmation. |
| 5. Review history and rewards earned | High | History is just ✓/✗. "Not logged" shows as "missed". No money earned, no streaks, no run progress. |

---

## 1. Jobs to be done, walked through

### JTBD 1: Daily logging after a card payment ("I just paid 340 Kč with ČSOB Visa")

Path: open app (Month, default) → find the card for the goal that mentions ČSOB Visa → tap **+1** → toast "Payment 3 of 5 logged · Undo" (`ux/09`, `ux/12`).

Good:
- The quick action sits on the default screen: 1 tap for a count condition.
- Undo is offered in a toast, and the progress bar updates straight away.
- The numeric keypad (`inputMode=decimal`) is used, and comma decimals are accepted.

Problems:
- **P0: Logging is per condition, not per payment.** A real payment is one event that can count for several conditions: +1 payment *and* +340 Kč spend on the same card, or two goals on the same card (account-fee waiver and a cashback promo). The user has to tap each matching condition separately and remember which goals it touches. Error-prone; violates Nielsen *recognition over recall* and *efficiency*.
  - Fix: a single **"Log payment"** action (card + optional amount + date) fanned out to every active condition on that card.
- **P1: No date choice.** The entry is always dated today. In a past month it is dated the last day of that month (`entryDate` in `Month.tsx`). Users who log in batches ("I paid twice yesterday") can't record that faithfully, and a window goal clamps the date silently.
- **P1: An invalid amount throws away what was typed.** `askNumber` closes, then `notify` opens an error dialog, and the user has to tap **+ €** again and retype (`ux/10`, `ux/11`). Validate inline and keep the dialog open.
- **P1: No amount hints.** The amount dialog has no placeholder, no currency suffix and no remaining amount ("80 € still to go"). "Amount spent with Revolut (EUR)" is fine, but a hint makes the target visible at the moment of entry.
- **P2: The toast sits over the content for 6 s** (`ux/12`, `ux/14`), covering the next condition's button. It also persists across navigation and covers the past-month screen.
- **P2: The quick-action glyphs are cryptic.** "+ Kč" and "= Kč" are compact, but **= Kč** ("set balance") is hard to guess. A label like "Set balance" or a two-line button would help.
- **P2: Some actions have no Undo or confirmation.** Unticking a checkbox deletes its entries with no Undo (`toggle`), and the trash icon on an entry deletes immediately. That's inconsistent with the +1 Undo pattern.
- **P2: Every entry reads "1 payment".** The expanded entry list (`ux/12`) has no amount or merchant, so the user can't tell which payment was which, for example to dedupe.
- **P2: The flow is in-app only.** There's no PWA shortcut (manifest `shortcuts`), no share target and no notification action, so it takes several taps from the moment of payment.

### JTBD 2: "Am I on track this month?"

Path: open Month. Summary line "0 of 4 goals met · 24 days left", one card per goal with bars and status chips (`shots/month.png`).

Good:
- A clear per-condition progress bar and text ("2 / 5", "120 € / 200 €").
- The window goal shows "20 Nov – 19 Dec 2026 · 12 days left".
- The fixed-run line "Month 3 of 12 · needs 10 of 12 · 0 met so far" is excellent, rare information.
- Behind goals are sorted first in the reminder window.

Problems:
- **P0: Nothing warns about pace until the last 5 days.** "Behind" only exists in the final 5 days (`behind()` in `logic.ts`). On 8 Dec a goal needing 15 000 Kč salary plus a 50 000 Kč balance shows "Open", the same neutral grey as a goal that is nearly done. Users need a pace or "needs attention" signal earlier ("3 payments left, about 1 a week").
- **P1: The headline is framed negatively.** "0 of 4 goals met" in week 2 reads as failure. A better headline: "2 done, 2 in progress, 1 needs attention", or the value at stake ("1 500 Kč of rewards at stake this month").
- **P1: Value at stake can't be shown.** `benefit` is free text ("Fee waived (99 Kč)", "4 % interest"), so the app can't total it. Offers *do* carry `rewardCzk`, but it is thrown away when an offer becomes a goal.
- **P1: Status chip wording is unclear.** "Open", "1 of 2", "Behind" and "Met" mix condition counts with states. "Open" is ambiguous (open as in pending? open to tap?). The "1 of 2" chip on a two-condition goal means *conditions*, which competes with the "Month 3 of 12" line meaning *months*.
- **P1: Balance conditions look 0 % done until logged.** "No balance logged yet" plus an empty bar implies failure even if the account already holds 80 000 Kč. In past months the condition becomes "missed" (see JTBD 5). Suggest a "Remind me to check the balance on the 28th" nudge and a neutral "not checked yet" state.
- **P1: Goals can't be opened from Month.** Tapping a goal title does nothing (verified: URL stays `#/month`). To fix a target, the user has to switch to the Goals tab and find it again. Violates *user control* and *match between system and real world*.
- **P2: Past months look almost the same as the current one.** Only the summary line changes ("· Back to this month", `ux/14`), and that line is lost as soon as the user scrolls. Users can log into the wrong month by accident. A tinted header or a sticky "Viewing November" banner would help.
- **P2: Month navigation is unbounded.** It goes into empty future months with no hint, and the ‹ › targets are 36 px.
- **P2: No overview of all deadlines.** The Revolut window, the Air Bank run end and the offer sign-up dates live in different places. There's no single "upcoming deadlines" list.

### JTBD 3: Setting up a new bank promo by hand

Path: Month "Add a goal" or Goals FAB → editor (`ux/07`, `ux/08`).

Good:
- The editor is powerful: multi-condition goals, three schedules, "N of M months" and per-month payouts.
- Live hints ("8 Dec 2026 – 7 Apr 2027. Everything logged in this period counts together.") are very good feedback.
- Validation messages are human.

Problems:
- **P0: Changing a condition's type or currency silently destroys its log.** It gets a new id (`renew` in `GoalEdit.tsx`), and on save every entry of a removed or re-typed condition is deleted, with no warning or count ("This will delete 7 logged payments"). Deleting a goal *is* confirmed; this equally destructive path is not. Violates *error prevention*.
- **P0: Edits rewrite history.** Editing a recurring goal changes every past month (documented in `design.md` as acceptable for v1). Raising a target from 5 to 10 payments silently flips past ✓ to ✗ in History. The user isn't told. At least warn ("Applies to past months too") or version goals from the edit month on.
- **P1: You can't create an account from inside the goal editor.** The "Add one" link in the warning banner navigates away and the draft is lost.
- **P1: The editor is long and front-loads hard decisions.** The schedule ("When", then a second segmented control, a checkbox and two number fields) comes *before* the conditions, though the bank's terms usually read "do X … for N months". On 390 px it is 2+ screens of controls.
  - Consider progressive disclosure: name → conditions → "How often?" with plain presets ("Every month", "Every month for a promo period", "Once within N days of sign-up").
- **P1: Some wording is jargon.**
  - "Each month met pays on its own (e.g. 500 Kč…)" is hard to parse.
  - "Must be met (optional)" with placeholder "all 3" is ambiguous.
  - "Deposit" (the kind label) vs "Receive at least" (the field) vs "Minimum incoming amount" (tooltip) are three names for one concept. Czech banks say *příchozí platba*/*mzda*; "Incoming payment" is clearer.
  - "Balance" vs "Balance at least X at the end" is fine, but average or minimum balance (very common in CZ terms) is unsupported and not mentioned.
- **P1: No templates.** Typical CZ conditions (N card payments, salary ≥ X, balance ≥ X, "use mobile app/login") could be one tap. Today Offers has templates but manual creation doesn't.
- **P2: The default draft is "5 payments" on the first account.** It's a reasonable guess but easy to save by accident with a wrong card.
- **P2: Kind pills look like toggle chips** and wrap to two rows (`ux/07`). A segmented control or a select would read as "choose one".
- **P2: Stop and delete are separated from the save model.** "Stop after this month" saves immediately and navigates away, discarding unsaved edits made above it.
- **P2: Reordering exists only on the Goals tab**, with up/down arrows. It's fine but low value. Order could follow urgency automatically.

### JTBD 4: Finding a good new offer and adding it as a goal

Path: Offers tab → scroll → offer detail → "Add as a goal" → editor → Save (`shots/offers.png`, `ux/04`, `ux/05`, `ux/06`, `ux/16`, `ux/18`).

Good:
- Content quality is high: trust chips ("Confirmed by the bank" / "From comparison sites"), sources with check dates, "What to do" steps, and an honest Note section.
- "Sign up before it ends" is the right idea, and Referrals are split off sensibly.

Problems:
- **P0: Add-as-goal dead-ends for new users.** With no accounts, the prefilled editor shows "Choose…" with no options. Save fails with "Pick an account for each condition", and the only escape ("Add one") discards the prefilled draft (`ux/06`). Offers is the most likely first-run entry point for this audience, so this is the most important first-run flow, and it breaks.
  - Fix: inline "New account…" option in the select, prefilled with the offer's bank.
- **P0: Saving gives no confirmation, and the offer forgets it was added.** Save calls `leave('/goals')`, which is `history.back()`, so the user lands back on the offer detail mid-scroll with the **Add as a goal** button still showing (verified: URL `#/offer/csobss-bonus-…` after save, `ux/16`). There's no toast, no "You're tracking this" state and no link to the new goal, which invites duplicates. The goal doesn't store the offer id either, so goal → terms → sources is impossible later.
- **P1: The first offer card starts about 1 030 px down** (`ux/18`), under the counters and a five-item "What changed" feed. The page is about 6 600 px for 37 offers. "What changed" is useful to returning users but should collapse to one line ("5 new since 7 Dec ›").
- **P1: No personalisation or decision support.**
  - No search, no sort (value, deadline, effort), and no "banks I already use" or "I'm eligible" filter.
  - No effort estimate: "8 000 Kč" headline for a 6-year building-savings lock-in sits next to "500 Kč for 5 payments".
  - The headline compares unlike things: "up to" Kč, % rates and "50 %" fee discounts share one ranked list (`byValue`).
- **P1: The prefilled goal is weak.**
  - The title is long and truncated ("ČSOB Stavební spořitelna: Stavební spoření (Fokus, …").
  - The benefit is cryptic ("6 × up to 1 000 Kč + 2 000 Kč"), and the tracked condition only maps one part of the reward.
  - The start date defaults to *today*, not the sign-up date. The label says "e.g. the day you signed up", but nothing prompts the user to check it.
  - The window is shown as "Until a date" although the offer said "Within 120 days".
  - The *sign-up step itself* ("sign by 31 Dec") isn't turned into a goal or reminder, though it is the deadline that matters most.
- **P1: The counter tiles look tappable but aren't.** "12 end this month" and "19 confirmed" are plain `div`s; users will tap them expecting a filter.
- **P2: The bundled data can go stale silently.** "Updated 7 Dec 2026" is good. Once the installed PWA is a few weeks old, offers can be outdated with no warning ("Data is 5 weeks old, update the app").
- **P2: Bank badges are coloured initials** ("ČS", "AB", "R") that partly mimic brand colours. Fine, but the colours collide with user account colours (the same palette), which blurs "my account" vs "an offer".

### JTBD 5: Reviewing history and rewards earned

Path: History tab (`shots/history.png`).

Good:
- A compact grid, legend, per-month "Met" totals, and month headers that link back to Month.

Problems:
- **P0: History says "missed" when nothing was logged.** If the user simply didn't log, History shows a red ✗, the same as a real miss. In the sample, "Pay credit card in full" shows ✗ for Sep and Oct and "Air Bank savings rate" ✗ for Oct and Nov. The app can't know the result, and users will distrust the screen or feel nagged. Distinguish "not logged" (grey "?") from "missed", and offer a one-tap "mark as met" for past months.
- **P1: No money view.** There's no "Earned this year", no per-goal "earned 3× 99 Kč" and no "lost by missing". For a bonus-hunting app, "how much has this saved or earned me" is the core motivation and retention hook.
- **P1: Run and window progress isn't reflected.** "Air Bank 10 of 12" shows only individual months. "Can't reach the reward any more" (computed in `runStatus`) is only on the Month card. The Revolut window shows "…" in November, which is cryptic.
- **P2: Cells aren't tappable**, only the month headers, though the legend says "Tap a month". Tapping a cell should open that goal in that month.
- **P2: Month labels are inconsistent.** "Sept" (en-GB) vs "Sep", and the year shows only under Dec ("26"). The 12-column table scrolls horizontally on phones with no visual cue.
- **P2: Empty state** ("Nothing yet…", `ux/03`) is fine but has no call to action.

---

## 2. Information architecture and navigation

Current tabs: **Month · History · Goals · Offers · Accounts**, with Settings behind a gear (`Shell.tsx`).

| Tab | Frequency of use | Verdict |
|---|---|---|
| Month | Daily or weekly | Core. Keep as home. |
| History | Monthly | Useful, but thin. Could merge into a "Progress/Rewards" view. |
| Goals | Rare (set-up, edits) | Largely redundant with Month (same goals, plus reorder, edit and "Finished"). |
| Offers | Weekly | A distinct job (discovery). Keep. |
| Accounts | Rare (set-up only) | A primary tab for a supporting entity. Demote. |

Findings:
- **P1: Goals vs Month confusion.** Both list the same goals. Month is "this month's status", Goals is "definitions". Most users don't think in that split ("where do I change my ČSOB goal?"). Month can *add* a goal but not *edit* one, and Goals can edit but shows no status. Merge them: Month (or "Now") shows goals with status, and tapping a card opens its detail and edit. Finished and stopped goals become a filter or section.
- **P1: Accounts as a tab overweights set-up.** Accounts exist only to be referenced by conditions (name, bank, colour, currencies). Move them to Settings → "Cards & accounts", and allow inline creation from the goal editor and from Add-as-goal.
- **P1: The order "Goals · Offers · Accounts" mixes set-up and discovery.** Offers sits between two set-up tabs. The design doc still says four tabs (Month · History · Goals · Accounts). Offers was added later, and the CSS first declares `repeat(4, …)` then overrides it to 5 columns (`style.css` lines 72 and 186), a sign of IA drift.
- **Proposed structure (3–4 tabs):** **Now** (this month or period, plus deadlines) · **Offers** · **Rewards** (history and earnings) · and a gear for Settings (accounts, backup, reminders). Goal detail and edit is a sub-screen reached from Now and Rewards. If four tabs are wanted, add **Deadlines/Calendar** as a distinct "what's coming" view.
- **P2: The Settings gear is on every tab top bar** but is the only route to Backup, which matters a lot for a localStorage-only app (see §4).
- **P2: Wayfinding after sub-screens is inconsistent.** Some saves go `history.back()` and some navigate (`go('/goals')` after delete), so the user lands in different places for similar actions.

---

## 3. Terminology

| Term in app | Problem | Suggestion |
|---|---|---|
| Goal | Users think in "bonus", "promo", "benefit", "condition". "Goal" sounds like self-set fitness goals. | "Bonus" / "Perk", or keep "Goal" but say "Bank goal" consistently. |
| Month (tab) | A time unit, not a place; "Month" plus a month name in the header repeats itself. | "Now" / "This month" / "Today". |
| Deposit / Receive / Minimum incoming amount | Three names for one kind; "deposit" in banking often means a savings deposit (*vklad*). | "Incoming payment (e.g. salary)". |
| Open / Behind / Met / 1 of 2 | Mixed axes (state vs condition count). | "In progress", "Needs attention", "Done", plus a separate "1 of 2 conditions" line. |
| = Kč | Cryptic. | "Set balance". |
| Each month met pays on its own | Jargon. | "Reward paid every month you qualify". |
| Window / date range / period | The UI says "Date range" and "period" interchangeably. | Pick one ("Promo period"). |
| Accounts tab containing cards | "Accounts" holds cards too (ČSOB Visa). | "Cards & accounts" (the editor already uses this). |

---

## 4. Onboarding, empty states and trust

- **P1: First run ignores Offers.** The Month empty state (`ux/01`) gives a good three-step intro but only offers "Add a card or account". The most motivating entry, "Pick a promo you're doing", leads straight into the add-as-goal dead end (§1, JTBD 4).
- **P1: Goals' empty text points at the wrong control.** "No goals yet. Tap + to add one." (`ux/02`), but on first run the + leads to an editor that warns "Add a card or account first". There's no guided order.
- **P1: Data-loss risk isn't surfaced.** Everything is in `localStorage` on a shared `github.io` origin. Browsers can evict storage, especially iOS Safari for non-installed sites, and clearing site data wipes everything. Settings says "Never exported", but nothing nudges the user. Suggest asking `navigator.storage.persist()` and a gentle monthly "Back up?" prompt after N entries.
- **P2: Reminders are banner-only, and only in the last 5 days.** There's no setting to change the window, no per-goal reminder, and no notification. The Settings "Reminder" panel is informational only, so it looks like a setting but isn't one. Web Push or Notification Triggers on Android, or at least an `.ics` export of deadlines into the calendar, would help users who don't open the app.

---

## 5. Nielsen heuristics: compact scorecard

| Heuristic | Score (1–5) | Notes |
|---|---|---|
| Visibility of system status | 3 | Good bars and toasts. No pace, no value at stake, past-month mode is subtle, and no confirmation after add-from-offer. |
| Match with the real world | 3 | Good CZ bank vocabulary in offers. Logging model (per condition) ≠ real world (per payment). Deposit/Goal wording. |
| User control and freedom | 3 | Undo on add. No Undo on uncheck or entry delete. No edit from Month. Drafts lost on "Add account". |
| Consistency and standards | 3 | Mixed post-save destinations. Chips mix meanings. 4- vs 5-column tab CSS. |
| Error prevention | 2 | Silent loss of entries on type or currency change. Retroactive edits. "Not logged" = "missed". |
| Recognition rather than recall | 3 | The user must remember which goals a card touches. |
| Flexibility and efficiency | 2 | No shortcuts, templates, batch or dated logging. |
| Aesthetic and minimalist design | 4 | Clean, calm visuals. The Offers page is overloaded above the fold. |
| Help users recover from errors | 3 | Clear messages, but an invalid amount loses the input. |
| Help and documentation | 3 | Good inline hints; no explanation of the "behind" rule outside Settings. |

---

## 6. Missing capabilities (by value)

1. **Structured reward value per goal** (amount, currency, payout frequency, perhaps "paid on") → "earned this year", "at stake this month", "lost by missing". Offers already have `rewardCzk`, so carry it over.
2. **Deadlines view** across goals: window ends, run ends, offer sign-up dates, "balance must be ≥ X on the 31st", plus calendar export and notifications.
3. **Pace / "needs attention" logic** from day 1, not only the last 5 days.
4. **Transaction-first logging** (one payment → all matching conditions), with date and optional amount, and a PWA shortcut "Log payment".
5. **Goal ↔ offer link**: "You're tracking this", terms and sources inside the goal, and "this offer changed" alerts on the weekly update.
6. **"Not logged" vs "missed"** in history, with quick retroactive confirmation.
7. **Average / minimum balance** and billing-cycle schedules (already noted as unsupported). They're common in CZ terms, so at least explain the limitation in the editor.
8. **Backup safety**: persistent storage request and export reminders. Optionally an encrypted sync later.

---

## 7. Prioritised findings

### P0 (breaks a core job or loses or misreports data)
1. **Add-as-goal dead-ends** with no accounts. The draft is lost when the user goes to add one (§1, JTBD 4).
2. **No confirmation or state after adding an offer.** The user returns to the offer with "Add as a goal" still active, which invites duplicates. The goal doesn't remember the offer (§1, JTBD 4).
3. **Changing a condition's type or currency, or removing a condition, silently deletes its logged entries** (§1, JTBD 3).
4. **History shows ✗ "missed" for months where nothing was logged**, conflating no data with failure (§1, JTBD 5).
5. **Logging is per condition, not per payment.** One payment has to be logged several times and remembered across goals (§1, JTBD 1).
6. **No progress-vs-pace signal before the last 5 days.** "Open" hides at-risk goals for 25 days (§1, JTBD 2).

### P1
- Can't open or edit a goal from Month. Goals and Month duplicate each other (§2).
- Accounts as a primary tab; no inline account creation (§2, §1 JTBD 3).
- Edits silently rewrite past months (§1, JTBD 3).
- No reward value or earned totals anywhere (§1 JTBD 2 and 5, §6).
- Offers: first card about 1 000 px down; no search, sort or personal filter; non-tappable stat tiles (§1, JTBD 4).
- Prefilled offer goal: long title, cryptic benefit, start date = today, sign-up deadline not tracked (§1, JTBD 4).
- An invalid amount loses the input; no date choice when logging (§1, JTBD 1).
- Balance conditions read as failing until logged (§1, JTBD 2).
- Goal editor: schedule before conditions; jargon ("each month met pays on its own", "Deposit") (§1 JTBD 3, §3).
- Negative month headline "0 of 4 goals met" (§1, JTBD 2).
- First run doesn't use Offers as an entry point; data-loss risk isn't surfaced (§4).

### P2
- The toast covers content and persists across screens; no Undo for uncheck or entry delete.
- The "= Kč" glyph; kind pills styled as toggles.
- Past-month mode is easy to miss; unbounded month navigation; small arrows.
- History: cells not tappable, "Sept"/year labels, "…" cryptic, horizontal scroll not signalled.
- "Stop after this month" discards unsaved edits; post-save destinations are inconsistent.
- Offers data staleness warning; badge colours collide with account colours.
- The Reminder "setting" isn't configurable.
- `shoot.cjs` uses the wrong goal-editor route (`#/goal?id=10`), so its `goal_id_10.png` is a Month screenshot.

---

## 8. Strategic recommendations for a redesign

1. **Reorganise around three jobs: Now, Discover, Rewards.** Replace the five tabs with **Now** (this month and active periods, sorted by urgency), **Offers**, **Rewards** (history plus earnings), and Settings (cards and accounts, backup, reminders). Goal detail and edit is a sub-screen opened by tapping any goal card. That removes the Goals/Month duplication and demotes Accounts.
2. **Make logging transaction-first.** A persistent "Log payment" button on Now (and as a PWA shortcut) asks for card, amount (optional) and date (default today) in one sheet. The entry then counts towards every active condition on that card: payment counts, spend sums and windows. Keep per-condition +1 as a fast path. Validate inline, never discard input.
3. **Give rewards a value and show the money.** Store a structured reward (amount, currency, cadence) on each goal, prefilled from offers' `rewardCzk`. Headline Now with "At stake this month" and Rewards with "Earned in 2026 / missed". This is the app's emotional core and its retention hook.
4. **Replace the 5-day "behind" rule with pacing plus one deadline timeline.** Each goal gets a state: on track, needs attention or at risk, computed from remaining work vs remaining days, including run reachability. A unified deadline list (month ends, window ends, run ends, offer sign-up dates, "check balance on the 28th") feeds the badge, optional notifications and an `.ics` export.
5. **Turn Add-as-goal into a guided, linked flow.**
   - A bottom sheet: "Did you already sign up? When?" sets the start date.
   - "Which card or account?" offers "New ČSOB account" prefilled, created inline.
   - Short title, structured reward, and an optional "Sign up by 31 Dec" checklist item.
   - On save, show a toast and land on the new goal.
   - Offers then show "Tracking ✓", and goals link back to terms and sources, with alerts when the weekly update changes or ends that offer.
6. **Protect the user's data and history.**
   - Warn with counts before any edit that drops entries.
   - Version goal definitions from the edit month (or ask "From now on / Also past months").
   - Show "not logged" separately from "missed", with quick back-fill.
   - Request persistent storage and nudge backups.
7. **Simplify the goal editor with plain language and templates.**
   - Conditions first, then "How often?" presets written like bank terms.
   - Templates for common CZ conditions (N card payments, salary ≥ X, balance ≥ X, app login).
   - One name per concept ("Incoming payment", "Promo period", "Done / In progress / Needs attention").
8. **Declutter Offers for decision-making.**
   - Lead with the list: collapse "What changed" to a one-line summary and make the stat tiles filters.
   - Add search and a sort (value, deadline, effort).
   - Add a "My banks" or eligibility filter.
   - Show effort or lock-in next to the headline value, so "8 000 Kč over 6 years" isn't ranked like "500 Kč for 5 payments".
