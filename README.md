# Bonus Board

A small installable web app (PWA) for monthly to-dos, mainly the conditions banks set for benefits:
"5 payments with ČSOB Visa", "spend 200 € with Revolut within 30 days", "receive 15 000 Kč salary",
"keep 50 000 Kč on the account at month end", or a plain checkbox.

Live at **https://landama2.github.io/bonus-board/**. On a phone, open it in Chrome and choose
**Add to Home screen** / **Install app**.

## What it does
- **Accounts:** the bank cards and accounts your goals are about, each holding one or more currencies
  (CZK, EUR and USD offered first, every other currency listed after them).
- **Goals:** one or more conditions that must all be met (payments, minimum spend, minimum deposit,
  balance at the end, checkbox), a note on what the goal earns you, and when it applies:
  - every month, until stopped or for a fixed number of months (optionally "10 of 12 months must be met");
  - one month only;
  - a date range, e.g. "within 30 days of signing up", where everything logged in the range adds up.
- **Month:** progress per goal; log with **+1**, **+ Kč / + €**, **= balance** or a tick. What you log on an account counts
  for every goal with the same kind of condition on it (e.g. one salary for two ČSOB benefits). Tap a condition, then an entry, to change
  its amount, date or note. In the last 5 days of the month
  (or of a date range), goals that are behind are flagged, and the installed app's icon shows how many.
- **Calendar reminders:** add one goal (when editing it) or all of them (Settings) to the phone's calendar, as an `.ics` file.
- **History:** met / missed for the last 12 months.
- **Rewards** (in History): give a goal its reward in Kč, and once the goal is met it is listed as expected, then overdue, until you mark
  it as received. Shows what arrived this year and what is still to come.
- **Offers:** the current Czech bank promotions (accounts, savings, referrals, building savings…), what changed in the
  last weekly update, and each offer's terms and sources. An offer can be added as a goal in one tap;
  the goal then links to the offer's terms and says when they change.
  The tab shows how many offers are new or changed since you last looked.
  Offers can be hidden, one by one or all those for new clients of banks you are already with.
  For a bank you left, they come back once you count as a new client again, with a calendar reminder for that day.
  The list is bundled with the app from [`research/promos.json`](research/README.md) and refreshed weekly.
- **Savings calculator** (opened from Offers): split an amount between savings accounts and compare combinations by net gain after
  tax, with balance limits, conditions and rates that change. Rates come from [`research/savings.json`](research/README.md);
  you can also enter your own. **Find the best split** works out the best combination for the number of accounts, card payments
  and income you allow, including any own rates you entered.
- **Settings:** JSON backup export and import. The Month screen asks for a new backup after 30 days.

Data stays on the device, in the browser's `localStorage` (key `goals.data`). Nothing is sent anywhere: the Offers
list ships inside the app, and only opening a source link leaves it.

## Development
```sh
npm install
npm run dev     # local dev server
npm test        # unit tests for src/ and research/
npm run research  # check research/promos.json and savings.json, regenerate research/report.md
npm run build   # production build into dist/
```

Design: [`docs/design.md`](docs/design.md). `research/` holds the weekly-updated dataset of Czech bank promotions behind
the Offers tab: see [`research/README.md`](research/README.md). Every push to `main` deploys to GitHub Pages
(`.github/workflows/deploy.yml`); pull requests are linted, tested and built (`check.yml`).
