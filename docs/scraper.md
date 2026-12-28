# Scraper

`scraper/src/` turns the two data sources (fupa + fussball.de) into validated `public/data.json` and
populates `public/logos/` (crest files). It is TypeScript/Bun, adapter-based, and pure/offline
except for the network calls in the adapters (all unit tests are network-free).

Entry points:
- **`main.ts`** — generate every league in `scraper/scraper.config.json` and write validated
  `public/data.json`. The schema is `DataFile` from `schema/data-contract.ts`.
- **`import-logos.ts`** — fetch missing club crests from fupa into `public/logos/`.

```bash
make scrape-ts              # = bun run scraper/src/cli/main.ts
make validate-data          # = bun run scraper/src/cli/validate-data.ts (deployment gate)
make import-logos           # fetch crests into public/logos/
```

See [data-contract.md](data-contract.md) for the data.json schema and [data-model.md](data-model.md)
for the `League` structure.

## Files (thematic folders under `scraper/src/`)

| Folder / file | Role |
| --- | --- |
| **`cli/`** | Runnable entrypoints: `main.ts` (generate all leagues → write `public/data.json`), `validate-data.ts` (zod-validate `data.json`; deployment gate), `backtest.ts`, `import-logos.ts`. |
| **`pipeline/`** | Compose: `generate.ts` (one league from both sources), `homegames.ts` (all club matches at the home ground → `homeGames`), `datafile.ts` (write validated `public/data.json` via the `DataFile` zod schema from `schema/data-contract.ts`). |
| **`adapters/`** | External data sources: `fupa.ts`, `fussball.ts` (schedule/results/fixtures, per-match venue, match `/spiel/{id}` URLs, team links; matchplans cached per team-id), `clubplan.ts` (club-wide match plan, for `homeGames`), `openapi.yaml` (fupa endpoint reference). |
| **`io/`** | Low-level fetch/decode: `http.ts`, `geocode.ts` (Nominatim, **cache-first**), `geocache.ts` (persistent address→coords cache), `fontdecode.ts` (fussball WOFF). |
| **`models/`** | Prediction-model adapters, `metrics.ts`, backtest. See [prediction-model.md](prediction-model.md). |
| **`config.ts` · `types.ts`** | Config load/validate, scraper-internal types (pipeline stages, adapters). |

The config lives in the scraper workspace as **`scraper/scraper.config.json`** (configuration, not
code; the scraper runs with the repo root as cwd, so it reads it from there). The
**data contract** lives at **`schema/data-contract.ts`** (the zod schema that scraper produces and
app consumes).

## Config-driven leagues (`scraper.config.json`)

Every league is fully generated and written as one entry in the `leagues[]` array of `public/data.json`.
The app reads it via Svelte Query and builds the title switcher from it.

**Adding a team = one entry in `leagues[]`** with only:

```json
{ "key": "d3", "switchLabel": "D III",
  "competitionSlug": "…-hinrunde", "fussballTeamId": "…" }
```

`leagueLabel` (the matchplan competition filter, e.g. `"Landesliga"`) is required per league.
Everything else is derived:

- `title` = `"SV Empor Berlin " + switchLabel` (override via `title`).
- `kicker` from the fussball.de matchplan header (`deriveLabels`; override via `kicker`).
- `palette` from the global default (override per league via `palette`).
- `nameToKey` — optional, only for fussball.de opponent names the fuzzy matcher misses; the
  scraper logs which ones need it.
- `manualGames` — optional, hand-entered non-league games / tournaments (see below).

**Team keys = fupa `clubSlug`s** (our club → `emporKey`, `"empor"`). There is no hand-maintained
key map. Global config keys: `apiBase`, `matchesPath`, `fussballMatchplan`,
`fussballClubMatchplan`, `fussballClubId`, `homeGround`, `logoSize`, `logoDir`,
`templateFile`, `browserUserAgent`, `requestDelaySeconds`, `emporKey`, `emporClubSlug`, `season`,
`seasonVon/Bis`, `modelConfig`, `palette`, `venueNames`.

