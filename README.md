# Bonus Board

A small installable web app (PWA) for monthly to-dos, mainly the conditions banks set for benefits:
"5 payments with ČSOB Visa", "spend 200 € with Revolut within 30 days", "receive 15 000 Kč salary",
"keep 50 000 Kč on the account at month end", or a plain checkbox.

Live at **https://landama2.github.io/bonus-board/**. On a phone, open it in Chrome and choose
**Add to Home screen** / **Install app**.

## What it does
- **Goals:** one or more conditions that must all be met (payments, minimum spend, minimum deposit,
  balance at the end, checkbox), the reward it pays (an amount a month, for a run, or once), and when it applies:
  - every month, until stopped or for a fixed number of months (optionally "10 of 12 months must be met");
  - one month only;
  - a date range, e.g. "within 30 days of signing up", where everything logged in the range adds up.
  Changing a target of a recurring goal applies from the current month on; earlier months keep their result.
- **Now** (home): the money at stake this month and how much is secured (≈ Kč, or per currency), then every goal
  with its state (Met / On track / Behind pace / At risk / Open), a "where you should be today" tick, and what's left
  to do. Most urgent first. Log with **+1**, **+ Kč / + €**, **= balance** or a tick, or with **Log payment**, which
  counts one real payment for every goal on that card (also a shortcut on the installed app's icon).
  Tap a goal for its detail: every entry, the run of months, earned so far, dates and its offer.
  **Coming up** lists the next deadlines (period ends, sign-up and keep-open dates, expected payouts), and
  **Add to calendar** exports them as an `.ics` file. A first run starts from an offer, a template or your banks.
- **Offers:** the current Czech bank promotions (accounts, savings, referrals, building savings…), what changed in the
  last weekly update, and each offer's terms and sources. Search, sort, "At your banks / New to you", and an effort
  line per offer ("5 payments a month · 6 months · ≈ 100 Kč per payment"). **Track this offer** turns one into a goal in three
  questions (opened yet, which card, what it pays), with a sign-up to-do until the offer's deadline.
  The list is bundled with the app from [`research/promos.json`](research/README.md) and refreshed weekly.
- **Rewards:** earned this year (paid out, to come, missed), **Did it arrive?** for each payout that's due, earned
  by bank, and month by month: met, close misses ("4/5"), missed, and "?" for months never logged (tap to mark met).
- **Settings:** cards & accounts (each holding one or more currencies), JSON backup export and import.

Data stays on the device, in the browser's `localStorage` (key `goals.data`). Your data is never sent anywhere: the
Offers list ships inside the app, and only opening a source link leaves it. The fonts (Inter, Manrope) load from Google
Fonts, so Google sees that the app was opened (IP address and browser), never what's in it.

## Development
```sh
npm install
npm run dev     # local dev server
npm test        # unit tests for src/logic.ts and research/promos.ts
npm run research  # check research/promos.json, regenerate research/report.md
npm run build   # production build into dist/
```

Design: [`docs/design.md`](docs/design.md). `research/` holds the weekly-updated dataset of Czech bank promotions behind
the Offers tab: see [`research/README.md`](research/README.md). Every push to `main` deploys to GitHub Pages
(`.github/workflows/deploy.yml`).
