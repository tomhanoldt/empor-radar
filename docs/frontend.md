# Frontend (`src/template.html` + `src/client/`)

Two sources build to the self-contained `dist/index.html`:

- **`src/template.html`** — the page shell (HTML + CSS) and the generated data block (the first
  `<script>`: `GENERATED_LEAGUES`/`SCRAPED_LOGOS`/`DISTRICTS`). It carries a `__CLIENT__` marker in a
  second, empty `<script>`.
- **`src/client/`** — the app as **real TypeScript**: `app.ts` (all the logic), `types.ts` (the data
  shapes it consumes) and `globals.d.ts` (ambient declarations for the data-block globals + the iOS
  gesture event). `app.ts` imports **types only**, so `build.ts` can strip its types with
  `Bun.Transpiler` (no bundling, no module/IIFE wrapping) and drop the resulting vanilla JS into the
  `__CLIENT__` marker. Because there is no wrapper, the inlined code runs in the same global
  classic-script scope as the data block, and the inline `on*` handlers in generated HTML resolve to
  its top-level functions (also listed on `window` at the end of `app.ts`) — exactly as a hand-written
  `<script>` would.

**Edit `src/template.html` and `src/client/`, never `dist/index.html`.** For the injected data shapes
and the `AUTO:*` / `__CLIENT__` markers, see [data-model.md](data-model.md).

## Type checking

`app.ts` is checked under **`tsconfig.client.json`** (extends the strict base, but with the browser
`lib` = DOM instead of `bun-types`; `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` are
relaxed because the client leans on dense dictionary access and rows spread from optional scraped
fields). `make typecheck` runs both configs. Biome lints it too; a scoped override in `biome.json`
turns off four **style-only** rules (`useSingleVarDeclarator`, `useTemplate`, `noForEach`,
`useOptionalChain`) for `src/client/**`, matching the deliberately terse DOM style — every
correctness/suspicious rule stays on. (A few comments in `app.ts` are still German, carried over from
the pre-TypeScript source.)

## Engine basics

- `LEAGUES` is built from the injected `GENERATED_LEAGUES`; the title switcher and per-league map
  state come from it. `loadLeague(key)` sets the active league, merges the shared crest pool
  (`SCRAPED_LOGOS`) and `links` into `teams`, and resets caches. Switcher state and map zoom/pan
  persist per league in `localStorage` (`empor-league`, `empor-map-<key>`).
- The prediction model (`computeRatings` / `predict`) runs here — see
  [prediction-model.md](prediction-model.md).

## Views

Four sections. On **desktop** (>820px) they stack and are all visible; on **mobile** the segmented
nav (`#seg`, `showSec`) shows one at a time.

**Time handling.** Kickoff times are stored as Berlin wall-clock. Every **displayed** time goes
through `localTime(date, time)` (via `matchInstant`, which resolves the Berlin wall-clock to a real
instant, DST-aware, then formats in the viewer's browser timezone + locale) — a Berlin viewer sees
the unchanged Berlin time, a remote viewer their correct local time. Every **comparison** —
countdown target and next/live/done status (`decorateMatches`), the Ligaspiele boundary and live
window (`lgDone`/`lgLive`) — uses absolute instants (`matchInstant`) or Berlin wall-clock
(`berlinNowWall`), so the logic is correct regardless of where the viewer is.

### Spielplan (schedule)
Empor's league games (`matches[]`) **plus** non-league games + tournaments (`extra[]`: scraped
cup/friendlies and hand-entered `manualGames` — see [scraper.md](scraper.md)), merged
chronologically. A **filter** (`#spFilter`, "Alle" / "Nur Liga", per-viewer in `localStorage`) hides
the non-league rows; it only appears when the league actually has any. League rows show the
opponent's crest + the opponent-adjusted forecast bar and open the team sheet / match detail; extra
rows show a neutral monogram badge + a competition chip (`.comp-tag`: Pokal / Freundschaft /
Turnier), **no forecast**, and open a light detail (`openExtraDetail`). Tournaments (`empHome:null`)
drop the home/away tag and show their title. The single **next** game across both (`firstUpcoming`)
is highlighted orange (`.mrow.next`) and drives the **"next game" box** at the top: a league game
shows the forecast + a "Ligaspiel" chip, a non-league one shows its competition chip (and any `note`)
with **no** forecast. Both carry the live countdown badge ("Live" / "Beendet" states). Tapping a
league row selects it on the map (the map stays league-only). Same height as the map on desktop,
full height on mobile.