### Manual games & tournaments (`leagues[].manualGames`)

For things fussball.de does not list (e.g. tournaments), add manual entries. Two scopes:

- **Club-wide** — the top-level `manualGames` (next to `venueNames`): added to **every** league
  (D I **and** D II). Use this for events both D squads attend (the two tournaments live here).
- **Per league** — `leagues[].manualGames`: only that team's schedule.

They show in the **schedule** and the **"next game" box** only — never in the table/model/map/
Ligaspiele (those stay strictly league-only). A `title` makes an entry a **tournament** (no
home/away, shown by its title); otherwise it is a **game** against `opponent`. The venue (name +
address) is geocoded like any other.

```json
"manualGames": [
  { "date": "2026-10-16", "time": "14:30", "title": "Mossepokal 🏆", "comp": "Turnier",
    "venue": { "name": "Friedrich-Ludwig-Jahn-Sportpark", "address": "Cantianstraße 24, 10437 Berlin" },
    "note": "gegen versch. Berliner D-Mannschaften · Treffen 14:00, Ende 18:30" },
  { "date": "2026-10-11", "time": "10:30", "opponent": "Hertha BSC", "home": true,
    "comp": "Freundschaft", "venue": { "name": "…", "address": "…" } }
]
```

Fields: `date` (required), `time`, `opponent` **or** `title`, `home` (game, default `true`), `comp`
(default `"Turnier"` if `title` else `"Freundschaft"`), `venue {name,address}`, `score`, `url`,
`note`. Non-league games fussball.de **does** list (friendlies/cup in Empor's matchplan) are picked
up automatically — no manual entry needed.

## Data sources — one consistent basis per league

- **fupa API** — **team identity** (clubSlugs = keys, names, short) and **club crests** (fetched by
  the separate import task, see below). It is also a **fallback** for results/fixtures. That is all:
  labels and venues no longer come from fupa.
- **fussball.de** — the **complete** Empor schedule (matchplan widget), the **league label/kicker**
  (matchplan header), **the per-match venue** (each match's detail page `/spiel/{id}` →
  `<a class="location">` name + address) and **every team's home venue** (derived from these
  per-match venues: Empor's away games already give the opponents' grounds, the rest need one
  home-game detail each). Re-fetched every scrape so venue/kickoff changes on **upcoming** games are
  picked up. Match scores here are **font-obfuscated** and decoded via the embedded WOFF (fontkit;
  digit glyphs named `zero`…`nine`). Also **all other teams' games** (`fetchLeagueGames`): Empor's
  matchplan links every opponent's fussball team-id, so each team's matchplan is fetched and deduped
  by match-id — played games (with a decoded score) feed `results[]`, future ones (no score, dated
  today-or-later) feed `fixtures[]`. fussball's matchplans reach season-end, so fixtures have far
  more lead time than fupa's short PRE list. Goal counts on fupa are **not** font-obfuscated.
  **Non-league** Empor games in the matchplan (cup/friendly) go to `extra[]` (schedule-only).
- **Geocoding** (`geocode.ts` + `geocache.ts`) — the venue address → lat/lng via OpenStreetMap
  Nominatim, at scrape time (≤1 req/s). Coords are embedded; the shipped artifact never fetches.
  **Cache-first:** resolved coordinates are kept in a committed `scraper/geocache.json` (key = normalized
  address), so a known venue is served from the file with **no network call** — Nominatim is only
  hit for a brand-new venue. The cache is **additive**: entries are added or updated, **never
  deleted** (do not hand-edit or prune it), and written back only on change. This makes refreshes
  resilient: a Nominatim outage or **429 rate-limit** can neither block an update nor wipe the map.
  An HTTP error is **not** swallowed — it throws, and the run aborts with the last-good data intact
  (a safety net in `cli/main.ts` also aborts if a league resolves 0 venues). The scheduled deploy job
  commits `scraper/geocache.json` in the same commit as `public/data.json` (they change together
  each scrape). The cache is scraper-internal — the app never reads it; coordinates reach the app
  already embedded in `data.json`, so the cache does not belong in the served `public/`.

