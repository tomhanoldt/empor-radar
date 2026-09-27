# Scraper

`src/scraper/` turns the two data sources into the leagues + crest pool that get injected into
`src/template.html`. It is TypeScript/Bun, adapter-based, and pure/offline except for the network
calls in the adapters (all unit tests are network-free).

Entry point: `main.ts` — generate every league in `scraper.config.json` (repo root), then inject.
See [data-model.md](data-model.md) for the injected shapes and the markers.

    docker compose run --rm scrape-ts   # = bun run src/scraper/cli/main.ts

## Files (thematic folders under `src/scraper/`)

| Folder / file | Role |
| --- | --- |
| `cli/` | The runnable entrypoints: `main.ts` (generate all → inject), `backtest.ts`, `import-logos.ts`. |
| `pipeline/` | Compose + patch: `generate.ts` (one league from both sources), `inject.ts` + `markers.ts` (the `AUTO:*` blocks), `logos.ts` (crest store, see [Club crests](#club-crests)). |
| `adapters/` | External data sources: `fupa.ts`, `fussball.ts` (schedule/results/fixtures, per-match venue, match `/spiel/{id}` URLs via `spielUrl`, team-page links via `fetchTeamLinks`; matchplans cached per team-id), and `openapi.yaml` (fupa endpoint reference). |
| `io/` | Low-level fetch/decode: `http.ts`, `geocode.ts` (Nominatim), `fontdecode.ts` (fussball's WOFF). |
| `models/` | Prediction-model adapters, `metrics.ts` + backtest. See [prediction-model.md](prediction-model.md). |
| `config.ts` · `types.ts` · `frontend-extract.ts` | Config load/validate, shared types, the parity-test harness (stay at the scraper root). |

The config itself lives at the **repo root** as `scraper.config.json` (it is configuration, not code).

## Config-driven leagues (`scraper.config.json`)

Every league is fully generated and injected as one entry in the `AUTO:leagues` array.
`src/template.html` builds `LEAGUES` and the title switcher from it.

**Adding a team = one entry in `leagues[]`** with only:

```json
{ "key": "d3", "switchLabel": "D III",
  "competitionSlug": "…-hinrunde", "fussballTeamId": "…" }
```

Everything else is derived:

- `title` = `"SV Empor Berlin " + switchLabel` (override via `title`).
- `kicker` and `leagueLabel` from fupa competition metadata (`deriveLabels`).
- `palette` from the global default (override per league via `palette`).
- `nameToKey` — optional, only for fussball.de opponent names the fuzzy matcher misses; the
  scraper logs which ones need it.

**Team keys = fupa `clubSlug`s** (our club → `emporKey`, `"empor"`). There is no hand-maintained
key map. Global config keys: `apiBase`, `matchesPath`, `matchPath`, `fussballMatchplan`,
`logoSize`, `logoDir`, `templateFile`, `userAgent`, `requestDelaySeconds`, `emporKey`,
`emporClubSlug`, `season`, `seasonVon/Bis`, `modelConfig`, `palette`, `venueNames`.

## Data sources — one consistent basis per league

- **fupa API** — **team identity** (clubSlugs = keys, names, short), **club crests** (fetched by
  the separate import task, see below), **competition metadata** (kicker/league labels), and each
  **team's home venue** (`/matches/{id}` → `venue.lat/long/street…`) for the team sheet's
  "Heimspielort". It is also a **fallback** for results/fixtures. This is the structural backbone —
  team keys, names, crests, labels and home-venue coordinates all come from here.
- **fussball.de** — the **complete** Empor schedule (matchplan widget) **and the per-match venue**
  (each match's detail page `/spiel/{id}` → `<a class="location">` name + address), re-fetched every
  scrape so venue/kickoff changes on **upcoming** games are picked up. Match scores here are
  **font-obfuscated** and decoded via the embedded WOFF (fontkit; digit glyphs named `zero`…`nine`).
  Also **all other teams' games** (`fetchLeagueGames`): Empor's matchplan links every opponent's
  fussball team-id, so each team's matchplan is fetched and deduped by match-id — played games (with
  a decoded score) feed `results[]`, and future ones (no score, dated today-or-later) feed
  `fixtures[]`. fussball's matchplans reach season-end, so fixtures have far more lead time than
  fupa's short PRE list. Goal counts on fupa are **not** font-obfuscated (only fussball's are).
- **Geocoding** (`geocode.ts`) — the fussball.de venue address → lat/lng via OpenStreetMap
  Nominatim, at scrape time (cached, ≤1 req/s). Coords are embedded; the shipped artifact never
  fetches.

**Consistency:** table/model build from all known results; Empor dates + per-match venues come from
fussball.de, results/home-venues from fupa (merged per opponent leg `|H`/`|A`).

### Per-match venue ≠ home stadium

A home game can be played somewhere other than the club's registered ground, and **fupa wrongly
defaults to the registered home ground**. fussball.de carries the DFB-official venue per match, so
**fussball.de wins**; the fupa home venue is only the fallback when fussball.de gives no location or
geocoding fails. (Real example: an Empor "home" game at Rennbahnstraße, not the Cantian stadium.)

## Club crests

Crests live in a **store keyed by clubSlug**: `public/logos/<clubSlug>.png`, one file per club,
committed to the repo. Because team keys *are* clubSlugs, a club that plays in both leagues (e.g.
`empor`, `borussia-pankow-1960`) has exactly **one** file — no duplication.

- **`make import-logos`** (`import-logos.ts`) fetches crests from fupa into the store, **only the
  ones missing** (`ARGS=--force` re-fetches all). Run it once when a new club appears
  (`make scrape-ts` warns which clubSlugs have no crest) or a crest changed, then commit the PNGs.
- **`make scrape-ts` does not fetch crests.** `main.ts` reads the store for every clubSlug used
  across all leagues (`loadLogoPool`), builds one shared pool of `data:` URIs, and injects it
  **once** into `AUTO:logos` (`SCRAPED_LOGOS`) — so a club shared between leagues embeds its base64
  crest only once.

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

## Rückrunde (second half) — disabled

The scraper deliberately loads **only the Hinrunde**. The fupa "rueckrunde" competition is
currently filled with unusable data (foreign teams + implausible "played" results); merging it
corrupts table and predictions. The Hin/Rück leg logic (`|H`/`|A`) and the schedule divider stay
**dormant** in `src/template.html`. Re-enable the merge in `generateLeague` once fupa's Rückrunde
data is trustworthy.
