# Data model

The data contract between scraper and app is defined in **`schema/data-contract.ts`** using **zod**,
a single source of truth. Both producer (scraper) and consumer (app) import this schema:

- **Scraper:** generates league data and validates the output with `DataFile.parse()` before writing
  `public/data.json` (see [scraper.md](scraper.md)).
- **App:** fetches `/data.json` via Svelte Query, parses it through the same schema (a parse error
  becomes a query error; last-good cache stays shown), and never crashes on malformed input.
- **Deployment:** `make validate-data` (E1 gate) re-validates before deploying; a failure aborts the
  deploy and keeps the last-good site live.

**Full specification:** [data-contract.md](data-contract.md). Summary below.

## Runtime data (`public/data.json`)

```json
{
  "generatedAt": "2026-10-11T06:07:00Z",
  "leagues": [ League, League ],
  "homeGames": HomeGames
}
```

- **`generatedAt`** — ISO 8601 UTC timestamp, set by the scraper each run (debugging, Svelte Query
  cache keys, freshness checks).
- **`leagues[]`** — one `League` per configured team (D I, D II, etc.), in switcher order.
- **`homeGames`** — optional; last week's and the upcoming matches of all club teams at the home ground (see
  [data-contract.md](data-contract.md)).

## League object fields

| Field | Type | What |
| --- | --- | --- |
| `key` | string | Unique league key (e.g. `"d1"`, `"d2"`); from `scraper.config.json`. |
| `switchLabel` | string | Title switcher label (e.g. `"D I"`). |
| `title` | string | Full title (e.g. `"SV Empor Berlin D I"`). |
| `kicker` | string | Competition label from fussball.de header (e.g. `"Landesliga"`). |
| `meta` | object | `season`, `updated` (scrape date), `fupa` (link), `dataWarning?` (cross-source table check). |
| `config` | object | Model knobs: `pseudoGames`, `iters`, `homeAdvFallback`, `maxGoals`. |
| `teams` | Record | Per team: `name`, `short`, `color`, `us` (Empor only), `logo?` (crest filename like `"borussia-pankow-1960.png"`, omitted if no file). Links (`fupa`, `fb` URLs) also here. |
| `venues` | Record | `name`, `address` (Google-Maps route), `lat`, `lng` (marker placement). |
| `teamVenues?` | Record | Per team → home-venue slug. |
| `matches` | Match[] | Empor's league games: `date`, `time`, `home`, `away`, `venue`, `score?`, `url`, `rueck?`. |
| `extra?` | ExtraGame[] | Empor non-league (cup, friendly, tournament): `date`, `time`, `comp`, `opponent?`/`title`, `empHome`, `venue`, `score?`, `url?`, `note?`. |
| `results?` | ResultGame[] | Other teams' played games: `home`, `away`, `hs`, `as`, `date`, `url?`. Feeds the model + Ligaspiele. |
| `fixtures?` | Fixture[] | Other teams' upcoming: `home`, `away`, `date`, `time?`, `url?`. For team sheet + Ligaspiele; doesn't feed the model. |

**Computed client-side (not in `data.json`):**
- **`standings`** — built by `computeStandings()` from `results[]` + played `matches[]`, mirroring
  the scraper's `buildTable` (guarded by a parity test). See [frontend.md](frontend.md).

**Dormant:**
- `rueck` on a match (Rückrunde leg) exists but is dormant — see [scraper.md](scraper.md#rückrunde-second-half--disabled).

## Types

**`schema/data-contract.ts`** is the authoritative definition, using zod (`DataFile`, `League`,
`Team`, `Venue`, `Match`, `ExtraGame`, `ResultGame`, `Fixture`). TypeScript types are inferred
from the schema via `z.infer<typeof DataFile>`, guaranteeing producer and consumer always match.

- **Scraper:** uses the inferred type to build league objects and validates before writing.
- **App:** imports the inferred type and the zod schema; parses the fetched JSON at runtime.

The scraper's internal pipeline types (adapters, intermediate stages) remain in `scraper/src/types.ts`;
only the output (`League` and its fields) flows through the shared contract.

**Logo change:** `Team.logo` is now a **crest filename** (e.g. `"borussia-pankow-1960.png"`),
present only when the file exists in `public/logos/`. Replaces the old base64 `data:` URI pool.
The app renders `<img src="/logos/{logo}">` with a monogram fallback (CSS, no external request).
