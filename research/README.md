# Promotion research

A dataset of the major bank promotions in Czechia, kept up to date by a weekly Claude Code run in this repository.
**For the owner only:** it is not part of the app. Nothing here is bundled, deployed or read by the app.

| File | What |
|---|---|
| `promos.json` | The data: one entry per promotion (type `Promo` in `promos.ts`), and `changes`, the change log. |
| `report.md` | Readable report, generated from `promos.json`. Don't edit by hand. |
| `CHANGELOG.md` | One section per run: what was added, changed, ended. Newest first. |
| `sources.md` | Banks, aggregators and categories to cover. |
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
   - `rewardCzk`: the best case in CZK, as a plain estimate (a rate bonus: the extra interest a year at the capped amount).
     Leave it out when you'd be guessing.
   - `goal`: fill it in when the conditions map cleanly onto the app's goals (see `GoalTemplate` in `promos.ts`).
   - Never invent a number, a date or a URL. When unsure, write `status: "unclear"` and the doubt in `notes`.
5. **Check and render:** `npm run research`. It fails on bad data; fix and rerun until it passes.
6. **Log:** add one entry per new, changed or ended promotion at the top of `changes` in `promos.json` (newest first;
   the app's Offers page shows these), and a section at the top of `CHANGELOG.md`: `## YYYY-MM-DD`, then **New**, **Changed**, **Ended**, and
   **Couldn't check** (sources that failed, and why). Write "No changes" when nothing changed.
7. **Commit** `research/` only, with the message `research: weekly update YYYY-MM-DD`, and push to the working branch.
   Touch nothing outside `research/` (fixing a moved link in `sources.md` is fine).
8. Finish with a short summary: the counts, the new promotions worth acting on, and anything ending within 30 days.
