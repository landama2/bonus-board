# Bonus Board: visual design and accessibility review

Reviewer role: senior visual designer and accessibility specialist. Date: 2026-12-08.
Scope: `README.md`, `docs/design.md`, `index.html`, `vite.config.ts`, `src/style.css`, `src/Shell.tsx`, `src/Icon.tsx`, `src/Dialog.tsx`, `src/screens/*.tsx`, `public/icon-*.png`. I did not modify the repository.

## Method

- I reviewed the supplied 390x844 screenshots (`scratchpad/shots/`). Note that `shots/goal_id_10.png` is a copy of Month, because the script used the route `#/goal?id=10` and the real route is `#/goal/10`. I recaptured that screen.
- I drove the dev server with Playwright, used the seed data from `shoot.cjs`, and froze the clock at 2026-12-08 (normal state) and at 2026-12-28 (the "behind" window). All output is in `/tmp/claude-0/s/134101730261/scratchpad/visual/`:
  - `light_*.png` / `dark_*.png`: every route in both colour schemes, including goal edit, account edit, offer detail and new goal.
  - `*_month_behind*.png`: the end-of-month warning state.
  - `w320_*`, `w768_*`, `w1280_*`: small, tablet and desktop widths.
  - `zoom200_*`: 200% page zoom, emulated as a 195 CSS px viewport at DPR 2.
  - `text200_*`: user text-size increase (root `font-size: 200%`). It had **no effect**; see P1-4.
  - `focus_month.png`, `after_plus1.png`, `dialog_amount.png`, `after_amount.png`: focus and feedback after logging.
  - `results.json`: axe-core 4.x results (WCAG 2.0/2.1/2.2 A+AA plus best-practice) for 10 routes × 2 schemes, tab order, and the list of targets smaller than 44 px.
- I computed the token contrast ratios myself (WCAG relative luminance).

## Overall verdict

The app is tidy and restrained, and its text contrast is good: every text/background token pair passes AA in light and dark, most at 6:1 or better. Dark mode is designed rather than inverted. Status is mostly carried by words and glyphs as well as colour. Copy is excellent: specific, human, and it says what happens.

The weaknesses are structural:

1. The Month screen does not answer the user's real question: "am I on track to get my money?"
2. The type, spacing, radius and button systems have grown ad hoc: 13 font sizes and about 11 radii.
3. The account colour palette collides with the status palette.
4. Several AA failures sit on the edges: the dialog input has no label, focus is hidden under the tab bar, non-text contrast is low, text scaling is ignored, and the History cells' accessible names are invalid.
5. Desktop is a stretched phone.

On brand, the app currently reads as a neat **generic to-do list**. The icon is a check in a target, and the cards carry grey "Open" chips. It does not yet read as a **trustworthy finance tool**. Money, the thing at stake, is the smallest, greyest text on the card.

---

## Findings by priority

### P0: blocks the core job or clearly fails AA on the main path

**P0-1. The amount/balance dialog input has no accessible name** (WCAG 1.3.1, 3.3.2, 4.1.2).
- axe on the open dialog reports `label` (1 node) and `aria-allowed-role` (1 node: `role="alertdialog"` on a `<form>`).
- The prompt text is a `<p>`, and the input is not associated with it. A screen-reader user tapping **+ €** hears "edit text" with no idea what to enter or in which currency.
- This is the app's primary logging action for spend, deposit and balance.
- Fix:
  - Render the message as a `<label for>`, or set `aria-labelledby` on the input.
  - Move `role="dialog"` onto a wrapping `div`, with `aria-labelledby` and `aria-modal`.
  - Use `alertdialog` only for confirms.
  - Show the currency as a visible suffix inside the field, e.g. `[ 50 | € ]`.

**P0-2. Focus is entirely hidden under the fixed tab bar** (WCAG 2.2 SC 2.4.11 Focus Not Obscured, AA).
- With keyboard Tab on Month at 390x844, the "Pay statement" checkbox receives focus at y=803. The tab bar covers y≈760–844, so the focused element and its ring are fully hidden.
- The same happens at the bottom of every TabScreen, and behind the `.bottom-bar` Save button on the edit screens.
- Fix: `html { scroll-padding-bottom: calc(var(--tabbar) + 16px) }`, with the equivalent for `.bottom-bar` on sub-screens. Also add `scroll-padding-top` for the header.

