# Bonus Board

A small installable web app (PWA) for monthly to-dos, mainly the conditions banks set for benefits:
"5 payments with ČSOB Visa", "spend 3 000 Kč with Air Bank", "receive 15 000 Kč salary", or a plain checkbox.

Live at **https://landama2.github.io/bonus-board/**. On a phone, open it in Chrome and choose
**Add to Home screen** / **Install app**.

## What it does
- **Accounts:** the bank cards and accounts your goals are about.
- **Goals:** one or more conditions that must all be met (payments, minimum spend, minimum deposit, checkbox),
  a note on what the goal earns you, repeating every month or for one month only.
- **Month:** progress per goal; log with **+1**, **+ Kč** or a tick. In the last 5 days of the month,
  goals that are behind are flagged, and the installed app's icon shows how many.
- **History:** met / missed for the last 12 months.
- **Settings:** JSON backup export and import.

Data stays on the device, in the browser's `localStorage` (key `goals.data`). Nothing is sent anywhere.

## Development
```sh
npm install
npm run dev     # local dev server
npm test        # unit tests for src/logic.ts
npm run build   # production build into dist/
```

Design: [`docs/design.md`](docs/design.md). Every push to `main` deploys to GitHub Pages
(`.github/workflows/deploy.yml`).
