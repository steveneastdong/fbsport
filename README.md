# StarSpeed Sports H5

A mobile sports front end built with Vue 3, Vite and Pinia. Development, builds and previews default to the read-only FB client.

Configure the local gateway in `.env.fb.local` using the [FB setup guide](docs/FB-API.md). H5 mode uses an authorized session. Data mode supports merchant signing.

```bash
npm install
npm run dev
# Run checks separately
npm test
npm run build
npm run preview
```

`npm run build` writes the FB client to `dist/`. Both `dev` and `preview` run the local gateway. For [Vercel deployment](docs/FB-API.md#vercel), deploy the repository root so the API functions and media proxy ship alongside the static files. The existing `:fb` commands remain available.

[H5 功能对照与实施记录](docs/H5-GAP-ANALYSIS.md)

## Mobile demo

For simulated data use `npm run dev:demo`, `npm run build:demo` and `npm run preview:demo`. Demo builds go to `dist-demo/`. Sign in with `demo` / `123456`.

- `#/bet` opens the sports home. Search spans sports and esports. The early calendar covers a sampled 72-hour schedule, with dates grouped by local midnight.
- The insights panel summarizes simulated home fixtures. There is no prediction service.
- Historical records use settlement time and the odds format at submission. Legacy data falls back to creation time and decimal odds.
- Put licensed club or league badges in `src/assets/badges/` using the lowercase English name with hyphens, e.g. `man-city.svg`. SVG, WebP and PNG are supported. Missing images use a generated shield.
- Traditional Chinese uses a generated character table and phrase overrides in `src/i18n/traditional.js`. On macOS regenerate the table after changing the vocabulary with `swift scripts/traditional.swift > src/i18n/characters.js`.

## Structure
- `src/mock/data.js` — sports, leagues and teams, selection labels, seeded settled bets
- `src/mock/engine.js` — match engine (replace with a real API later). Each league starts a new round every 30 minutes and matches run on an accelerated clock: football ≈16 min, basketball ≈13 min, tennis game by game, volleyball and table tennis (best of 5) and badminton / beach volleyball (best of 3) point by point, snooker and Chinese 8-ball frame by frame, baseball half-inning by half-inning (extra innings, walk-off), cricket / eCricket over by over (T20 / T10, chase ends when the target is passed), golf hole by hole (18-hole head-to-head, fewer strokes wins); American football and rugby reuse the basketball model with chunked scoring (7 / 3, 7 / 5 / 3), water polo the basketball model with draws, floorball the football model in three periods. MMA / boxing round by round (finish hazard per round), darts leg by leg, F1 / MotoGP / cycling / IndyCar as head-to-head matchups on finishing position (random walk from the grid), prediction and specials as yes / no events (probability path on the log-odds scale), Olympics / Asian Games reusing the basketball / football models. Match IDs: leagues beyond the 32nd are offset by 500,000,000; futsal and ice hockey reuse the football model (ice hockey in three periods), handball reuses the basketball model with draws, esports map by map (BO3/BO5). Leagues of sports added later (id > 5) are appended in id order after the first five esports games. Additional games are appended after those sports to keep match IDs stable. Scores, in-play odds and results are derived deterministically from match ID + time, so they survive a page reload.
  - Lifecycle: Early → Today → In-Play → FT, automatically; markets suspend briefly after a goal and all close at full time.
  - In-play pricing: Poisson model on the remaining time for football (Asian handicap counts only goals after the bet), normal approximation for basketball/tennis/volleyball/table tennis/badminton (tennis set handicap and volleyball / table tennis / badminton winner use set-by-set probabilities), series probabilities for esports.
  - Auto-settlement: sports, esports and virtual bets pay out as soon as results are in (Half Won / Half Lost / Push supported, parlays settled leg by leg); each bet shows the final score.
  - System bets: with 3+ selections the slip also offers every 2-Fold, 3-Fold… combination and the full system (e.g. 3 legs = 3串4, 4 legs = 4串11); stake is per bet, each combination settles on its own, and cash-out values each combination.
  - More football markets: Double Chance, Draw No Bet, 1st Half 1X2, Half-time/Full-time, First Goal / Goal N (settles as soon as the goal is scored), Total Goals bands, Home / Away Team Goals O/U — under the Goals / Half tabs of the match page.
  - Live tracker (`src/components/LiveTracker.vue`, `trackerAt` in the engine): football-type sports get an animated pitch (rink / indoor court for hockey, futsal, floorball) with attack / dangerous attack / shot / corner / card / goal states and match stats (attacks, possession, shots, corners, cards) consistent with the real goals; basketball-type sports get a court with scoring events and 3PT / 2PT / FT / biggest-lead stats. Finished matches keep the stats panel.
  - Asian / International view: quick toggle in the home filter bar (Asian = handicap & O/U first + Hong Kong odds, International = 1X2 first + decimal odds), plus a quick odds-format menu.
  - Side-menu settings (as on the reference site): reserve-bet deduction (deduct when placed, or only when filled — fails if balance is short), odds rise/fall colours (red-up/green-down or the reverse; only odds arrows/flash, not win/loss colours), editable quick-stake amounts for singles and parlays (used by the bet-slip keypad), and default sorting (shared with the home filter bar).
  - Betting simulator (`/simulator`, side menu → Have a try): 1X2, handicap (lines 0 to 2, results computed with the engine's `ahResult`, so split lines show win/lose half correctly) and over/under (adjustable total goals), plus randomly generated practice questions with explanations.
  - Team draws use a deterministic Fisher–Yates shuffle (`shuffle` in data.js) — never `sort(() => rand() - 0.5)`, which V8 evaluates differently before and after JIT optimisation.
  - Football corners / bookings: Corners Handicap, Corners O/U, 1st Half Corners O/U, Bookings Handicap, Bookings O/U, with live counts on cards and the match page (own random stream, so goals and existing odds are unchanged).
- `src/mock/virtual.js` — Virtual Sports engine (football every 3 min, horses every 2 min, greyhounds every 90 s; results seeded by event ID, settled when the event ends)
- `src/mock/esports.js` — esports games and leagues
- `src/mock/outright.js` — outrights engine. Each league runs rolling "seasons" (shortened for the demo: football 2 h, basketball/esports 90 min, tennis 1 h). Odds converge towards the final standings during the season; at the deadline betting closes, the final ranking is published and Winner / Top 4 / Relegation / Reach the Final bets settle automatically.
- `src/mock/notices.js` — announcements and promo banners
- `src/mock/help.js` — Sports Rules and Betting Guide content (matches the real settlement logic)
- `src/i18n/` — English / 简体中文 / 繁體中文 / Tiếng Việt. English text is the key: `t('In-Play')`; numbers are templated automatically (`'Game 2'` → `'Game {0}'`), team/league names come from `names.js` (whole-word match). Dictionaries are split per area (`core`, `data`, `views`, `help`; `zz-final.js` settles conflicts, `zz-ref.js` holds the reference site's wording and wins over both). `en/ui.js` maps internal English keys to the reference site's English display wording (Live, Soccer, HDP, Cashout, Book…) so stored bets keep their keys. Long content (rules, guides, notices, promos) is per-locale data. In dev, untranslated strings are collected in `window.__i18nMiss`.
- `src/stores/app.js` — user, balance, settings, bet slip, bet records, live feed, settlement
- `src/views/` — Login, Sports home, Search, Insights, Virtual, Esports, Match detail, My Bets, Results, Announcements, Promotion, Help Center, Guide
- `src/components/` — match card, odds button, bet slip (keypad), side drawer, notice bar/popup, VR screen, help tools

## Features
- **Languages**: English / Simplified Chinese / Traditional Chinese / Vietnamese (brand: StarSpeed Sports / 星速体育 / StarSpeed Thể Thao), switch from the side menu or the login page (defaults to English). Bets placed in one language display in any other.
- **Sports home**: In-Play / Today / Early / Parlay / For You / Popular / Favorites / Outrights tabs, sport filter, league filter, featured carousel.
- **For You**: Up to 50 picks based on leagues you bet on, favorites and popularity; "Refresh picks" rotates them.
- **Popular**: popular matches, with a popular-league row as the second filter.
- **Outrights**: countdown to the deadline; after closing, shows the champion and final standings. Results → Outrights lists every season's winners.
- **Cash Out**: open bets are valued at stake × placed odds / current odds (minus 5%) and settled after a second confirmation; whether value changes are auto-accepted follows the "Cash-out changes" setting.
- **Reserve Bet**: tap "+Reserve" in the bet slip and set target odds above the current price; the stake is frozen and the bet fills when the odds reach the target. Refunded if not filled within 30 min, at kick-off (pre-match reservations), or when cancelled.
- **Results**: choose a local date and search sports, outright or virtual results. Sports results can be sorted by time or paged within each league.
- **Announcements**: scrolling notice bar on Sports and Esports (important notices in red, unread dot), list page with categories, unread counts and "Mark All Read"; important notices pop up once after login; closed outright seasons generate result notices.
- **Banners**: promo slides first, featured matches after; autoplay (paused on hover); promo pages link straight to the feature (`/?tab=today`, `/esports?tab=outright`).
- **Help Center** (side menu → Sports Rules / Betting Guide): rules grouped as General / Markets / Sports / Features with search highlighting and deep links (`/help?tab=rules&sec=hcp`); built-in handicap / over-under calculator (quarter lines, in-play base score) and odds-format converter; 6 step-by-step guides with a "Try it" button.