**P0-3. The Month screen gives no "on track" signal before the last 5 days.**
- A bar at 2/5 on 8 Dec and a bar at 2/5 on 26 Dec look identical, and both carry a neutral grey **Open** chip.
- The only time-pressure cue is the 25-day-late banner. By then, a "5 payments" or "receive 15 000 Kč" goal may already be unrecoverable.
- For a tool whose whole value is not missing a bank condition, this is the core design gap rather than a polish item.
- Fix:
  - Add a pace model and show it in the status chip: `On track` / `Behind pace` / `At risk` / `Met`.
  - Draw a "today" tick on each progress bar, at the expected-progress position for linear conditions.
  - Order cards by urgency all month, not only in the last 5 days.

### P1: significant usability, accessibility or brand problems

**P1-1. The account colours reuse the status colours.**
- `COLORS` (`Shell.tsx`) contains `#1f4fd1`, which is exactly `--accent`, the progress-bar and selected colour.
- It also contains `#0f8a5f` (green, reads as met), `#b42318` (exactly `--danger`, reads as missed), and `#c2410c` / `#a16207` (amber, reads as behind).
- On Month, the ČSOB dot is identical to the accent progress fill, and Air Bank's green dot sits beside an unmet condition.
- A user who picks red for a card gets a "danger" dot on every row.
- Fix: give accounts a separate categorical palette that avoids hue zones near the semantic success, warning and danger colours, or use bank-initial badges as on Offers. Reserve blue, green, amber and red for system meaning.

**P1-2. History cells have invalid accessible names** (axe `aria-prohibited-attr`, serious, 3 nodes per scheme).
- `<span aria-label="not active">` puts an `aria-label` on a generic `span`, so many screen readers ignore it and read "✓", "multiplication sign", "bullet" or "horizontal ellipsis" (or nothing, for "none").
- The `title` on the `td` is not announced reliably either.
- Status is therefore conveyed visually by glyph plus colour, but not programmatically.
- Fix: write `<td><span aria-hidden>✓</span><span class="sr-only">met</span></td>`, and give the empty cells "not active" sr-only text.

**P1-3. Low non-text contrast on interactive boundaries** (WCAG 1.4.11).

| Element | Measured contrast | Requirement |
|---|---|---|
| `--field-line #d5d9e1` on white (checkbox border, input borders, unselected pills) | 1.41:1 | 3:1 |
| `#3a404b` on `#1a1d23` (dark-mode equivalent) | 1.62:1 | 3:1 |

  - The unticked "Pay statement" checkbox is barely visible in light mode.
  - The progress-bar track is 1.16:1 (light) and 1.26:1 (dark). That is acceptable only because the value is also given as text, but the empty bar for "No balance logged yet" reads as a missing element.
  - Fix:
    - Add a `--control-border` token at ≥3:1, e.g. `#8a909c` light and `#6b7280` dark.
    - Raise the track to at least `#d9dce3`.
    - In dark mode, give `.quick` a visible fill or border. Its `#1f2a44` fill is 1.18:1 against the card.

**P1-4. Font sizes are hard-coded in px, so the user's text-size preference is ignored** (WCAG 1.4.4 risk).
- Setting the root font size to 200% changed nothing (`text200_*.png` are identical to the baseline). Every size in `style.css`, from `10px` to `28px`, is in `px`.
- At 200% page zoom (`zoom200_*.png`):
  - the Month heading slides under the Settings button ("Decemb…");
  - the tab labels overlap ("Offers" runs into "Accounts");
  - goal titles break one word per line.
- 320 px itself reflows fine with no horizontal scroll, so 1.4.10 passes. The problems appear above that zoom level.
- Fix:
  - Express sizes in `rem` (or a `clamp()` scale).
  - Let the topbar wrap: the actions go to their own row, or the month nav shrinks to `monthLabel(short)`.
  - Allow the tab bar to drop labels or go icon-only with tooltips when it is narrow.
  - Raise the `--tabbar` height with font size.

**P1-5. The undo toast disappears after a fixed 6 s, and logging gives weak feedback** (WCAG 2.2.1 risk; UX).
- After **+1** the only feedback is:
  - a 0.25 s bar-width transition;
  - "2 / 5" becoming "3 / 5" in 13 px muted text;
  - the dark toast.
