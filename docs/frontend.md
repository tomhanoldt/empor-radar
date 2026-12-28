# Frontend (`app/` — SvelteKit + Tailwind)

The app is a **SvelteKit 2 / Svelte 5 static site** built with Vite and prerendered to `dist/`. 
The prerendered HTML shell stays **byte-identical** across data refreshes; runtime data is fetched
client-side via TanStack Svelte Query.

**Sources to edit:** `app/src/` (Svelte components, TypeScript model, styles). Never hand-edit `dist/`;
it is generated. See [data-contract.md](data-contract.md) for the data.json schema.

## Data loading layer

- **`app/src/lib/data/loaders.ts`** — Svelte Query `createQuery` hooks:
  - `useData()` fetches `/data.json`, parses it through the zod `DataFile` schema from
    `schema/data-contract.ts`, caches, and handles loading/error states.
  - `useDistricts()` fetches `/districts.json` (map geometry).
  - Both use `refetchInterval` (15 minutes) + `refetchOnWindowFocus`, so an open page auto-updates
    when a deploy swaps `data.json`.
  - A parse error becomes a query error; the last-good cache stays shown (the app doesn't crash).
- **`app/src/lib/state.svelte.ts`** — Svelte 5 runes store (`AppState`): league switcher state,
  league data derived from the query (current league, teams, matches, etc.), live/done decorations
  via a 1 s `$now` tick, and localStorage persistence (`empor-league`, `empor-map-<key>`).

## Pure TypeScript model

**`app/src/lib/model/`** contains the pure-TS computation (ratings, prediction, standings, schedule,
venue/map projection), kept as unit-tested functions (no Svelte coupling, no side effects):

- **`standings.ts`** — `computeStandings()`: builds the league table from `results[]` + played
  `matches[]`, mirroring the scraper's `buildTable` (guarded by a parity test).
- **`predict.ts`** — NegBinom prediction: `predict(home, away)` → 1X2 percentages. Same as the
  scraper's model. Ratings/diagnostics computed offline and shipped in `data.json`, only rendered
  here.
- **`schedule.ts`** — `leagueGamesList()`: merges Empor's `matches[]` + `results[]`/`fixtures[]`
  from all teams, deduped, with live/done/upcoming states.
- **`teams.ts`** — `teamSheet()`: a team's upcoming opponents, home venue, crest fallback.
- **`homegames.ts`** — `upcomingHomeGames()`: running + next-14-days matches from `homeGames`;
  `recentHomeGames()`: the finished ones of the last 7 days; `clubView()`: a match
  seen from our team. How long a match counts as live depends on the age class.
- **`venues.ts`** — venue markers: next/upcoming/past/extra, per `venueMark()`.

All are unit-tested via Vitest (no network, deterministic).

## Validation & testing

- **ESLint** — flat config (`eslint.config.js`): `typescript-eslint` (type-aware via `projectService`),
  `eslint-plugin-svelte`, strict rules, zero warnings. Runs on `app/` + `scraper/src/` (Biome stays
  scraper-only).
- **Prettier** — via `prettier-plugin-svelte` + `prettier-plugin-tailwindcss`. Enforced in `make check`.
- **`svelte-check`** — Svelte/TypeScript diagnostics.
- **`tsconfig.json`** (app) — strict (`strict: true`, `noUncheckedIndexedAccess`,
  `verbatimModuleSyntax`), DOM lib, SvelteKit paths aliased.
- **Vitest + `@testing-library/svelte`** — unit tests for model functions (deterministic, no network)
  and component tests for views/overlays (user interactions, state changes). Run via `make app-test`.

## Components and state

- **`Shell.svelte`** — Header (Empor crest + club selector), D I / D II / Heimspiele switcher
  (`HOME_KEY` in `state.svelte.ts`; it replaces the spotlight, tabs and league views),
  segmented nav (desktop all-visible, mobile one-at-a-time), theme toggle, subline/footer.
  Uses `AppState` from context to switch leagues.
- **`Overlay.svelte`** — Sheet stack (back/close/esc), hosts `TeamSheet`, `MatchSheet`,
  `VenueSheet`, `ExtraSheet` + shared blocks (`OddsBig`, `CompareBlock`, `StrengthBlock`).
- **Views** (`app/src/lib/components/views/`) — one Svelte component per section:
  - **`Spielplan.svelte`** — Empor schedule + non-league games, merged chronologically. Filter:
    Alle/Nur Liga. Next-match spotlight with live countdown pill. Rückrunde divider dormant.
  - **`Karte.svelte`** — Self-drawn SVG from `districts.json` (Berlin boundaries, near-Mercator
    projection). Venue markers: next (orange, large), upcoming (blue), past (grey), extra-only
    (violet). Legend, zoom buttons, pan/zoom/pinch gestures (mouse drag, 1-finger, 2-finger iOS
    pinch events). Per-league persisted zoom/pan.
  - **`Tabelle.svelte`** — League table (client-computed standings), sortable columns, form pills,
    data-warning icon.
  - **`Ligaspiele.svelte`** — All league games (Empor + others), day-grouped, played→upcoming
    boundary with auto-scroll, fuzzy team search, live/forecast/1X2 percentages.
  - **`Heimspiele.svelte`** — Upcoming matches of all club teams at the home ground, in the
    row design of the schedule (opponent, our team as a chip, competition, pitch); in one scroll
    box with the results of the last 7 days above them: it opens at the next match
    (`NowSep` strip). The button is hidden without `homeGames` data.
- **Badge.svelte** — Renders `<img src="/logos/…">` with fallback to a coloured monogram (no
  crest file). Self-hosted font glyphs for the monogram (Tailwind, no external requests).

## Time handling

Kickoff times are stored as Berlin wall-clock. **Displayed** times are converted to the viewer's
browser timezone + locale via `matchInstant()` (DST-aware) — a Berlin viewer sees the unchanged time,
a remote viewer their correct local time. **Comparisons** (live/done status, Ligaspiele boundary,
live window) use absolute instants or Berlin wall-clock via `berlinNowWall`, so the logic is correct
regardless of timezone.

**Live/done rules:**
- `lgDone()` = result exists OR kickoff + 80 min is past (Berlin wall-clock).
- Date-only games count as done once their Berlin day is over.
- The Ligaspiele list is sorted done-first, then upcoming, with a pulsing "now" marker at the boundary.
- A game is `lgLive()` if kickoff is reached and not yet finished.

## Design & styles

**Tailwind v4** with CSS-variable tokens (ported from the old design):
- **Color palette:** Empor blue (`--brand`), orange (`--next`) for "next / now", semantic
  win/draw/loss colors. Light/dark variants via `@media (prefers-color-scheme)` + `[data-theme]`
  attribute toggle.
- **Fonts:** Space Grotesk (display) + Inter (body), **self-hosted via `@fontsource`** (no external
  requests, DSGVO requirement). Weights: Inter 400/500/600/700, Space Grotesk 500/600/700.
- **Layout:** Desktop (>820px) = all views stacked and visible; mobile = segmented nav shows one
  view at a time.
- **Components:** Single-color SVG icons (`currentColor`), light/dark toggle in header,
  `text-wrap`-friendly headings.
- **Styles:** `app/src/lib/styles/ported.css` (themes, shared utilities) + component-scoped Svelte
  `<style>` blocks + Tailwind utilities in `<script>` context classes.

## Building and testing

**Build:** `make app-build` prerendered the SvelteKit shell to `dist/`, bundles JS/CSS (hashed for
cache busting), and copies `public/` assets. Network-free, reproducible in Docker.

**Development:** `make app-dev` starts the Vite dev server with HMR at `http://127.0.0.1:5173`,
auto-reloads on source changes.

**Testing:** 
- Unit tests (`make app-test`) via Vitest: model functions, component interactions.
- E2e tests (`make app-e2e`) via Playwright: core flows against the built `dist/`.
- All tests run in `make check`.

**Linting:** `make lint` runs ESLint (flat, type-aware) + Prettier + svelte-check on the app code.
Zero warnings required.

## Adding to the UI

Most changes are **data**, not code (a `leagues[]` entry in `scraper.config.json`, a `venueNames`
or `nameToKey` entry — see [scraper.md](scraper.md)). When you do edit components or the model,
run `make app-test` (model unit tests included), `make lint`, and `make app-e2e` before committing.
The data.json schema is the contract between scraper and app — keep both sides in sync via
`schema/data-contract.ts`.
