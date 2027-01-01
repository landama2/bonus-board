# Bonus Board: Design Spec

Date: 2026-11-28
Status: approved 2026-12-03. Built in `card_wallet/goals/`, moved to this repository on 2026-12-07.

## Goal
A small standalone PWA for tracking monthly to-dos, mainly the conditions banks set for benefits
("make 5 card payments", "spend 3 000 Kč", "receive 20 000 Kč salary") plus ordinary checkbox tasks.
Each month starts fresh; past months stay as history.

## Decisions (from the user)
- **Standalone app** in its own repository. Same stack as the Card Wallet app: Vite + React + TypeScript + vite-plugin-pwa.
- **English UI**, amounts in **Kč** (CZK, formatted `5 000 Kč`).
- **Managed list of bank cards/accounts**, defined once and reused by goals.
- **Goal types:** count of payments, minimum spend, minimum deposit, checkbox.
- **Combined goals:** one goal can hold several conditions; it is met only when **all** are met.
- **Extras:** history of past months, end-of-month reminder (in-app banner only), one-off tasks, a benefit note on each goal.

## Data model
Stored in `localStorage` as one JSON document (key `goals.data`), following the Card Wallet app's pattern.

```ts
type Account = {
  id: number;
  name: string;            // "ČSOB Visa", "Air Bank account"
  bank?: string;           // "ČSOB"
  color?: string;          // tile/chip colour
  archived?: boolean;      // hidden from pickers, kept for history
};

type ConditionKind = 'count' | 'spend' | 'deposit' | 'check';

type Condition = {
  id: number;
  kind: ConditionKind;
  accountId?: number;      // required for count/spend/deposit, optional for check
  target?: number;         // count: number of payments; spend/deposit: amount in Kč; check: none
  label?: string;          // check: "Pay credit card bill in full"
};

type Goal = {
  id: number;
  title: string;           // "ČSOB: free account fee"
  benefit?: string;        // "Account fee waived (99 Kč)"
  conditions: Condition[]; // 1..n, all must be met
  recurring: boolean;      // false = one-off, only for `month`
  month?: string;          // one-off: 'YYYY-MM'; recurring: month it started
  endMonth?: string;       // recurring goal stopped (kept for history)
  order: number;
};

// One entry per logged event, so the user can see and undo what they logged.
type Entry = {
  id: number;
  month: string;           // 'YYYY-MM'
  conditionId: number;
  value: number;           // count: 1; spend/deposit: amount; check: 1 = done
  date: string;            // 'YYYY-MM-DD', local; a past month's entry gets its last day
};

type Data = { version: 1; accounts: Account[]; goals: Goal[]; entries: Entry[] };
```

Progress is always **derived** from entries, never stored:
- `count`: number of entries in the month, compared with the target
- `spend` / `deposit`: sum of the month's amounts, compared with the target
- `check`: whether any entry exists

A goal is *active in month M* if it is recurring with `month ≤ M` and (no `endMonth` or `M < endMonth`),
or it is one-off with `month == M`. Editing a recurring goal changes it for every month, past ones
included. That is acceptable for v1; history only shows met / not met.

## Screens (hash routes)
- **`#/month` (home): the current month.**
  - Header: "November 2026 · 3 days left", plus overall progress "4 / 6 goals met".
  - One card per goal: title, benefit note, and one row per condition with a progress bar
    ("3 / 5 payments · ČSOB Visa", "2 400 / 3 000 Kč").
  - Quick actions on each condition: **+1** (count), **+ amount** (a small numeric dialog) for spend/deposit, and a **checkbox** for check.
  - Tapping a condition opens its entries for the month, where each one can be deleted to undo it.
  - Arrows ‹ › to move between months. Past months can be edited, for late logging.
- **End-of-month banner:** in the last 5 days of the month, if any goal is not met:
  "3 days left: 2 goals behind" at the top, with those goals listed first. The app icon badge (Badging API, where the browser supports it) shows the number of goals behind.