### Karte (map)
Self-drawn inline **SVG** (district polygons + projected markers) — the CSP blocks external tiles
and remote images, so no Leaflet/OSM. It is **venue-centric** (`venueMark`): every venue with a
league game **or** a non-league game/tournament gets a marker. Marker size/color encodes timing:
next game (orange, large), upcoming (blue, larger the closer), played (grey, small), and a venue with
**only** non-league games/tournaments gets a distinct violet marker (`--extra`, own legend entry).
A venue that hosts both (e.g. the home ground) keeps its league marker and lists the tournaments in
its popover ("Turniere / weitere Spiele"). Google-Maps route links use the venue's exact `address`;
marker lat/lng is only for placement. Zoom/pan persist per league; pinch-zoom on mobile.

### Tabelle (standings) — computed client-side
`table[]` is **not** shipped. `computeStandings()` builds the table in the browser from `results[]`
+ played `matches[]`, mirroring the TS `buildTable` (guarded by a parity test — see
[prediction-model.md](prediction-model.md#parity-test)). It is cached (`STAND`, reset in
`loadLeague`). Rows are fully clickable → team sheet (`openTeam`), which shows the team's
"Heimspielort" (from `teamVenues`/`venues`) with a Google-Maps link. When the scraper's
cross-source check set `meta.dataWarning` (see [scraper.md](scraper.md#data-integrity--why-the-guards-exist)),
a discreet amber warning icon appears next to the "Tabelle" heading (hover = tooltip, tap = reveals
the note); otherwise it stays hidden (`renderTblWarn`).

### Ligaspiele (all league games + forecasts)
`renderLeagueGames()` lists **every** league game — Empor's `matches[]` + other teams' `results[]`
(played) + `fixtures[]` (upcoming) — grouped by date, styled like the standings table. Because
`predict(home, away)` is general, every pairing gets a forecast for free:

- **Played** games show the real score; **upcoming** games show the **kickoff time** (in the
  viewer's browser timezone + locale — Berlin viewers unchanged, others correctly converted) plus a
  compact 1X2 percentage bar + the expected result. A game that is **live** (kickoff reached, not yet
  finished) shows a red blinking **"Live"** with a red edge stripe. Clicking a row opens the match
  detail (`openMatchDetail`), general (Empor games keep the Empor view; opponent-vs-opponent use a
  neutral 1X2 view).
- Filters: **Alle / Kommend / Gespielt** buttons **and** a **fuzzy team search** in the header
  (`lgFuzzy` — subsequence match on normalized names, e.g. "bpankow" → "Borussia Pankow 1960").
- The list is a **capped, scrollable** container and **auto-jumps to the "now" transition** — an
  orange pulsing node on a fading hairline (the same accent as the next-game marker), with the
  chevrons pointing down to the upcoming games. A 60 s timer re-renders the list only when a game's
  live/done state flips (scroll position preserved).

Rules that keep the transition correct:

1. **Dedup** — a game should never appear as both a result and a fixture. `leagueGamesList()` drops a
   fixture whose pairing already has a result (guards against a stale fupa-fallback fixture or any
   source overlap), so no game shows twice.
2. **"Done" = result exists OR kickoff + `MATCH_DURATION_MIN` (80) is past**, compared in **Berlin
   wall-clock time** (`lgDone` via `berlinNowWall`/`wallMs`, so the boundary is correct regardless of
   the viewer's timezone); date-only games count as done once their Berlin day is over. The list is
   sorted **done-first, then upcoming** (each chronological), so the single marker is a clean cut even
   when a matchday has both finished and pending games. `lgLive` marks the in-progress window.

## Design

Empor blue accent (`--brand`), orange (`--next`) for "next / now" timing, semantic
win/draw/loss colors. Header = blue banner with an original SVG crest (**not** a real club logo).
Single-color SVG icons (`currentColor`), light/dark toggle, `text-wrap`-friendly headings. Fonts:
Space Grotesk + Inter via Google Fonts (the one CSP-allowed external stylesheet). Theme is
token-based; both light and dark are defined.

## Adding to the UI

Most changes are data, not code (a `leagues[]` entry, a `venueNames` or `nameToKey` entry — see
[scraper.md](scraper.md)). When you do edit the engine, keep the shipped model in sync with its
adapter (the parity tests will fail otherwise), and run `make check` + `make e2e` before publishing.
