# Promotion research

A dataset of the major bank promotions in Czechia, kept up to date by a weekly Claude Code run in this repository.
`promos.json` is bundled into the app at build time and shown on its **Offers** tab (`src/screens/Offers.tsx`):
the list, "What changed" (from `changes`), and "Add as a goal" (from each offer's `goal`). The app fetches nothing;
new data reaches it when the weekly update is merged to `main` and deployed. The checker, report and changelog stay
in the repository only.

| File | What |
|---|---|
| `promos.json` | The data: one entry per promotion (type `Promo` in `promos.ts`), and `changes`, the change log. |
| `savings.json` | Savings rates as numbers (type `SavingsAccount` in `savingsTypes.ts`), for the app's savings calculator. |
| `report.md` | Readable report, generated from `promos.json`. Don't edit by hand. |
| `CHANGELOG.md` | One section per run: what was added, changed, ended. Newest first. |
| `sources.md` | Banks, aggregators and categories to cover. |
| `savingsTypes.ts`, `savings.ts` | The shape of `savings.json`, and its checker (also run by `npm run research`). |
| `types.ts` | The data's shape, shared by the checker and the app. |
| `promos.ts` | Checks `promos.json` and writes `report.md`: `npm run research`. |

## The weekly run

This is the procedure a run follows. It is written as instructions to Claude.

1. **Read** `promos.json`, `sources.md` and the top of `CHANGELOG.md`. Note today's date.
2. **Survey.** For every bank in `sources.md`, look for current promotions in every category listed there: the bank's own
   promotion pages and terms PDFs first, then the aggregators for leads. Use web search where a page can't be fetched.
3. **Read the terms** of every promotion found: the bank's page or, better, the PDF rules. Record what a person must do
   (numbers, currencies, deadlines, "within N days of opening", "for N months", "N of M months"), who qualifies,
   when sign-up opens and closes, and the catches.
4. **Update `promos.json`:**
   - New promotion: add it with a new, stable `id`; `firstSeen`, `lastSeen` and `lastChanged` = today.
   - Still offered: set `lastSeen` = today and the sources' `checked` dates. If its terms changed, update them, set `lastChanged` = today.
   - Past `validUntil`, or no longer offered: set `status: "ended"`. Keep the entry; don't delete it.
   - `confidence: "confirmed"` only when read on the bank's own page or terms PDF; otherwise `"aggregator-only"` and say so in `notes`.
     Try to confirm every aggregator-only entry on each run.
   - `category`: what the person opens (account, savings, broker, crypto…), for referrals too. Add `referral: true` when it can
     only be had through an existing customer's invite link or code; a promo code anyone can use doesn't count.
   - `only`: set it when just one group can get the offer (`children`, `young` for students and under-30s, `seniors`, `business`).
   - `newClients: true`: only when the terms rule out the bank's existing clients; the app hides these at banks the user is with. Leave it out
     when an existing client can still get it (e.g. for their child, or a first business account), and when unsure.
   - `newAfter`: with `newClients`, when a former client counts as new: the months without an account the terms ask for (`12`), or a date
     when the account must have been closed before it. Leave it out when former clients never qualify or the terms don't say.
   - `rewardCzk`: the best case in CZK, as a plain estimate (a rate bonus: the extra interest a year at the capped amount).
     Leave it out when you'd be guessing.
   - `goal`: fill it in when the conditions map cleanly onto the app's goals (see `GoalTemplate` in `types.ts`).
     For a cash offer whose `reward` isn't one plain amount ("up to…", "1 000 Kč + 3 × 500 Kč"), set `goal.reward` to the CZK that
     meeting the goal's conditions pays: per month with `perMonth`, else once. It prefills the goal's reward.
   - Never invent a number, a date or a URL. When unsure, write `status: "unclear"` and the doubt in `notes`.
   **Then update `savings.json`** for every account in it, from the banks' rate notices first:
   - `tiers` hold the whole rate for each slice of the balance, including the slice above the last limit.
   - One `variant` per way of holding the account (conditions met or not, loyalty level, with investing). Put the one most
     people can reach first: it is the default. `payments` and `income` are the monthly card payments and CZK needed.
   - `phases` hold rates that change: `months` from opening or `until` a date. Fill in `assumed` when the sources don't
     state a rate; the app shows that text.
   - `links` are for the user to check the rate: the bank's own page (`product`) and its rate list (`rates`: sazebník, úrokový lístek).
     Prefer addresses that stay the same between editions, and check that they still open.
   - Never rename or remove an account's or variant's `id`: saved combinations refer to them.
   - Set `updated` to today only when every account was checked. Keep it consistent with the matching offer in `promos.json`.
5. **Check and render:** `npm run research`. It fails on bad data; fix and rerun until it passes.
6. **Log:** add one entry per new, changed or ended promotion at the top of `changes` in `promos.json` (newest first;
   the app's Offers page shows these), and a section at the top of `CHANGELOG.md`: `## YYYY-MM-DD`, then **New**, **Changed**, **Ended**, and
   **Couldn't check** (sources that failed, and why). Write "No changes" when nothing changed.
7. **Run `npm test`** too (it checks that every offer's `goal` makes a valid goal in the app). Then **commit** `research/` only,
   with the message `research: weekly update YYYY-MM-DD`, push the branch, and open a pull request to `main`
   (or update the open one) so the owner can merge it; merging deploys the new data to the app.
   Touch nothing outside `research/` (fixing a moved link in `sources.md` is fine).
8. Finish with a short summary: the counts, the new promotions worth acting on, and anything ending within 30 days.