- **`#/goals`: manage goals.** Add/edit/delete; type of goal (recurring or one-off for this month); conditions editor (add a condition: pick the type, the account and the target); benefit note; drag or arrows to reorder.
- **`#/accounts`: manage bank cards/accounts.** Name, bank, colour, archive.
- **`#/history`:** a grid with goals as rows and the last 12 months as columns, showing ✓ / ✗ / – (not active). Tap a cell to open that month.
- **`#/settings`:** JSON export, and import that **replaces** everything after a confirmation (no merge in v1).

Bottom tab bar: **Month · History · Goals · Accounts** (Settings sits behind a gear icon in the header).

## Examples it must handle
| Goal | Conditions | Benefit |
|---|---|---|
| ČSOB account free | count 5 × ČSOB Visa **and** deposit 15 000 Kč → ČSOB account | Fee waived |
| Air Bank cashback | spend 3 000 Kč × Air Bank debit | Higher cashback |
| Credit card | check "Pay statement in full" (Revolut CC) | No interest |
| One-off (Nov only) | check "Cancel unused card" | – |

## Deployment
GitHub Pages, from `.github/workflows/deploy.yml`: every push to `main` runs the tests, builds with `base: './'`
and publishes `dist/` at `https://landama2.github.io/bonus-board/`. The manifest and service worker use scope `./`,
so the app installs on its own.

## Out of scope (v1)
Push notifications, sync between devices, automatic import of bank transactions, linking to the wallet app,
and per-month snapshots of goal definitions.

## Testing
Unit tests (`tsx --test`, as in `web/`) for the pure logic: active goals per month, progress per condition type,
whether a combined goal is met, the end-of-month "behind" rule, and month arithmetic. Manual check in a desktop browser.

## Answers to the open questions (2026-12-03)
1. The "behind" window is the last **5 days** of the month, today included.
2. **No** minimum amount per payment: every logged payment counts.
3. **Calendar month** is enough for now.

## Notes from implementation
- Changing a condition's type gives it a new id, so entries logged under the old type no longer count. Removing a condition, or deleting a goal, deletes its entries. *(Changed in version 3: see below.)*
- A recurring goal can be stopped after the current month (`endMonth` = next month) and resumed later; stopped and past one-off goals are listed under "Finished".
- History shows at most 12 months, never earlier than the first goal's start month.
- All `landama2.github.io` sites share one origin, and so one `localStorage`; this app's keys are prefixed `goals.`, so they don't collide with the Card Wallet's.

## Version 2 (2026-12-07): currencies, balance, schedules
Data `version: 2`. Stored data and backups of version 1 are upgraded when read (`migrate` in `src/logic.ts`):
`recurring: true/false` becomes `schedule: 'monthly'/'once'`; anything without a currency is CZK.

- **Currencies.** `Account.currencies` lists the ISO codes an account holds (missing = `['CZK']`; one account can hold
  several, e.g. Revolut). Spend, deposit and balance conditions carry their own `currency`, one of the account's.
  Amounts are logged and shown in that currency; there is no conversion. A payment in another currency is logged
  as the amount the bank charged in the condition's currency. The picker offers CZK, EUR and USD first, then every
  currency the browser knows. A currency used by a goal can't be removed from its account.
  Changing a condition's currency gives it a new id, like changing its kind.
- **Balance condition** (`kind: 'balance'`): the balance at the end of the month (or of the date range). The user logs
  the balance whenever they check it; the one logged last counts. Negative balances can be logged; the target is 0 or more.
  Average and minimum balance are not supported (possible later: they need daily readings).
- **Schedules** (`Goal.schedule`):
  - `monthly`: from `month`, until stopped (`endMonth`), or for `months` months. A fixed run may need only `required`
    of its months met ("10 of 12"); the Month card shows "Month 3 of 12 · needs 10 of 12 · 2 met so far", and says
    when the reward can no longer be reached.
  - `once`: only `month`.
  - `window`: from `start` to `end` (dates, both included), entered as a start date plus a number of days or an end
    date. Active in every month it touches; conditions add up over the whole range (the balance is the last logged).
    Behind = in its last 5 days and not met. In history the verdict shows in its last month; earlier months show "…".
    Entries logged into it are dated inside the range.
