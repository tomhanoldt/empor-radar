// The data contract for `public/data.json` — the single runtime data source exchanged between the
// scraper (producer) and the SvelteKit app (consumer). Defined ONCE with zod; the TypeScript types
// are inferred from the schemas (`z.infer`), so this file is the one source of truth.
//
// Both sides import it:
//  - the scraper validates its output with `DataFileSchema` before writing `public/data.json`
//    (and `make validate-data` re-checks it as the deploy gate);
//  - the app parses the fetched JSON through the same schema, so a malformed `data.json` surfaces
//    as an error instead of crashing.
//
// Shapes mirror `scraper/src/types.ts` EXCEPT: `Team.logo` is now a
// crest FILENAME (e.g. "borussia-pankow-1960.png"), present only when that file exists in
// `public/logos/` — no more base64 `data:` URIs. Prediction/standings/decorated types stay
// runtime-only in the app and are not part of this contract.

import { z } from "zod";

/** A final score `[home, away]`. */
export const ScoreSchema = z.tuple([z.number(), z.number()]);

/** A team as shipped. `logo` is a crest filename (set only when the file exists); `fupa`/`fb` are
 *  merged in by the app at runtime from `League.links` / `League.fussball`, so they are optional. */
export const TeamSchema = z.object({
  name: z.string(),
  short: z.string(),
  color: z.string(),
  us: z.boolean().optional(), // our club only
  // crest filename, e.g. "empor.png" — never a data: URI (crests are served as files now).
  logo: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]*\.png$/, "logo must be a '<clubSlug>.png' filename, not a data: URI")
    .optional(),
  fupa: z.string().optional(), // fupa team page (runtime-merged from League.links)
  fb: z.string().optional(), // fussball.de team page (runtime-merged from League.fussball)
});

export const VenueSchema = z.object({
  name: z.string(),
  address: z.string(),
  lat: z.number(),
  lng: z.number(),
});

export const ModelConfigSchema = z.object({
  pseudoGames: z.number(),
  iters: z.number(),
  homeAdvFallback: z.number(),
  maxGoals: z.number(),
});

/** Empor's own game. `score`/`venue` may be null (not known yet); `venue` is a slug into `venues`. */
export const MatchSchema = z.object({
  date: z.string(),
  time: z.string(),
  home: z.string(),
  away: z.string(),
  venue: z.string().nullable(),
  score: ScoreSchema.nullable(),
  st: z.number().nullable(),
  url: z.string(),
  rueck: z.boolean().optional(),
});

/** A finished league game of the other teams (model + Ligaspiele browser). */
export const ResultGameSchema = z.object({
  home: z.string(),
  away: z.string(),
  hs: z.number(),
  as: z.number(),
  date: z.string(),
  url: z.string().optional(),
});

/** An upcoming fixture of the other teams (Ligaspiele popover). */
export const FixtureSchema = z.object({
  home: z.string(),
  away: z.string(),
  date: z.string(),
  time: z.string().optional(),
  url: z.string().optional(),
});

/** A non-league Empor game or tournament (schedule + "next game" box only).
 *  `empHome: null` marks a tournament (no home/away; `opp` is the title). */
export const ExtraGameSchema = z.object({
  date: z.string(),
  time: z.string(),
  comp: z.string(),
  opp: z.string(),
  empHome: z.boolean().nullable(),
  venue: z.string().nullable(),
  score: ScoreSchema.nullable(),
  url: z.string().optional(),
  note: z.string().optional(),
});

export const LeagueMetaSchema = z.object({
  updated: z.string(),
  season: z.string(),
  fupa: z.string(),
  dataWarning: z.string().optional(),
});

/** One league object. Keyed records use the clubSlug as the key. */
export const LeagueSchema = z.object({
  ready: z.boolean().optional(),
  key: z.string(),
  switchLabel: z.string(),
  title: z.string(),
  kicker: z.string(),
  meta: LeagueMetaSchema,
  config: ModelConfigSchema,
  teams: z.record(z.string(), TeamSchema),
  venues: z.record(z.string(), VenueSchema),
  teamVenues: z.record(z.string(), z.string()).optional(),
  matches: z.array(MatchSchema),
  extra: z.array(ExtraGameSchema).optional(),
  results: z.array(ResultGameSchema).optional(),
  fixtures: z.array(FixtureSchema).optional(),
  links: z.record(z.string(), z.string()).optional(), // clubSlug -> fupa team page
  fussball: z.record(z.string(), z.string()).optional(), // clubSlug -> fussball.de team page
});

/** One match at the club's home ground, last week's or upcoming - any team of the club, from children
 *  to seniors. Names are plain display names (these teams are not part of `leagues[].teams`). */
export const HomeGameSchema = z.object({
  date: z.string(), // YYYY-MM-DD
  time: z.string(), // "HH:MM" or "" (kickoff not set yet)
  ageClass: z.string(), // "Herren", "C-Juniorinnen", "Herren Ü40", …
  comp: z.string(), // "Landesliga", "Berlin-Pokal", …
  home: z.string(),
  away: z.string().nullable(), // null = children's festival (no single opponent)
  pitch: z.string().optional(), // "Kunstrasen 1"
  score: ScoreSchema.optional(), // absent = not played yet, not reported or not published
  scoreNote: z.string().optional(), // "n. E.", "n. V.", "gewertet"
  url: z.string().optional(),
});

/** The "Heimspiele" view. `updated` is separate from `generatedAt`: if the source fails, the last
 *  good block is carried over with its old timestamp. */
export const HomeGamesSchema = z.object({
  updated: z.iso.datetime({ offset: true }),
  venue: z.object({ name: z.string(), address: z.string() }),
  games: z.array(HomeGameSchema),
});

/** The top-level `data.json` shape: a wrapper object so we can carry `generatedAt` (freshness /
 *  cache key) and add future top-level fields without breaking consumers. */
export const DataFileSchema = z.object({
  generatedAt: z.iso.datetime({ offset: true }), // ISO 8601, set by the scraper each run
  leagues: z.array(LeagueSchema).min(1), // switcher order: D I, then D II (at least one)
  homeGames: HomeGamesSchema.optional(), // absent -> the app hides the "Heimspiele" button
});

/** The Berlin map geometry in `public/districts.json` (its own static asset, not part of data.json). */
export const DistrictsSchema = z.object({
  bounds: z.array(z.number()).optional(),
  polys: z.array(z.array(z.tuple([z.number(), z.number()]))),
});

export type Score = z.infer<typeof ScoreSchema>;
export type Team = z.infer<typeof TeamSchema>;
export type Venue = z.infer<typeof VenueSchema>;
export type ModelConfig = z.infer<typeof ModelConfigSchema>;
export type Match = z.infer<typeof MatchSchema>;
export type ResultGame = z.infer<typeof ResultGameSchema>;
export type Fixture = z.infer<typeof FixtureSchema>;
export type ExtraGame = z.infer<typeof ExtraGameSchema>;
export type LeagueMeta = z.infer<typeof LeagueMetaSchema>;
export type League = z.infer<typeof LeagueSchema>;
export type HomeGame = z.infer<typeof HomeGameSchema>;
export type HomeGames = z.infer<typeof HomeGamesSchema>;
export type DataFile = z.infer<typeof DataFileSchema>;
export type Districts = z.infer<typeof DistrictsSchema>;
