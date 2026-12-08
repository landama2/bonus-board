# Bonus Board redesign review (8 Dec 2026)

Design review only: no app code was changed. Summary page (also published as an artifact): `page/index.html`.

## Process
1. Three independent reviews of the current app: `reviews/review-ux.md` (UX audit, P0–P2), `reviews/review-competition.md`
   (competitors + pattern library), `reviews/review-visual.md` (visual design + accessibility, axe-core).
2. Three designers, each given one direction and all three reviews: `directions/{a,b,c}/` with `mockup.html`
   (open in a browser), `mockup.webp` (rendered) and `rationale.md`.
   - **A · Money-first evolution**: same goals model, rebuilt around money at stake and pace. Tabs Now · Offers · Rewards.
   - **B · Wallet**: home is card tiles per bank; transaction-based logging; perks attached to cards.
   - **C · Agenda**: prioritised next-action list, calendar of deadlines, full promo lifecycle.
3. Principal critique scoring all three: `critique.md`. Totals: **A 40/50**, C 35/50, B 33/50.

## Recommendation (from critique.md)
Build on A and keep the current entries model (additive fields only). Take from C: merged shared-condition rows, offer
cards with effort/value-per-action, payout and keep-open dates, an "Upcoming" list with .ics export (no Calendar tab).
Take from B: Log preview with payment-count stepper, "My banks / New to me" offers split, "applies from this month" edit
banner, first-run bank picker. About 6 developer-weeks in 3 phases:
- Phase 1 (~1.5 wk): current-app P0 fixes, tokens + accessibility, self-hosted fonts, pace on the existing Month screen.
- Phase 2 (~2.5 wk): additive data migration (reward value, offerId, payouts), Now/Offers/Rewards nav + goal detail,
  Log sheet, merged rows, offer → goal sheet.
- Phase 3 (~2 wk): Rewards ledger with "Did it arrive?", eligibility/effort in Offers, Upcoming + .ics, first run.

## Current-app P0s to fix regardless of direction
"Add as a goal" dead-ends with no accounts; editing a condition silently deletes its entries; History shows "not
logged" as "missed"; amount dialog input has no label; keyboard focus hidden under the tab bar; no confirmation or offer
link after saving a goal from an offer. Also: fonts load from Google despite the README's privacy claim.

## Open decisions for the owner
1. Direction: hybrid (recommended), plain A, B or C.
2. Start Phase 1 now?
3. Multi-currency totals: one "≈ Kč" total, or "914 Kč + 50 €"?

## Screenshots
`screenshots/current` (app as of this review), `screenshots/ux`, `screenshots/visual` (+ `axe-results.json`),
`screenshots/critique` (per-frame crops a-f1…c-f9). Converted to WebP. Paths in the reports that point to
`/tmp/.../scratchpad/<dir>/x.png` map to `screenshots/<dir>/x.webp` here; `design-<x>/` maps to `directions/<x>/`.
