# Data contract — `data.json` (A1 deliverable)

The single source of truth exchanged between the scraper (producer) and the SvelteKit app
(consumer). One schema, defined once with **zod**, with TypeScript types **inferred** from it
(`z.infer`). Both sides import it:

- scraper validates its output before writing `public/data.json` (and `make validate-data` re-checks
  it as the E1 deploy gate);
- the app parses the fetched JSON through the same schema in the Svelte Query `queryFn`, so a
  malformed `data.json` surfaces as a query error (last-good cache stays shown) instead of crashing.

Location: `schema/data-contract.ts` (neutral, imported by both `scraper/src/**` and the SvelteKit
app). It is the authoritative contract; the scraper keeps its internal pipeline types in
`scraper/src/types.ts` and maps onto this schema at the output boundary.

## Top-level shape

```jsonc
{
  "generatedAt": "2026-10-11T06:07:00Z",   // ISO 8601, UTC — set by the scraper each run
  "leagues": [ League, League ],           // switcher order: D I, then D II
  "homeGames": HomeGames                   // optional: all club matches at the home ground
}
```

A wrapper object (not a bare array) so we can carry `generatedAt` (debugging, freshness checks,
Svelte Query cache keys) and add future top-level fields without breaking consumers.

## `League`

Mirrors the `League` shape the app consumes **except** the logo change below. Fields: `ready?`, `key`, `switchLabel`, `title`, `kicker`, `meta` (`updated`, `season`,
`fupa`, `dataWarning?`), `config` (`pseudoGames`, `iters`, `homeAdvFallback`, `maxGoals`), `teams`
(`Record<clubSlug, Team>`), `venues` (`Record<slug, Venue>`), `teamVenues?`, `matches` (`Match[]`),
`extra?` (`ExtraGame[]`), `results?` (`ResultGame[]`), `fixtures?` (`Fixture[]`), `links?`
(`Record<clubSlug, fupaUrl>`), `fussball?` (`Record<clubSlug, fussballDeUrl>`).

All prediction/standings/decorated-match types stay **runtime-only** in the app (derived from this
data); they are not part of `data.json`.

## `HomeGames` (optional)

The "Heimspiele" view: last week's and the upcoming matches of **all** club teams (children to seniors) at the home
ground. `{ updated, venue: { name, address }, games: HomeGame[] }`, where `HomeGame` is `date`, `time`
(`""` = not set yet), `ageClass`, `comp`, `home`, `away` (`null` = children's festival, no single
opponent), `pitch?`, `score?`, `scoreNote?` (`"n. E."`, `"n. V."`, `"gewertet"`), `url?`. Team names are plain display names, not keys into `teams`.

- `updated` can be older than `generatedAt`: when the source fails, the last good block is kept.
- The scraper stores the last 7 and the next 28 days; the app shows the last 7 (results) and the next
  14, counted from the moment the page is viewed.
- `score` is absent when a match is not played yet, not reported or its result is not published.
- Without the block the app hides the "Heimspiele" button.

## Logos are files, not base64

- There is **no** base64 logo pool (the old `SCRAPED_LOGOS` / `AUTO:logos` embedding is gone).
- `Team.logo` changes meaning: instead of a `data:` URI it becomes the **crest filename**, e.g.
  `"borussia-pankow-1960.png"`, and is present **only when that file exists** in `public/logos/`.
  The scraper sets it by checking the crest store; teams without a crest omit `logo`.
- The app renders `logos/<Team.logo>` (served from the site root) and keeps the existing monogram
  fallback when `logo` is absent. `href`/link logic (fupa/fussball) is unchanged.

Convention: crest filename = clubSlug + `.png` (already true in `public/logos/`), so `logo` is
effectively `"<key>.png"`; we still store it explicitly so the app needs no existence probing.

## Separate static assets (not in `data.json`)

- `districts.json` — unchanged Berlin map geometry (`{ bounds?, polys }`), fetched on its own and
  validated by its own small zod schema.
- `logos/*.png` — the crest files.
- Fonts — self-hosted, unrelated to the contract.

## Validation (`make validate-data`)

1. Read `public/data.json`.
2. `DataFile.parse(json)` (zod) — fails loudly with the offending path on any mismatch.
3. Cross-checks beyond shape: every `match.home`/`match.away`/`results[].*`/`fixtures[].*` team key
   exists in `teams`; every `teamVenues` value and `match.venue` exists in `venues`; every
   `Team.logo` filename exists in `public/logos/`; `leagues[].key` unique; at least one league with
   non-empty `teams` (the "not empty" guard).
4. Exit non-zero on any failure → E1 aborts commit + deploy, last-good site stays live.

## Open items for A2 (implementation)

- Confirm zod is the chosen validator (vs. a dependency-free hand-written validator). Recommended:
  zod, shared by scraper + app ("validate the most you can", runtime parsing included).
- Decide exact file path (`schema/data-contract.ts`) and how the scraper's internal
  `scraper/src/types.ts` maps onto it at the output boundary.