**Consistency:** table/model build from all known league results; Empor dates + all venues come from
fussball.de, with fupa only as the identity backbone and a results fallback. Non-league games
(scraped cup/friendly + hand-entered `manualGames`) live in `extra[]` and never touch the model.

### Home games of the whole club (`homeGames`)

The "Heimspiele" view needs every team of the club. fussball.de's **club match plan**
(`ajax.club.matchplan`, the "Spielplan" tab of the club page) returns all of them, venue included, in
**one request**. Only the club id is configured (`fussballClubId`), so new teams need no maintenance.

- The ground is matched by **address** (`homeGround.address`); the name carries a changing pitch code
  (KR1, KR2, NR1, …), which becomes `pitch`.
- Dropped rows: byes (`spielfrei`), called off matches (`Absetzung`) and the pointer a moved match
  leaves at its old date (the match has its own row at the new date).
- **An unknown club id answers HTTP 200 with an empty body.** The parser therefore throws unless it
  finds the plan's table, and also when the response is truncated or no row can be read.
- If anything fails, the run logs a warning and keeps the previous `homeGames` block with its old
  `updated`; the league update is not affected.
- 28 days are stored for a 14-day view, because the scheduled scrape only runs twice a week (Friday
  and Monday night). The last 7 days are stored too, with their results.
- Scores are font-obfuscated with one font per response. If it cannot be decoded, only the scores are
  missing. Suffixes: `nE`/`nV` (penalties/extra time), `W`/`U`/`V` (result set by the association).
- Matches of **other** clubs at the ground are not included, nor are `manualGames`.

### Per-match venue ≠ home stadium

A home game can be played somewhere other than the club's registered ground, and **fupa wrongly
defaults to the registered home ground**. fussball.de carries the DFB-official venue per match, so
**fussball.de wins**; the fupa home venue is only the fallback when fussball.de gives no location or
geocoding fails. (Real example: an Empor "home" game at Rennbahnstraße, not the Cantian stadium.)

## Club crests (files, not base64)

Crests live in **`public/logos/<clubSlug>.png`**, one file per club, committed to the repo.
Because team keys *are* clubSlugs, a club that plays in both leagues (e.g. `empor`,
`borussia-pankow-1960`) has exactly **one** file — no duplication.

- **`make import-logos`** (`import-logos.ts`) fetches missing crests from fupa into the store
  (`ARGS=--force` re-fetches all). Run it once when a new club appears or a crest changed, then
  commit the PNGs. `make scrape-ts` warns which clubSlugs are missing a crest file.
- **`main.ts` checks each clubSlug's crest file existence** and sets `Team.logo` to the filename
  (e.g. `"borussia-pankow-1960.png"`) if present, or omits the field if absent. The file is served
  from the site root: `<img src="/logos/{Team.logo}">`. The app renders a coloured monogram fallback
  when `logo` is absent (CSS-only, no external request). No more base64 encoding.

## Validation: `make validate-data` (deployment gate)

After `make scrape-ts` writes `public/data.json`, the deployment workflow (`deploy.yml`) runs
`make validate-data` (see `scraper/src/cli/validate-data.ts`):

1. Read `public/data.json`.
2. Parse it through the zod `DataFile` schema from `schema/data-contract.ts` — fails loudly with the
   offending path/field on any mismatch (type error, missing required field, etc.).
3. **Cross-checks beyond shape:**
   - Every `match.home`/`match.away`/`results[].*`/`fixtures[].*` team key exists in `teams`.
   - Every `teamVenues` value and `match.venue` exists in `venues`.
   - Every `Team.logo` filename exists in `public/logos/`.
   - All `leagues[].key` are unique.
   - At least one league with non-empty `teams` (the "not empty" guard).
