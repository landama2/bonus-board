# Bonus Board: competitive and adjacent-product review

Date: 2026-12-08. Scope: products that track bank/card bonus conditions, bank apps' own benefit-progress UIs, habit/goal
trackers known for progress UX, and offer aggregators (Czech and international). Bonus Board's screens were reviewed
from `README.md`, `docs/design.md`, `research/promos.json` and the screenshots in `scratchpad/shots/`.

> **Method and limits.** Web search was available; page fetching was blocked by the sandbox network for
> apps.apple.com, nerdwallet.com, doctorofcredit.com and joinkudos.com, so most product details come from search
> snippets, app-store listing text quoted in search results, help-centre pages and reviews. I could not see any
> screenshots of competitor UIs. Where I describe a UI from general product knowledge rather than a source found
> today, it is marked *(from product knowledge, not re-verified)*. Vendor listings are self-descriptions; several
> review sites earn affiliate commissions.

---

## 1. Where Bonus Board sits

| Axis | Bonus Board today |
|---|---|
| Data entry | Manual logging per condition (+1, + Kč, = balance, tick) |
| Privacy | Local-only, no bank link, no account, JSON backup |
| Condition model | count / spend / deposit / end balance / check; AND-combined; monthly, once, date window; "N of M months"; per-month payout |
| Urgency | Last-5-days "behind" banner + app-icon badge |
| Offers | 50 curated Czech promos, weekly refresh, change log, trust chip, sources, one-tap "Add as a goal" |
| History | 12-month ✓/✗/• grid |

**Nobody else combines a curated Czech offer feed with a condition tracker.** Czech banks publish conditions only in
PDFs and price lists; Czech comparison sites list offers but do not track them; US trackers track but are
US-centric and mostly credit-card-focused. The niche is real and empty.

---

## 2. Bank-bonus and churning trackers