- Recurring cycles that don't follow calendar months (e.g. billing cycles) are not supported yet.

## Offers tab (2026-12-07)
Designed in Claude Design (canvas "Bonus Board – Offers page"). A fifth tab, `#/offers`, between Goals and Accounts:
- **What changed** (the latest run's `changes`, all on demand, grouped by date), **Sign up before it ends** (active offers
  closing within 30 days), filters (see "Offer filters" below), and offer cards: bank badge, headline value (CZK, or the rate for savings), title and labels
  (see "Offer label colours" below). Active offers first, then by value.
- `#/offer/<id>`: reward and deadline, who qualifies, what to do, **As a goal** with *Add as a goal*, notes, the offer's
  own history and its sources with the dates they were checked.
- *Add as a goal* opens the goal editor prefilled from the offer's `goal` template (title, reward as the benefit,
  schedule, conditions); the user picks the accounts. A window starts today.
- Goals gained `perMonth`: every month met pays out on its own (e.g. 500 Kč for each month with 10 payments), so the
  Month card says "each month pays · N met so far" instead of counting towards a required number.
- The data is `research/promos.json`, imported at build time; the app still makes no network requests.

## Version 3 (2026-12-14): goals share what is logged
Data `version: 3`. One account often carries several benefits with the same kind of condition, e.g. ČSOB: receive
15 000 Kč for a better rate, and 60 000 Kč for free Premium. Before, each condition had its own entries, so the same
salary had to be logged once per goal.

- **Entries are account activity.** An entry for a payment, spend, deposit or balance records `accountId`, `kind` and
  (for money) `currency` instead of `conditionId`. Every condition with the same account, kind and currency, in any goal,
  reads it: logging 25 000 Kč on either ČSOB card moves both bars. Checkbox entries still point at their condition.
- Kinds stay separate: a payment (+1) is not an amount spent, and logging spend does not count as a payment. Any money
  received counts for every deposit condition on the account (no salary-only distinction for now).
- Monthly and one-month goals count the entries of their month; a date-range goal counts the entries dated inside
  its range, wherever they were logged.
- A condition's entry list says which other active goals the entries also count for, since deleting one removes it
  for all of them.
- Deleting a goal or removing a condition deletes only checkbox ticks; account activity stays and keeps counting for
  other goals (and for goals added later). Deleting an account deletes everything logged on it.
- **Upgrade from version 2** (stored data and imported backups): each entry moves to its condition's account, kind and
  currency. The same thing was often logged under several goals, so per account, kind, currency, date and amount only
  as many entries are kept as the single condition with the most of them; the copies logged under other goals are
  dropped. Entries of conditions that no longer exist are dropped.

## Offer filters (2026-12-27)
- The list used to start a full phone screen down. The three counts are gone, and the calculator link and *What changed* are one line each.
- A bar that sticks to the top: Promotions / Referrals, type pills (several can be on; the same row in both views, without types
  the view has none of), and a button for the filter sheet. The sheet is a native `<dialog>`: sort, reward kind, hide offers only for one
  group, confirmed by the bank, can be a goal. Ended offers are a closed section under the list, filtered the same way.
- A type is what the person opens, so a referral has one too: `category` no longer has `referral`, there is a `referral` flag instead.
  Provider pills (Bank / Broker / Crypto) were considered; "Bank" would have covered most promotions.
- The filters live in the address (`#/offers?type=savings&hide=children`), replaced rather than pushed, so Back from an offer
  keeps them and changing them adds no Back steps. The tab bar's Offers button starts clean.
- *Sign up before it ends* is not filtered: it sits above the filters and is a warning.

## Savings calculator (2026-12-27)
`#/savings`, a sub-screen opened from a card at the top of Offers (the tab bar is full at five).
- **Inputs:** total in CZK, a period (3, 6, 12 or 24 months), and any number of combinations. Each is a list of accounts with an
  amount and a variant (conditions met or not, loyalty level, with investing), or an own rate. An account appears once per combination.