- The toast cannot be paused or extended, does not stay while focused or hovered, and steals no focus. A switch or screen-reader user may not reach Undo in time.
- Nothing marks the moment a condition or goal flips to **Met**. The chip silently changes from grey to green, with no card-level change and no announcement.
- Fix:
  - Keep the toast while it has focus or hover, and give it at least 10 s.
  - Add an `aria-live` announcement such as "ČSOB: free account fee met".
  - Add a brief success state on the card: a check-mark draw and a tint pulse, kept under `prefers-reduced-motion`.
  - Optionally, a `navigator.vibrate(10)` haptic on +1.
  - Note: there is currently no `prefers-reduced-motion` handling at all. It matters little today, but it is needed before adding any of the above.

**P1-6. Desktop and tablet layout is a stretched phone** (`w1280_*.png`, `w768_*.png`).
- The content is centred at 640 px, but the topbar is full-bleed. The title sits at x=16 and Settings at x=1240, 600 px from the content edges.
- The bottom tab bar spans 1280 px, with five items about 255 px apart.
- The `.bottom-bar` Save button and the FAB float at the viewport edge, far from the form.
- Fix:
  - Constrain the topbar and tabbar to the same container.
  - At ≥ 900 px, switch to a left navigation rail and a two-column Month layout (goal cards in a responsive grid, `minmax(320px, 1fr)`).
  - Put Save inline at the end of forms on wide screens.

**P1-7. Money is visually subordinate, which hurts trust.**
- The benefit ("Fee waived (99 Kč)", "50 € cashback") is 13 px `--muted`.
- The amounts "120 € / 200 €" are 13 px muted.
- The month heading, at 24–28 px Manrope 800, is the loudest thing on the screen.
- A finance tool should lead with value and deadline. Recommended header:
  - "**149 Kč + 50 € at stake** · 1 of 4 met · 24 days left";
  - a compact stacked progress meter;
  - amounts in tabular numerals, right-aligned against the action.

**P1-8. Status chips are inconsistent.**
- One slot shows either a state (Met / Behind / Open) or a count ("1 of 2").
- In the behind window, a 2-condition goal shows an amber "1 of 2" rather than "Behind". "Behind" is then conveyed only by the amber border and the chip colour, which is colour-only for that card.
- "Open" in neutral grey (1.16:1 chip-to-card) has almost no presence and adds no information.
- Fix: always show the state word in the chip, with an icon, e.g. `✓ Met`, `! Behind`, `◷ On track`. Move "1 of 2 conditions" into the card's meta line.

**P1-9. Third-party font request versus the privacy claim.**
- `index.html` loads Inter and Manrope from `fonts.googleapis.com` / `fonts.gstatic.com`.
- The README says "Nothing is sent anywhere". A Google Fonts request sends the user's IP and user agent to Google on first load. The service worker then caches the fonts, but the request has already happened.
- For a finance tool, that contradiction costs trust.
- Fix: self-host the two families as WOFF2 subsets with `font-display: swap`. They will then be precached with everything else and render offline on first install.

**P1-10. Duplicate tab stop on checkbox conditions.**
- The 28 px checkbox and the label button both toggle the condition, and both are named "Pay statement". Keyboard users get two stops, and screen-reader users hear the control twice.
- The checkbox's visual is 28×28. Its `margin: 8px` is not part of the hit area, so the checkbox itself is a 28 px target. It passes 2.5.8 (24 px) but is below the 44 px used everywhere else.
- Fix: make one `<label>`-style row the checkbox, with `role="checkbox"` on the whole row, a 44 px height, and the visual box inside.

### P2: polish and consistency

**P2-1. Typography has no scale.**
- Sizes in use: 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 28 px (13 distinct values).
- Weights: 400, 500, 600, 700, 800.
- `h2` is 17 px on cards, 18 px on intro, 20 px on offer detail, and is reused for the uppercase `section-label` at 13 px.
- 12–13 px muted text carries a lot of meaning (schedule tag, benefit, sub-lines, legend).

**P2-2. Radii and spacing are unsystematic.**
- Radii: 3, 5, 8, 10, 12, 14, 16, 18, 20, 22, 999.
- Paddings and gaps: 2, 3, 4, 6, 8, 9, 10, 12, 14, 16, 20, 24.
- Cards use 18 px; stat tiles 14; facts 12; ending cards 16; dialog 20. Paddings are 14, 16, 10/12 and 12.

