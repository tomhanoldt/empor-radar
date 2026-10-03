# Data model & injection

The scraper produces one **league object** per `leagues[]` entry and one **shared crest pool**, and
injects them into `src/template.html` at fixed markers. `src/build.ts` then fills the map data.

## Markers in `src/template.html`

| Marker / placeholder | Filled by | Content |
| --- | --- | --- |
| `// >>> AUTO:leagues … // <<< AUTO:leagues` | `scrape-ts` (`injectLeagues`) | `GENERATED_LEAGUES` — a JSON array of league objects. |
| `// >>> AUTO:logos … // <<< AUTO:logos` | `scrape-ts` (`injectLogos`) | `SCRAPED_LOGOS` — one `data:` URI per clubSlug, shared across leagues. |
| `__DISTRICTS__` | `build` | `public/districts.json` — the SVG-map polygons. |
| `__CLIENT__` | `build` | `src/client/app.ts`, type-stripped to vanilla JS (`Bun.Transpiler`). See [frontend.md](frontend.md). |

The two `AUTO:*` markers are the scraper's; `__DISTRICTS__` and `__CLIENT__` are the build's.
`markers.ts` is the single source for the scraper marker strings (used by `inject.ts` to replace and by
`main.ts` to guard). After injection, `assertInjectedValid` refuses to write a broken template
(the leagues block must parse as a JSON array).

At runtime `src/template.html` builds `LEAGUES` from `GENERATED_LEAGUES` and merges the shared pool
in: `SCRAPED_LOGOS[clubSlug]` → `teams[clubSlug].logo`, and `links[clubSlug]` → `teams[clubSlug].fupa`.

## League object (one entry in `AUTO:leagues`)

| Field | What |
| --- | --- |
| `meta` | `season`, `updated` (= scrape date), `fupa` (header link), and `dataWarning?` (set by the cross-source table check → table warning icon). |
| `config` | Model knobs from the global `modelConfig`: `pseudoGames`, `iters`, `homeAdvFallback`, `maxGoals`. |
| `teams` | Per team: `name`, `short`, `color`, `us:true` (Empor only). `logo` and `fupa` are merged in at runtime (see above). |
| `venues` | `name`, `address` (for the Google-Maps route), `lat`, `lng` (marker). From the fussball.de per-match detail + geocoding. |
| `teamVenues` | Per team → its home-venue slug (for the team sheet's "Heimspielort"). |
| `matches` | Empor's **league** games: `date`, `time`, `home`, `away`, `venue`, `score`, `url` (fussball.de match page `/spiel/{id}`). Dates, venue and results from fussball.de (fupa only as a results fallback). |
| `extra` | Empor's **non-league** games + tournaments `{date, time, comp, opp, empHome, venue, score, url?, note?}` — scraped cup/friendlies **and** hand-entered `manualGames`. `empHome:null` = a tournament (no home/away; `opp` is the title). Shown in the **schedule + "next game" box only**; never in the table/model/map/Ligaspiele. |
| `results` | Other leagues' games (without Empor): `{home, away, hs, as, date, url?}` — feeds the model **and** the Ligaspiele browser. |
| `fixtures` | Upcoming other-team games `{home, away, date, time?, url?}` (fussball.de, today-or-later; fupa `PRE` as fallback) — for the team sheet's "upcoming opponents" and the Ligaspiele browser; does **not** feed the model. |
| `links` / `fussball` | fupa team pages / fussball.de team pages, merged into `teams` (`.fupa` / `.fb`) at runtime; surfaced as the "auf fussball.de" links in the team sheet and match detail. |

Not present anymore (computed client-side instead):

- **`table[]`** — standings are computed in the browser from `results[]` + played `matches[]`
  (`computeStandings`, mirrors the TS `buildTable`; guarded by a parity test). See
  [frontend.md](frontend.md).
- **per-league `logos`** — replaced by the shared `SCRAPED_LOGOS` pool (dedup across leagues).

`rueck` on a match (Rückrunde leg) exists but is dormant — see [scraper.md](scraper.md#rückrunde-second-half--disabled).

## Types

`src/scraper/types.ts` is the authoritative definition (`LeagueData`, `Team`, `Venue`, `Match`,
`ResultGame`, `Fixture`, plus the adapter interfaces and `ScraperConfig`). The client mirrors the
consumed shapes in `src/client/types.ts` (kept local so the browser code stays decoupled and can add
its runtime-only fields, e.g. `Team.logo`, the decorated match).