- **Maths** (`src/savings.ts`): each slice of the balance earns its tier's rate; a month earns a twelfth of the yearly rate, split by
  days when the rate changes within it. Accounts are taken as opened today. 15 % tax, withheld by the bank, unrounded.
  Interest is left out of the balance unless the user turns that on.
- **Comparison:** by net gain, only between combinations that allocate exactly the total to accounts still listed.
  A table with a column per combination and a line per account used in any of them (`accountLines`); the best value in a line is
  highlighted. One combination at a time is open for editing below it, so adding one never means scrolling past the others.
  Card payments and income needed are added up over all banks in a combination.
- **Data:** `research/savings.json`, separate from `promos.json`, whose rewards are free text. Where sources disagree or are silent,
  `notes` and `assumed` say so, and the screen shows both.
- **Storage:** `Data.savings`, optional, so the data stays `version: 3`. It is included in backups; a damaged one is dropped on import.
- **Not included:** account fees, investment returns, building savings and term deposits.
- **Find the best split** (`findBest`): the user sets the most accounts (1 to 5), card payments and income a month, and per bank
  what they can meet, or leaves it out; kept in `Plan.finder`. The result is exact for simple interest: some best split has every
  account but one at a rate limit, so those are all tried. It is added as a new combination. Own rates entered in any
  combination are considered too (`ownRates`): one per name, the last one entered further down winning; they count as needing
  no payments or income, and can be left out like a bank.
- **Checking a rate** (`src/RateInfo.tsx`): under each rate are links to the bank's own page and its rate list (`links` in
  `savings.json`), and an (i) button opens a tooltip with who confirmed the rate, when, and the sources. It opens on hover with a
  mouse and stays open after a tap or Enter; Escape or a tap elsewhere closes it. The same button is on each bank in the finder.

## Offer label colours (2026-12-27)
Each colour has one meaning, and the words always say the same, so nothing depends on colour alone. Compared in `docs/mockups/offer-labels.html`.
- **Amount: what you get.** Green cash, blue interest, violet perk (`rewardKind`). Without an amount, only the word.
- **Deadline: orange.** Filled within 7 days, outlined within 30, the same range as *Sign up before it ends* (`deadlineLevel`); grey otherwise.
- **Only for a group** (`only`): dark outline. **Confirmed / From comparison sites**: plain grey text, as green now means cash.
- Not coloured: the type, since the filter pills cover it and up to seven more hues would compete with the bank badges.

## Fixes (2026-12-28)
- **Expired offers:** an offer counts as ended once its `validUntil` has passed (`isEnded`), without waiting for the weekly update.
  An `unclear` one stays unclear, since it may have been extended.
- **Unreadable data:** when the stored data is damaged or from a newer version, the app shows only the Recovery screen (save a copy,
  restore a backup, start over). The stored data stays as it is until the user replaces it; before, the next save overwrote it.
- **Reminder banner:** counts to the deadlines of the goals that are behind (`behindText`), not always to the month's end.

## Rewards (2026-12-28)
"Met" said nothing about whether the bank paid. A goal can now have a `reward` in CZK and `payDays` (30 when empty).
- **Earned is derived, received is stored** (`src/rewards.ts`): only payments that arrived are kept, in `Data.payouts` (optional, so the
  data stays `version: 3`; damaged ones are dropped on import). "Each month met pays" and goals repeated until stopped earn one per
  month met; other goals earn one in all. Expected by = the end of the month or period + `payDays`; after that it is overdue.
- A goal with a balance condition earns its reward only when the period is over, as the balance can still drop.
- **History** starts with a Rewards panel: received this year and in total, still to come, a *Received* button per reward (the amount
  can be changed), and what has arrived. *All overdue have arrived* is for past months of a goal whose reward was entered later; those are
  dated when they were due. The Month screen shows a banner while something is overdue.