**P2-3. Button family drift.** There are seven button styles:

| Style | Height | Radius | Appearance |
|---|---|---|---|
| `.primary` | 56 | 16 | solid |
| `.secondary` | 48 | 14 | white with shadow |
| `.quick` | 44 | 12 | soft blue |
| `.icon-btn` | 44 circle | — | with shadow |
| `.icon-btn.small` | 36 | — | ghost |
| `.link` | — | — | — |
| `.panel-more` | — | — | — |

- In dialogs, the confirming action is a soft-tinted `.secondary.strong`, so "Add" looks barely more important than "Cancel".
- Destructive actions are `.secondary` with red text and no other distinction.

**P2-4. Pills, chips and segmented controls do not share a family.**
- Heights: pills 40 px, segmented 44 px, chips about 22 px, `.kind` tags 20 px with uppercase 11 px text.
- Two selection idioms (pill with an accent border, segment with a white raised surface) are sometimes used side by side for similar choices, e.g. on Goal edit.

**P2-5. Progress bars.**
- The bar is 6 px high with no target marker or pace tick.
- The met fill is `--ok-ink` (dark text green) rather than a fill token.
- The balance condition's bar means "logged balance ÷ target", which is a different semantic from the other bars, but it looks the same.
- There is no overall month progress visual.