4. Exit non-zero on any failure → the deployment **aborts**, keeps the last-good `data.json` live,
   and does not deploy broken data to the site.

This is the hard gate between scraper output and live deployment. A corrupted scrape never reaches
the page.

## Data integrity — why the guards exist

Real incident: the fupa "rueckrunde" competition once served **fake results** (bottom team at
7:2 / 3:8) that briefly polluted the table and flipped a prediction 3:2 → 2:1. Current guards:

- Fetch **only the configured (Hinrunde) competition** — the bad source is structurally excluded.
- **Unknown teams** (foreign clubSlugs) are ignored.
- **Reject "played" games dated in the future** (impossible → bad data).
- **Rescheduled games** are deduped **preferring the scored entry**: a moved game appears twice in
  the matchplan under one `spielId` — an empty pointer at the old date and the real result at the
  new date. First-wins would keep the empty one and lose the result (`fetchLeagueGames`).

**Cross-source table check (WP1, implemented).** After building `results[]`, `generateLeague` fetches
the **official fussball.de standings** (`fetchTable` → the team page's `ajax.team.table` widget,
rank/club/points, not obfuscated) and compares each team's computed points to it (`crossCheckTable`).
Both sources are fussball.de, so a mismatch points at a parsing bug (font-decode, name-mapping,
dedup). On a discrepancy it **soft-flags** `meta.dataWarning` (a short note) — no build abort — which
the UI surfaces as a discreet warning icon + note on the table header (see [frontend.md](frontend.md)).
Unmappable official rows are skipped (no false alarm). (This check caught the rescheduled-game dedup
bug above.) fupa has no standings endpoint (all 404), so fussball.de is the only second source.

## Rückrunde (second half)

**fussball.de's Rückrunde is ingested automatically — no config change, no new IDs.** On fussball.de
a club's team is one *Mannschaft* (one `team-id`) that plays several competitions in a season
(e.g. Landesliga + Pokal); the Rückrunde is just another competition under the **same** `team-id`
(the Hinrunde `fussballTeamId` in `scraper.config.json`). So once the Berlin association publishes
the return-leg schedule (typically over the winter break), it flows through the existing pipeline
with no change: the matchplan is fetched for the same `team-id`, the `leagueLabel` filter
(`"landesliga"`/`"bezirksliga"` substring) matches "…St.1 **Rück**" exactly as it matches "…Hin",
and the season date window (`seasonVon`/`seasonBis`, into June) already covers the spring dates.
This is true for every team, so `fetchLeagueGames` picks up all opponents' return games too.

- **Leg tagging:** `generateLeague` sets `Match.rueck = true` on an Empor game whose competition
  header is the Rückrunde (`isRueck`, matches "Rück"/"Rückrunde"). The app draws the **"Rückrunde"
  divider** in the schedule before the first such game. `dedupLegs` keys on opponent + home/away +
  round, so a Hin and a Rück game never collapse into one.
- **Table/predictions:** the client computes these from all `results[]` + `matches[]`, so a full
  Hin+Rück double round-robin is simply more games summed — nothing to enable.
- **Visibility:** `make scrape-ts` logs the Rückrunde game count per league (`… N Rückrunde`), so
  the moment the return leg starts flowing is obvious. In the unlikely case fussball.de assigns the
  return leg a *different* `team-id` (not seen for this club — Pokal shares the Hin `team-id`), that
  count stays 0 after the schedule is clearly published; the fix is then to add that id as a second
  seed in the config. The Verein page (`fussball.de/verein/…`) lists each team's `team-id` +
  Staffel server-side, so the id is discoverable there.

**fupa's "rueckrunde" competition stays excluded.** It is filled with unusable data (foreign teams +
implausible "played" results) and is only a *fallback* source anyway; the config pins fupa to the
Hinrunde slug. fussball.de — the primary source — provides the real Rückrunde as described above.

The scraper writes to `public/data.json` exclusively, which the SvelteKit app fetches and renders
at runtime.