- A payment copies its goal's title and stays when the goal is deleted. From an offer, the amount is prefilled when its
  reward is one plain amount, else from `goal.reward` in the dataset; never from `rewardCzk`, which is the best case.
- **Not included:** rewards in other currencies, partial payments of one reward, and overdue rewards in the icon badge.

## Calendar reminders (2026-12-28)
The banner and the icon badge only update when the app is opened. Push needs a server, so the phone's calendar does the reminding instead:
`src/calendar.ts` writes an `.ics` file, handed over with the share sheet or as a download, for one goal (editor) or all current ones (Settings).
- One event per goal, at 9:00 local time on the day its last `BEHIND_DAYS` days begin (`BYMONTHDAY=-5` for monthly goals, ending with a fixed run).
  A date range or single month already inside its last days is reminded tomorrow; a monthly goal starts with the next month.
- It is a normal timed event with an alarm at its start; a calendar that ignores imported alarms uses its own default notification.
- The events are a copy: they fire even when the goal is met, and don't follow later edits or a stopped goal. Settings says so.

## Goals linked to offers (2026-12-28)
A goal made from an offer keeps its id (`Goal.offer`) and the date of the offer data it was made from (`offerSeen`).
- **Month card:** an *Offer terms* link, and a notice when the offer has a `changed` entry newer than `offerSeen`. Opening the offer marks it
  seen. An offer that only ended is not pointed out: it closes sign-up, which is over for someone who has the goal.
- **Offers:** a "Your goal" chip; the offer's page links to its goals, and *Add as a goal* becomes *Add again*.
- Goals from before this are recognised by the title and benefit they were given, if those are unchanged (`offerOf`). They have no
  `offerSeen`, so changes to their offers are not pointed out.
- The link is on the Month card and not in the editor, where following it would lose unsaved edits.

## Hidden offers (2026-12-28)
- `Data.offers` (optional, so still `version: 3`): `hidden`, offers hidden one by one, and `clientOf`, banks the user is with, whose offers
  with `newClients` in `promos.json` are hidden. Offers open to existing clients stay. Kept in the data, unlike the filters in the address.
- `newClients` is a field set by the research, not read from the `audience` text: "new clients" there can mean a child or a first business account.
- Hidden offers are left out of the list, its counts and *Sign up before it ends*, and sit in a closed "Hidden" section under the list.
  An offer that is already a goal is not hidden by its bank. Set in the filter sheet or on an offer's page; not guessed from the accounts,
  whose bank is free text.

## Editing entries, backup reminder, checks (2026-12-28)
- **Entries** in a condition's list open a small form in place: amount, date, note (`Entry.note`, optional). The entry's month follows its date
  (`editEntry`), so it can move to another month; a toast says so, with Undo. Deleting an entry can be undone too.
- **Backup reminder** on the current month: over `BACKUP_DAYS` (30) since the last export, or since the oldest entry when there was none.
  *Later* hides it for 7 days. Both times are kept on the device, outside the data.
- **Pull requests** run lint, tests and build. The research check is not included: it fails once an offer's end date passes, whatever the change.

## New since the last visit (2026-12-29)
- The Offers tab shows how many offers were added or changed since it was last opened. Ended and hidden offers don't count.
- `Data.offers.seen` (optional) is the date of the offer data at that visit. Missing means never: the latest update counts as new.
- Opening the tab clears the count. *New* / *Changed* chips on the cards, and "n new to you" in **What changed**, stay until the
  app is next opened, so going into an offer and back doesn't lose them.

## Banks the user left (2026-12-30)
- `#/banks` ("Your banks", from the filter sheet and an offer's page): *Never*, *I'm with it* or *I left* for each bank with offers for new clients.
  `Data.offers.left` (optional) maps a bank to the last day with an account there; a bank is never in both `left` and `clientOf`.
- `newAfter` in `promos.json` says when a former client counts as new: after so many months, or if the account closed before a date.
  Until then the offer is hidden; afterwards it is back with a *New client again* chip. Without `newAfter` it stays hidden.
- The bank's own date uses the longest wait among its offers, ended ones too, and can be added to the calendar.