**P2-6. Small targets** (2.5.8 passes; below the app's own 44 px standard):
- the month-nav chevrons and the Goals reorder chevrons are 36×36;
- the History month header links are about 20–27 × 17 px;
- the offer source links are 20 px tall.
- The disabled reorder chevrons at `opacity: .35` are nearly invisible. Consider drag handles, or a "Reorder" mode.

**P2-7. Bank badge contrast.**
- White on `#0f8a5f` measures 4.36:1. axe flags 9 nodes on Offers.
- The badges are `aria-hidden`, but the initials are still visible text for sighted low-vision users.
- Darken the green to about `#0b7a53`.

**P2-8. Offers screen density and order.**
- The page is about 6 600 px tall with 37 cards.
- "What changed" (a changelog) is the first thing below the stats, ahead of the offers themselves.
- The horizontal "Sign up before it ends" strip has no scroll affordance.
- The offers screen also looks heavier than Month, which pulls the brand towards "deal aggregator".
- Suggestion: Offers list first, changelog collapsed into one "12 changes this week ›" row, and a fade or peek on the carousel edge.

**P2-9. Headings.** The Month `<h1>` contains the prev and next buttons, so it reads as "Previous month December 2026 Next month". Keep the `h1` to the label only.

**P2-10. Icon set.**
- The inline stroke icons are coherent: a single 1.9 stroke on a 24 grid.
- "target" for Goals and the app-icon target clash conceptually with "calendar" for Month.
- There are no icons for the condition kinds (payment, spend, deposit, balance, check), which would aid scanning.
- Emoji-like glyphs (✓ ✗ • …) in History and in "✓" after amounts are font-dependent. Use SVG icons.

**P2-11. Empty and "no data" states.** "No balance logged yet" sits above an empty grey bar. Replace it with a dashed placeholder bar and an inline "Log balance" prompt.

**P2-12. PWA icon and splash.**
- Positives:
  - the icon is a flat, full-bleed blue square with a ring and check, safe inside the maskable zone;
  - the `theme-color` meta tags respect light and dark.
- Problems:
  - The manifest has a single light `background_color` / `theme_color` (`#f4f5f7`), so dark-mode users get a light-grey splash flash with a blue square on it.
  - The same artwork is used for `any` and `maskable`, so on desktop and in the Windows taskbar it shows as a hard blue square with no shaping.
  - There is no 180 px `apple-touch-icon`. The 192 px one is reused, and iOS adds no splash screens (`apple-touch-startup-image`).
  - There is no SVG or monochrome icon for Android themed icons.
  - The metaphor (target + check) says "to-do app", not "bonus" or "money".
- Suggestions:
  - A distinct mark, e.g. a coin or Kč glyph with a progress arc, or a "B" monogram with a progress ring.
  - A `purpose: "monochrome"` icon.
  - A transparent-padded `any` icon.
  - A dark-aware splash: set `background_color` to the brand blue so it looks right in both schemes.

**P2-13. Minor.**
- The section label "CONDITIONS · ALL MUST BE MET" uses `letter-spacing` on uppercase 13 px muted text. That is fine, but it is the only uppercase style apart from `.kind` and `.change-date`; unify them.
- The toast's Undo colour `#9fb6ff` is hard-coded rather than tokenised.
- The dialog backdrop and the FAB shadow use hard-coded `rgba(31,79,209,…)`.

---

## What works (keep)

- **Text contrast.**
  - Light: muted on bg 5.70, muted on surface 6.21, accent 6.78, soon ink 6.93, ok ink 6.85, tip ink 8.11, danger 6.57.
  - Dark: all pairs ≥ 7:1.
  - axe found no text-contrast failures beyond the bank badges.
- **Status beyond colour.**
  - Condition met: green, ✓ glyph, and the label goes muted.
  - Goal: a chip with a word.
  - Behind: amber banner with an icon and text, amber border, "Behind" chip.
  - History: ✓ ✗ • … plus a legend.
  - Only the multi-condition behind case relies on colour (P1-8).
- **Dark mode** is a deliberate token set: lighter accent with dark on-accent text, desaturated status backgrounds, no shadows. The behind state and focus rings stay clear.
- **Focus ring.** A 3 px accent outline with an offset is visible in both schemes.
- **Dialog behaviour.** Back cancels, Cancel gets focus on destructive confirms, and the numeric keypad opens for amounts.
- **Copy**, e.g. "Payment 3 of 5 logged · Undo", "Month 3 of 12 · needs 10 of 12 · 0 met so far".
- **Tabular numerals** on progress text.
- **320 px reflow.** No horizontal scroll at 320 px.

---

## Design-system recommendations for a redesign

### 1. Tokens (CSS custom properties, light and dark)

**Colour: brand and neutrals**

```
--brand-600 #1d4ed8   (primary actions, focus)   dark: --brand-300 #93b4ff
--brand-50  #eef3ff   (soft fills)                dark: #1c2744
--ink-900 #111318  --ink-700 #3b414c  --ink-500 #5b616e (min for text)
--line-200 #e3e5ea (dividers only)  --control-border #8a909c (≥3:1)  dark: #6b7280
--surface-0 #f4f5f7 --surface-1 #ffffff --surface-2 #f8f9fb
```

**Colour: semantic** (each has `-fg`, `-bg`, `-fill` and `-border`; never reused for accounts)

```
success  fg #1e5e40 bg #e7f5ee fill #1f9d63
warning  fg #8a3c00 bg #fff1e0 fill #e07a10
danger   fg #b42318 bg #fdecea fill #d92d20
info     fg #1a3f9e bg #e8eefc fill #1d4ed8
neutral  fg #3b414c bg #eceef2 fill #9aa1ad
```

**Colour: account palette.** Eight categorical hues outside the semantic hue bands, used only for dots and badges. Examples: indigo `#4f46e5`, teal `#0e7490`, plum `#9333ea`, slate `#475467`, rose `#be185d`, olive `#4d7c0f`, sky `#0369a1`, brown `#92400e`. Each must keep ≥4.5:1 against white initials.

**Type scale** (`rem`, 1.2 ratio, Inter text, Manrope display):

| Token | Size / line-height | Font and weight | Use |
|---|---|---|---|
| `display` | 2rem/1.15 | Manrope 800 | money hero |
| `title-1` | 1.5rem/1.2 | Manrope 800 | screen titles |
| `title-2` | 1.125rem/1.3 | Manrope 700 | card titles |
| `body` | 1rem/1.45 | Inter 400 | |
| `body-strong` | 1rem | Inter 600 | |
| `label` | 0.875rem/1.35 | Inter 500 | |
| `caption` | 0.8125rem/1.35 | Inter 500 | minimum size for meaning |
| `overline` | 0.75rem | Inter 600, uppercase, +0.06em | |
| `num-*` | — | — | variants with `font-variant-numeric: tabular-nums` and `slashed-zero` |

Six sizes in total; nothing below 12 px.

**Spacing:** a 4-pt grid of 4, 8, 12, 16, 20, 24, 32, 40.
- Card padding 16.
- Gap 12 between cards, 8 within them.

**Radius:** `sm 8` (chips, inputs inside dialogs), `md 12` (buttons, fields), `lg 16` (cards, sheets), `full`.

**Elevation:** `e0` none, `e1` card, `e2` FAB/toast, `e3` dialog. Tokenised, and in dark mode replaced by surface steps.

**Motion:**
- `--dur-fast 120ms`, `--dur-base 200ms`, `--dur-slow 320ms`;
- `--ease-out cubic-bezier(.2,.8,.2,1)`;
- everything wrapped in `@media (prefers-reduced-motion: no-preference)`.

**Sizing:** `--target-min 44px`, `--tabbar` computed from rem, `scroll-padding` tied to the bar heights.

### 2. Components

| Component | Spec |
|---|---|
| **Button** | One component; variants `primary` (solid), `secondary` (outline 1.5 px `--control-border`), `tonal` (brand-50), `ghost`, `danger` (solid red for the final confirm), and sizes `md 44` / `lg 52`. Icon-button sizes 44 and 36-visual-with-44-hit. |
| **StatusChip** | `{met, on-track, behind-pace, behind, missed, not-active, upcoming}` → icon + word + semantic colours. It is the only place goal state appears. |
| **ProgressMeter** | 8 px track at ≥3:1, a fill token per state, an optional "today" pace tick, an optional target tick (balance), `role="progressbar"` with `aria-valuenow/max` and `aria-valuetext` ("3 of 5 payments"). A stacked variant for the month header. |
| **GoalCard** | Header (title-2 + StatusChip); **reward line** in body-strong with a currency amount; condition rows; meta line (schedule) in caption. Collapsed "Met" variant. |
| **ConditionRow** | Kind icon + account badge, label, `num` progress right-aligned, QuickAction. A whole-row checkbox variant for `check`. |
| **QuickAction** | Tonal 44×64 minimum, with a visible ≥3:1 border in dark mode and a pressed and success micro-state. |
| **AmountSheet** | Replaces the generic prompt. Bottom sheet with a labelled field, a currency suffix, quick-amount chips, primary "Add" (solid) and secondary "Cancel". `role="dialog"`. |
| **Toast** | Tokenised; pauses on hover and focus; ≥10 s; a single action. |
| **Banner** | info / warning / danger, icon + title + body + optional action ("Show behind goals"). |
| **Chip / FilterPill / Segmented** | One selection family: selected = brand-50 fill + brand-600 text + 1.5 px brand border; 44 px minimum height. |
| **AccountBadge** | Initials on an account-palette colour, at 20 / 32 / 44 px. Replaces both `.dot` and `.swatch`, and is reused for Offers bank badges. |
| **HistoryCell** | Icon (SVG) + sr-only word + semantic colour; 44 px cells; sticky first column. |
| **Navigation** | Bottom tab bar under 900 px, left rail at 900 px and above; `aria-current`; labels allowed to wrap or hide at large text. |

### 3. Layout and brand

- **Month hero:** the money at stake this month, a stacked progress meter, days left, and a "Behind" count. Goal cards follow, sorted by urgency.
- **Brand voice:** a calm, ledger-like precision. Use the deep blue for trust, generous whitespace and tabular numbers, and keep green only for "earned" moments.
- **App icon:** a new mark that signals rewards or money and progress, not a to-do check.
- **Fonts:** self-host them to make the "nothing leaves your device" promise literally true.

---

## Appendix: measured data

**Axe** (light and dark, 10 routes):
- `aria-prohibited-attr` ×3 on History;
- `color-contrast` ×9 on Offers (bank badge, 4.35:1);
- `label` and `aria-allowed-role` on the amount dialog;
- no other violations.

**Keyboard order on Month:** Previous month → Next month → Settings → condition rows, each followed by its quick action → checkbox → checkbox label (duplicate) → Add a goal → five tabs.
- The order is logical.
- Focus on the last card is hidden under the tab bar.

**Targets under 44 px:**
- month-nav and reorder buttons: 36×36;
- History month headers: about 23×17;
- filter and kind pills: 40 px tall;
- the checkbox: 28×28;
- source links: 20 px tall.

**Reflow:** no horizontal scroll at 320, 768 or 1280 px. At a 195 px viewport (200% zoom) the header and tab labels overlap.