### Bank Bonus: Tracker & Rewards (iOS, 2026)
- **Does well:** 11 built-in requirement types (direct deposits, minimum balances, debit transactions, bill pays…)
  plus custom; **logged activity is automatically linked to the right requirements**; **tiered bonuses** ("$300 for
  $3k, $350 for $6k, $450 for $8k": shows which payout level you are on); requirement deadlines shown in each row;
  **"Sort by upcoming date"**; computes your next eligible sign-up date from bank rules. Freemium: 3 accounts free.
- **Steal:** log an event once and let it feed every matching condition; tiers; deadline-sorted list; eligibility
  ("you can get this bonus again from…").
- **Avoid:** account-count paywall.

### BonusLedger (iOS/iPad/Mac)
- **Does well:** explicitly **no account linking, data stays on device**, optional iCloud sync; tracks direct
  deposits, balance holds, debit transactions; **stores the bonus terms and statements** (encrypted, Face ID);
  CSV export and PDF reports; one-time purchase.
- **Steal:** attach the terms/screenshot to a goal (proof when the bank doesn't pay); "report" export.
- Validates Bonus Board's privacy stance: the local-only position is a selling point other apps advertise.

### BonusQuest (iOS)
- **Does well:** separates sign-up, referral and portal bonuses; **"Fee mitigation: account for monthly service fees
  to calculate your true profit from each offer"**; gamified; data on device.
- **Steal:** net value = reward − fees you'll pay while meeting the conditions.

### Cash Track for Bank Bonuses (iOS)
- Simple task list per bonus with **reminders**, iCloud backup. Shows the baseline need: "what do I have to do, by when".

### MaxRewards
- Sign-up / retention bonus tracker fed by synced transactions; user can **edit start date, duration, bonus amount,
  spend amount** and is told to verify against the bank. Covers retention offers too. Tracker is on paid tiers
  (Gold ~$9/month per NextCard).
- **Steal:** retention offers are a goal type too ("keep the card, spend X in 3 months"); editable window start.
- **Avoid:** paywalling the core progress view; reliance on bank sync (lags, misclassified transactions).

### CardPointers
- Shows **running total, amount still needed and days remaining** in the window for each new card (Points Party test:
  $15 000 in 3 months shows "running total and how many days remained"). Also identifies new offers.
- **Steal:** the three numbers together: *have / still need / days left*.

### Travel Freely
- Free (up to two users), web + mobile. Tracks every card opened, **time left to hit minimum spend**, annual-fee dates,
  **Chase 5/24 status**, and **email reminders** for spend deadlines, fees and "time to apply for your next card".
  Monetised by affiliate links.
- **Steal:** the "what's next" timeline (deadline → fee date → next eligible application); household (2 users).
- **Avoid:** affiliate-driven recommendations; Bonus Board's no-affiliate stance is a trust advantage, worth stating.

### Kudos
- Bonus tracker inside a card wallet: open the card with an active bonus to see **spent and remaining**; automatic via
  linked cards. Its own blog alternately calls it free (2025) and a Premium feature (2026).
- **Avoid:** moving the core tracker behind a paywall after launch; users notice.

### ChurnBetter, AwardWallet
- ChurnBetter: alerts for minimum spend and closing dates (small product). AwardWallet: mostly explains issuers'
  own trackers; its card-tracking guidance lists "deadline for minimum spend" and "bonus details" as the fields to
  record, with **approval date starting the clock**.

### Doctor of Credit spreadsheet and community sheets (r/churning, BankBonus.com template)
- DoC's Google Sheet has tabs for credit cards, "better bonus tracking", bank bonuses and credit score, with
  **conditional formatting that flags rows where minimum spend isn't met**. BankBonus.com's template: open date,
  requirement completion, **bonus received**.
- Churning guides add: write down **two more dates on opening day: early-closure-fee end and clawback /
  must-stay-open end**; close only after the later one. Clawback windows often run 6–12 months from bonus posting.
- **Steal:** the lifecycle after "conditions met": *bonus expected by → bonus received (Y/N, amount) → may close
  after*. Spreadsheets survive because apps don't model this.

### Issuers' own trackers (Chase, Amex, Citi, Capital One)
- **Chase:** tracker under each card, in app and web, shows **spend remaining and deadline**, appears a few days after
  approval and **disappears once complete**. **Amex** (2025 rollout, inconsistent): spending progress + deadline; also
  sends **emails with a live progress bar image** that updates when reopened. **Citi:** highlights remaining amount and
  deadline but **lags actual spending**. **Discover:** none.
- **Lesson:** even the banks that do it show just two facts (remaining, deadline). Lag in bank-fed trackers is a known
  complaint; Bonus Board's manual log is instant and the user knows what counted.

---

## 3. Bank apps' own benefit/condition progress (Czech and neobanks)

Finding: **no source shows a Czech bank app with a clear "3 of 5 payments this month" counter.** The conditions are
described in PDFs and price lists, and they differ subtly per bank:

| Bank | Typical standing condition (from terms/reviews) | Progress shown in app? |
|---|---|---|
| Air Bank | ≥ 5 debit-card payments **in the previous calendar month** unlocks "Platím s Air Bank" (savings bonus rate 2.6 %, 1 % back abroad); **authorised users' payments count**; miss it → savings rate **0 %** | A forum user says Air Bank *warns* you when the condition isn't met; no counter found |
| Raiffeisenbank | Active account = ≥ 3 card payments that **must post within the month**; bonus savings rate needs (per sources) 3 → raised to **10** payments + invest 500 Kč | Forum: user asks whether the RB app shows how many payments remain (it doesn't seem to); another sees "not met" despite meeting it |
| Česká spořitelna | Plus account free if payments happen in the month (**uncleared card transactions count**); referral: 400 Kč per month with ≥ 4 payments for 3 months, each month judged on its own; **Level Up** (from 1 Oct 2026): points → 4–5 levels → choose interest rewards in George | Level Up lives in George (levels/points); no per-condition counter found |
| ČSOB | Plus Konto promo: 500 Kč per month with ≥ 5 payments **and** ≥ 15 000 Kč in, 3 consecutive months; payout by the 20th of the next month. Loyalty: **Kate Coins** (1 KTC = 1 Kč, expire after 12 months) in ČSOB Smart | Kate Coin balance in app; promo progress not found |
| KB | Konto Bonus: bonus interest **computed on the lowest balance** in the period, requires regular investing | Not found |
| MONETA | Tom Plus: 5 % back on card payments for 6 months, max 500 Kč/month (needs 10 000 Kč/month for the max); offers "in the Smart Banka app, changing regularly" | Offers list in app; progress not found |
| mBank | Promos paid "in the month after the month all conditions were met" or within 30–60 days | Not found |
| Revolut | Incentives show "what you need to do" and cashback caps in-app; fixed rewards for spend thresholds within 30 days of invite; RevPoints | Requirements shown in-app; progress UI not confirmed |
| Monzo | Pot goals: **progress bar that fills, plus a vertical "where you should be by now" marker** for the goal date | Yes, the best documented pattern |

**Unmet needs this reveals**
1. People don't know mid-month whether they have done enough, and Czech apps don't tell them. That is Bonus Board's
   core job; it should say so in onboarding.
2. **Counting rules differ**: payment must *post* this month (RB), *uncleared counts* (ČS), *authorised users count*
   (Air Bank), "previous month unlocks this month" (Air Bank), "in, out, or both" for deposits. Users need these
   notes next to the condition, and the "behind" logic should account for posting lag (finish ~2–3 working days
   before month end).
3. **Conditions change** (RB 3 → 10 payments). A tracked standing condition can silently become wrong. Bonus Board
   already has a weekly-refreshed dataset with `changes`; it could flag goals created from an offer whose terms changed.
4. **Minimum / lowest balance** (KB Konto Bonus) and average balance are real conditions; the design defers them.
5. **Payout verification**: "odměna přijde do 20. dne následujícího měsíce". Nobody tracks whether it arrived.
6. Standing benefits (fee waivers, bonus savings rates) are more common than sign-up promos, and the Offers tab
   mostly covers promos for new clients.

---

## 4. Habit and goal trackers: progress UX worth borrowing

### Streaks (iOS)
- Habits can repeat **"N times per week / fortnight / month / year"**: the same shape as "5 payments a month".
  Widgets: an **app-icon ring that fills** as tasks complete, a "dots" widget where dots fill with colour, and a
  tasks widget (up to 4). Widgets are display-only (tap opens app). Complaint: weekly habits show only weekly totals,
  not which days.
- **Steal:** discrete counts as **dots** (●●○○○) rather than a bar; monthly-total habits with day-level detail.

### Loop Habit Tracker (Android, open source)
- **Habit strength score** via exponential smoothing (recent months matter more; a miss weakens it, it doesn't zero
  it); full scrollable history; edit past days; **"skip" (dash) that neither breaks the streak nor changes the score**.
- **Steal:** a "skipped / not applicable" state for a month (e.g. holiday) distinct from missed; edit past months
  (Bonus Board already allows late logging).

### Duolingo
- Streak built on **loss aversion**; **Streak Freeze** (up to 2 equipped) as flexibility; separating "keep the streak"
  (one lesson) from the daily goal reportedly lifted 7-day streaks by >40 % (secondary sources).
- Critique (Mobbin study of 859 streak designs; UX Collective): missing a day barely affects habit formation; **a lost
  streak is an exit point** for loyal users; celebrate accumulated achievement instead.
- **Steal:** the "freeze" idea maps exactly to "needs 10 of 12 months" → show **"you can miss 2 more months"** as a
  budget. **Avoid:** streak counters and guilt.

### Apple Fitness rings
- Three concentric rings, personal goals **adjustable by day**, **pause** for rest days, awards and animated badges
  for closing all three. Glanceable: one shape answers "am I done today?"
- **Steal:** one compact summary shape for the month (e.g. a ring per goal or one ring = share of goals met) and a
  small, earned celebration when a goal closes.

### Habitica
- Missed dailies deal damage; checklists reduce the penalty proportionally; users dodge penalties by unscheduling.
  Critiques: assumes a miss is laziness; overwhelming; an academic paper on its counterproductive effects.
- **Avoid:** punishing visuals for misses. A missed bank condition already costs money; the app shouldn't add shame.
  Partial credit (checklist fraction) is a good idea though: show "4/5" on a missed month.

### Finch
- Gentle tone, but reviewers snapped at "your bird missed you" notifications; design critique cites cluttered home
  (shop, journeys, community, upsells) and heavy onboarding.
- **Avoid:** guilt nudges and home-screen clutter. **Steal:** start useful in one step.

### Todoist (recurring)
- Natural-language quick add: "every month", "every 27th", "every 3rd friday", "every 2 weeks starting 3 Jan",
  "until …", "every!" (from completion). New visual recurrence picker (2025).
- **Steal:** fast entry for windows ("30 days from today", "until 31 Dec"); quick-add from anywhere.

### Monzo pot goals (see §3)
- **Steal:** the **pace marker** on a progress bar: where you should be by today for a date-bound target.

---

## 5. Offer aggregators and comparison sites

### Czech
- **Finparáda.cz × Peníze.cz**: Peníze.cz publishes a **daily-updated** overview of bank promotions, bonuses and
  time-limited offers in partnership with Finparáda.cz. Bonus Board's weekly refresh is slower; its advantages are
  the goal templates, the change log and the trust chip.
- **Měšec.cz**: "akční nabídky" news stream; its overview table was dated 2022 in results, so the content is mostly
  articles, not a maintained list.
- **Skrblík.cz, top.cz, usetreno.cz, energozrouti.cz, finance.cz, banky.cz, finex.cz, arecenze.cz**: periodic "best
  bonuses" roundups (article format: bank → amount → conditions → end date). Common failure: stale offers still
  ranking (several results showed ended campaigns), conflicting figures between sites (ČSOB end date, Air Bank
  2.5 % vs 2.6 %, ČS Level Up 4 vs 5 levels). Bonus Board's per-offer sources with "checked" dates and the
  "Confirmed by the bank" chip directly address this; keep it prominent.
- **usetreno.cz / finance.cz** have comparison tables and a savings **calculator**; articles stress that quoted rates
  need conditions met and interest is computed on daily balance.
- **bankovnipoplatky.com**: historically a fee calculator by **client profile** (passive/active, student, senior) and
  indices. Idea: "what is this account worth *for me*" based on the user's behaviour.
- **Kurzy.cz**: news articles (e.g. ČS "až 5,20 %… spousta klientů si ale pohorší"); useful as a source, not a
  pattern model.

### International
- **Doctor of Credit**: "best bank account bonuses" ordered best → worst; state-restricted section; companion lists:
  **what counts as a direct deposit** at each bank, **which banks pull ChexSystems**. Per-post structure *(from
  product knowledge)*: The Offer / The Fine Print / Our Verdict, with quick facts (availability, DD needed?, monthly
  fee & waiver, early-termination fee, hard/soft pull).
- **NerdWallet**: cards with bank, rating, **bonus amount, APY, "Requirements to qualify", monthly fee and its
  waiver, "Offer ends <date>"**; Filters & Sort (highest APY / highest bonus). Weakness: requirements often "N/A"
  with the details behind partner links.
- **Bankrate / Money.com**: bonus / conditions / expires triplet.
- **Lesson:** the community's most valued artefacts are **"what counts" data points** (which transfers count as
  salary, which payments count) and a blunt verdict.

---

## 6. Observations on Bonus Board's current screens (for context)

- **Month**: clear cards, quick actions are big and well placed. Missing: money at stake / secured; pace (is 2/5 on
  8 Dec fine?); "still need 3 payments" phrasing; sorting by urgency outside the last-5-days window; met goals stay
  full size. The window goal puts its deadline in a footer line, where it's easy to miss.
- **Offers**: rich but very long (50 cards in one scroll); no "can I get this?" filtering against the user's own
  accounts (most promos require *not* having had an account in the last N months); no effort/value comparison;
  reward is a headline number without "how much work".
- **History**: ✓/✗/• only; a red column of ✗ is discouraging and hides near-misses (4/5).
- **Logging**: per condition. One real card payment that counts for two goals (e.g. a ČSOB payment for the fee waiver
  and for the Plus Konto promo) must be logged twice.
- In `month.png` the bottom tab bar sits over the card list with "Add a goal" below it. This may only be a
  full-page-screenshot artefact; worth a quick check on a device.

---

## 7. Pattern library: patterns to adopt

Ordered roughly by value ÷ effort. "Source" = where the pattern is proven or documented.

| # | Pattern | Source product(s) | Why for Bonus Board |
|---|---|---|---|
| P1 | **Remaining framing**: "3 more payments · 24 days left" next to (or instead of) "2 / 5" | Chase tracker, CardPointers, Kudos | Users act on what's left, not on what's done; the three numbers *have / still need / days left* are the industry standard |
| P2 | **Pace marker on the bar**: a tick at where you should be by today (target × elapsed share of month/window); colour only when behind pace | Monzo pot goals | Lets the app say "behind" *before* the last 5 days without nagging; extends the existing rule cleanly |
| P3 | **Dots for small counts**: ●●○○○ for count targets ≤ 10, bar for amounts | Streaks dots widget | Payments are discrete; dots read faster and feel tappable |
| P4 | **Money header**: "1 650 Kč at stake this month · 99 Kč secured" on Month; a yearly "earned so far" total | BonusQuest (true profit), MaxRewards (bonus amount), Apple rings summary | Converts tasks into the reason they exist; motivates the last payment |
| P5 | **Log once, count everywhere**: a global "Log payment" sheet (account, amount, date) that feeds every count/spend condition on that account across goals | Bank Bonus: Tracker & Rewards ("automatically linking your logged activity to the right requirements") | Removes double entry, the main friction of manual tracking |
| P6 | **Done collapses**: met goals shrink into a "Done this month (2)" row; active goals sorted by urgency (days left × gap) | Chase (tracker disappears when complete), Bank Bonus Tracker (Sort by Upcoming Date) | Keeps the screen about what still needs doing |
| P7 | **Miss budget for N-of-M goals**: "Month 3 of 12 · can miss 2 more" instead of "needs 10 of 12 · 0 met so far" | Duolingo Streak Freeze (as flexibility, not loss) | Same data, framed as slack; tells the user when a month truly matters |
| P8 | **Partial credit in History**: missed cells show "4/5" or a part-filled dot; a "skipped / not applicable" state | Loop (skip dash, strength score), Habitica checklist fraction | Near-misses are informative; avoids a wall of red ✗ |
| P9 | **After "met": payout lifecycle**: expected payout date (from offer terms) → "Did it arrive?" → amount received; plus "keep account open until" / "fee returns on" dates | DoC & BankBonus.com sheets ("bonus received"), churning guides (ETF & clawback dates), mBank/ČSOB payout clauses | Nobody tracks this in-app; it's where people actually lose money; also feeds P4 "earned" |
| P10 | **Counting-rule notes on a condition**: "must post this month", "uncleared counts", "authorised users count", "previous month unlocks this month"; offer templates prefill them | DoC "what counts as a direct deposit" lists; Air Bank/RB/ČS terms | Czech rules differ; this is the community's most valued data |
| P11 | **Eligibility filter on Offers**: hide or grey offers the user likely can't get ("you have a ČSOB account" → new-client offers flagged), from the Accounts list | DoC (ChexSystems, state restrictions), Bank Bonus Tracker (next eligible date) | Cuts the 50-card list to what's actually available; no network or data sharing needed |
| P12 | **Effort / value line on offer cards**: "≈ 40 Kč per payment · 10 months", net of fees | BonusQuest true profit, NerdWallet bonus + monthly fee + waiver, DoC verdict | Makes offers comparable; a large headline number with heavy conditions is a common trap |
| P13 | **Sort & filter**: by value, by ending soon, by effort; "Offer ends 31 Dec" on every card | NerdWallet Filters & Sort, Bank Bonus Tracker | The list is already long; the "Sign up before it ends" strip is a good start |
| P14 | **Tiered rewards** in a goal ("500 Kč at 5 000 Kč, 1 000 Kč at 10 000 Kč"; Moneta-style caps) | Bank Bonus Tracker tiers | Common in Czech cashback promos; the current model is met/missed only |
| P15 | **Terms changed → flag the goal**: when a weekly refresh changes an offer a goal came from, show "Terms changed on 7 Dec: 3 → 10 payments" on the goal | Unique; motivated by RB 3→10 forum thread; DoC update posts | Uses data Bonus Board already has; nobody else can do it |
| P16 | **Attach proof**: a photo/PDF of the terms or a screenshot of the bank's confirmation on a goal (local) | BonusLedger | Disputes with the bank need it; fits local-only (IndexedDB) |
| P17 | **Quick log from the home screen**: PWA manifest `shortcuts` ("+1 ČSOB payment", "Log payment") and the existing badge | Streaks icon ring & widgets, Todoist quick add | Logging right after paying is the moment; fewer taps = more accurate data |
| P18 | **Small earned celebration** when a goal closes (check animation, "99 Kč secured") | Apple rings awards, Streaks | Positive reinforcement without streak pressure |
| P19 | **Gentle tone, no guilt**: neutral "behind" copy, no "you missed it!" reds in history, no streak counts | Lessons from Finch, Habitica, Duolingo critiques | Missing a bank condition already costs money |
| P20 | **"New since you last looked"** on the Offers change log | Finparáda/Peníze daily feed, DoC posts | Weekly refresh value is only felt if the user sees what's new to them |
| P21 | **Standing-benefit presets**: "Air Bank: 5 payments/month", "RB active account", "ČS Plus fee waiver" as templates, separate from promos | Bank Bonus Tracker built-in requirement types; Czech terms in §3 | Standing benefits are the most common use case; onboarding in one tap |
| P22 | **Lowest / average balance condition** (later; needs daily readings or "lowest logged") | KB Konto Bonus (bonus on lowest balance), US "balance hold" in BonusLedger | Real Czech condition already listed as "possible later" in the design |

### Anti-patterns to avoid
- Streak counters, loss-aversion copy, "we missed you" notifications (Duolingo/Finch critiques).
- Punishing visuals for misses (Habitica).
- Paywalling the core progress view after launch (MaxRewards free tier, Kudos free→Premium).
- Affiliate-driven ranking or requirements hidden behind "Learn more on partner's site" (NerdWallet, Travel Freely
  revenue model). Bonus Board's lack of affiliates is a trust asset; say it on the Offers page.
- Bank-sync dependency and its lag (Citi tracker) or stale aggregator listings (several Czech roundups ranked ended
  offers).
- Cluttered home and heavy onboarding (Finch critique).

---

## 8. Unmet needs (evidence summary)

1. **Mid-month certainty** "have I done enough?": Czech bank apps don't show it (RB forum thread; no counter found
   for Air Bank, ČS, ČSOB, KB, MONETA, mBank).
2. **Counting rules** differ by bank and are buried in PDFs (posting date, uncleared, authorised users, previous
   month).
3. **Silent rule changes** (RB 3 → 10 payments; Level Up replacing savings conditions at ČS from 1 Oct 2026).
4. **Payout verification and post-bonus dates** (expected payout, clawback, keep-open, fee returns) live only in
   spreadsheets.
5. **Net value** after fees and effort: only BonusQuest attempts it.
6. **Eligibility**: "can I still get this?" given accounts held in the last N months.
7. **Lowest/average balance** conditions.
8. **Privacy-first tracking**: BonusLedger and BonusQuest market "no bank linking, data on device" as a feature;
   demand exists.

---

## 9. Sources

- Bank Bonus: Tracker & Rewards — https://apps.apple.com/app/id6760981983 (via search snippets; also https://appgoblin.info/apps/6760981983)
- BonusLedger — https://apps.apple.com/us/app/-/id6755790996 ; https://appgoblin.info/apps/6755790996
- BonusQuest — https://apps.apple.com/ph/app/bonusquest/id6758683717
- Cash Track for Bank Bonuses — https://apps.apple.com/us/app/-/id1531598803
- MaxRewards help — https://help.maxrewards.com/en/articles/7278518-how-to-add-a-bonus-or-retention-tracker ; https://www.nextcard.com/articles/maxrewards-review-worth-it ; https://thecollegeinvestor.com/maxrewards-review/
- CardPointers — https://thepointsparty.com/articles/cardpointers-review-maximize-credit-card-rewards ; https://pointspath.com/blog/cardpointers-tool-review-special-discount-offer
- Travel Freely — https://frequentmiler.com/?p=56261 ; https://thriftytraveler.com/guides/travel-freely-review ; https://milestomemories.boardingarea.com/credit-card-organization-travel-freely/
- Kudos — https://www.joinkudos.com/blog/stop-missing-credit-card-sign-up-bonuses-track-your-progress-for-free-with-kudos ; https://apps.apple.com/us/app/kudos-put-your-wallet-to-work/id6443548838
- ChurnBetter — https://www.producthunt.com/posts/churnbetter
- AwardWallet — https://awardwallet.com/credit-cards/track-credit-card-rewards/ ; https://awardwallet.com/credit-cards/chase-bonus-tracker/ ; https://awardwallet.com/credit-cards/amex-welcome-bonus-tracker/
- Doctor of Credit — https://doctorofcredit.com/tools-credit-card-bank-bonus-spreadsheet-tracking-information ; https://doctorofcredit.com/best-bank-account-bonuses ; https://www.doctorofcredit.com/bank-account-quick-reference-table
- BankBonus.com template — https://bankbonus.com/tools/bank-bonus-tracker-template/
- Issuer trackers — https://www.nerdwallet.com/article/credit-cards/which-cards-track-welcome-bonus-progress ; https://thepointsguy.com/credit-cards/how-to-track-progress-credit-card-sign-up-bonus ; https://upgradedpoints.com/credit-cards/track-amex-credit-card-bonus-progress/ ; https://thepointsguy.com/news/amex-is-tracking-sign-up-bonuses-via-email
- ETF/clawback — https://thebonusstack.com/learn/early-termination-fee ; https://www.mybanktracker.com/news/early-account-closure-fees-top-us-banks ; https://fool.com/the-ascent/banks/articles/heres-what-happens-when-you-open-and-immediately-close-a-bank-account/
- NerdWallet bank bonuses — https://www.nerdwallet.com/banking/best/bank-bonuses-and-promotions
- Air Bank — https://airbank.cz/file-download/podminky-vyhod-za-vernost ; https://www.airbank.cz/file-download/prehled-urokovych-sazeb ; https://finex.cz/banka/air-bank/sporici-ucet-air-bank/
- Raiffeisenbank — https://www.poradte.cz/spolecnost/76334-sporici-ucet-reiffeisenbank-a-povinne-platby.html ; https://www.usetreno.cz/osobni-ucty/raiffeisenbank-aktivni-ucet/ ; https://finex.cz/banka/raiffeisenbank/bonusovy-sporici-ucet/
- Česká spořitelna — https://csas.cz/content/dam/cz/csas/www_csas_cz/dokumenty/obecne/pravidla-marketingove-akce-doporucte-george.pdf ; https://www.finance.cz/aktuality/ceska-sporitelna-od-1-rijna-2026-nabizi-sporici-ucet-s-urokovou-sazbou-az-5-20-co-pro-ni-musite-udelat/ ; https://www.banky.cz/clanky/sporici-ucet-cs-az-52-kb-4-kolik-realne-dostane-bezny-stradatel/ ; https://zpravy.kurzy.cz/878512-sporici-ucet-od-cs-slibuje-az-5-20--spousta-klientu-si-ale-pohorsi-proc/
- ČSOB — https://www.banky.cz/clanky/csob-dava-za-plus-konto-az-3000-kc-kdo-na-bonus-dosahne/ ; https://www.banky.cz/clanky/ziskejte-odmeny-s-kate-coiny-novy-program-csob/ ; https://www.mesec.cz/clanky/zmeny-v-csob-vernostni-program-nahradi-umela-inteligence
- KB Konto Bonus — https://www.kb.cz/cs/obcane/sporeni/sporici-ucty-a-terminovane-ucty/konto-bonus ; https://finex.cz/banka/komercni-banka/sporici-ucet-konto-bonus/
- MONETA — https://www.finance.cz/aktuality/moneta-vrati-novym-klientum-az-3-000-kc-z-kazde-platby-kartou-dostanou-5-zpet/
- mBank — https://mbank.cz/informace-k-produktum/dokumenty-ke-stazeni/dokumenty/akce/doporucte-mbank_pravidla-leden2025.pdf
- Revolut — https://www.revolut.com/en-US/legal/incentives-2023-terms/ ; https://www.revolut.com/en-IE/legal/spend-cashreward/
- Monzo — https://monzo.com/blog/monzo-us-blog/pot-goals ; https://community.monzo.com/t/pot-goals-set-a-target-date/55443
- Streaks — https://www.macstories.net/reviews/streaks-6-brings-habit-tracking-to-your-home-screen-with-extensively-customizable-widgets/
- Loop — https://github.com/iSoron/uhabits
- Duolingo & streak research — https://blog.duolingo.com/how-duolingo-streak-builds-habit ; https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs ; https://smashingmagazine.com/2026/02/designing-streak-system-ux-psychology/ ; https://uxdesign.cc/3-reframing-streaks-on-duolingo-5-ideas-for-a-more-healthy-and-flexible-approach-to-language-8fd89545771e
- Apple rings — https://www.apple.com/newsroom/2025/04/get-active-with-apple-watch/
- Habitica — https://habitica.fandom.com/wiki/FAQ ; https://habitbox.app/blog/habitica-review ; https://g2.com/products/habitica-habitica/reviews
- Finch — https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html ; https://ixd.prattsi.org/2025/09/design-critique-finch-ios-app-2/
- Todoist — https://www.todoist.com/help/articles/introduction-to-recurring-dates
- Czech aggregators — https://www.penize.cz/akcni-nabidky ; https://www.mesec.cz/n/akcni-nabidky/ ; https://www.skrblik.cz/blog/nejlepsi-bonusy-u-beznych-uctu-ziskejte-odmenu-az-26-000-korun/ ; https://energozrouti.cz/clanek/banky-klienti-odmeny-ucet ; https://www.top.cz/prehled-bank-kde-ziskate-odmenu-za-zalozeni-uctu ; https://www.usetreno.cz/clanky/odmeny-a-bonusy-za-zalozeni-uctu/ ; https://www.finance.cz/clanky/536619-srovnani-bonusu-za-zalozeni-uctu ; https://www.usetreno.cz/sporici-ucty/kalkulacka/
- bankovnipoplatky.com history — https://www.mesec.cz/clanky/ktery-bezny-ucet-se-vyplati/ ; https://www.denik.cz/ekonomika/ucty_banky_20080812.html
