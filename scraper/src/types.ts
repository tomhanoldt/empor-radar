// Domain and config types for the TypeScript scraper.
// Runtime-independent (Bun or Node) - pure types, no I/O.
// Mirrors the data model in schema/data-contract.ts (the zod contract for public/data.json).

// ---------------------------------------------------------------- Config -------
export interface ModelConfig {
  pseudoGames: number;
  iters: number;
  homeAdvFallback: number;
  maxGoals: number;
}

/** One league entry in config.leagues[] - minimal for the human. */
export interface LeagueConfig {
  key: string;              // internal key, e.g. "d1"
  switchLabel: string;      // title switcher, e.g. "D I"
  competitionSlug: string;  // fupa competition (Hinrunde)
  fussballTeamId: string;   // fussball.de team id
  // optional overrides (otherwise derived from fupa):
  title?: string;
  kicker?: string;
  leagueLabel?: string;
  palette?: string[];
  nameToKey?: Record<string, string>; // fussball.de opponent name -> fupa clubSlug
  manualGames?: ManualGame[];         // hand-entered non-league games / tournaments (see ManualGame)
}

/** A hand-entered game or tournament (config.leagues[].manualGames) - for things fussball.de does
 *  not list. A `title` makes it a tournament (no home/away, shown by title); otherwise it is a game
 *  against `opponent`. Venue (name + address) is geocoded like any other; score is optional. */
export interface ManualGame {
  date: string;                       // YYYY-MM-DD (required)
  time?: string;                      // "HH:MM" kickoff ("Beginn")
  opponent?: string;                  // single game: opponent display name
  title?: string;                     // tournament: title (presence => tournament)
  home?: boolean;                     // single game: true = Heim (default true)
  comp?: string;                      // label; default "Turnier" if title else "Freundschaft"
  venue?: { name: string; address: string };
  score?: [number, number];
  url?: string;
  note?: string;                      // optional extra line (meeting/end time, details)
}

export interface ScraperConfig {
  apiBase: string;
  matchesPath: string;      // "/competitions/{slug}/seasons/current/matches"
  fussballMatchplan: string;
  fussballClubMatchplan: string; // all matches of all club teams ({id}, {von}, {bis})
  fussballClubId: string;
  homeGround: { name: string; address: string }; // "Heimspiele" view; matched by address
  logoSize: string;
  logoDir: string;          // club-crest store (one PNG per clubSlug, deduplicated)
  browserUserAgent: string; // browser-like UA for all fussball.de/fupa requests
  requestDelaySeconds: number;
  emporKey: string;
  emporClubSlug: string;
  season: string;
  seasonVon: string;
  seasonBis: string;
  modelConfig: ModelConfig;
  palette: string[];
  venueNames: Record<string, string>;
  manualGames?: ManualGame[]; // club-wide hand-entered games/tournaments (added to EVERY league)
  leagues: LeagueConfig[];
}

// ---------------------------------------------------------------- Domain -------
export type TeamKey = string; // = fupa clubSlug, our club -> emporKey ("empor")

export interface Team {
  name: string;
  short: string;
  color: string;
  us?: boolean;      // our club only
  logo?: string;     // data: URI (merged in at runtime)
  link?: string;     // fupa team page
}

export interface Venue {
  name: string;
  address: string;   // exact, for the Google-Maps route
  lat: number;
  lng: number;
}

/** Empor's own game. score/venue may be missing (not known yet). */
export interface Match {
  date: string;                 // YYYY-MM-DD
  time: string;                 // "HH:MM" or ""
  home: TeamKey;
  away: TeamKey;
  venue: string | null;         // venue slug
  score: [number, number] | null; // [home, away]
  st: number | null;            // matchday (optional)
  url: string;
  rueck?: boolean;              // Rückrunde (dormant)
}

export interface TableRow {
  team: TeamKey;
  sp: number; g: number; u: number; v: number; gf: number; ga: number;
}

/** A result of another league game (without Empor) - for the model AND the Ligaspiele browser. */
export interface ResultGame { home: TeamKey; away: TeamKey; hs: number; as: number; date: string; url?: string }

/** An upcoming fixture of the other teams - only for the popover. */
export interface Fixture { home: TeamKey; away: TeamKey; date: string; time?: string; url?: string }

/** A non-league Empor game or tournament (scraped friendlies/cup + hand-entered manualGames).
 *  Shown ONLY in the schedule + the "next game" box - never in the table/model/map/Ligaspiele.
 *  `empHome: null` marks a tournament (no home/away; `opp` is the title). */
export interface ExtraGame {
  date: string;                    // YYYY-MM-DD
  time: string;                    // "HH:MM" or ""
  comp: string;                    // short competition label: "Pokal" | "Freundschaft" | "Turnier" | ...
  opp: string;                     // opponent display name, or tournament title
  empHome: boolean | null;         // true/false for a game; null for a tournament
  venue: string | null;            // venue slug (into venues)
  score: [number, number] | null;
  url?: string;
  note?: string;                   // optional extra line (meeting/end time, details)
}

/** A finished league object (one entry in public/data.json's leagues[]). */
export interface LeagueData {
  ready: true;
  key: string;
  switchLabel: string;
  title: string;
  kicker: string;
  meta: { updated: string; season: string; fupa: string; dataWarning?: string };
  config: ModelConfig;
  teams: Record<TeamKey, Team>;
  venues: Record<string, Venue>;
  teamVenues: Record<TeamKey, string>; // team -> home-venue slug (for the popover)
  // table[] is intentionally omitted: the table is computed client-side from results[]+matches[].
  matches: Match[];
  extra: ExtraGame[]; // non-league games + tournaments (schedule + next-game box only)
  results: ResultGame[];
  fixtures: Fixture[];
  // logos are intentionally omitted here: crests live in a shared pool (SCRAPED_LOGOS, one data:
  // URI per clubSlug) outside the leagues, so clubs in both leagues don't duplicate them.
  links: Record<TeamKey, string>;       // fupa team page per team
  fussball: Record<TeamKey, string>;    // fussball.de team page per team
}

// ---------------------------------------------------------------- Adapters -----
// A "raw" played/scheduled league game, source-neutral.
export interface RawGame {
  date: string;              // YYYY-MM-DD ("" if unknown)
  time: string;              // "HH:MM" ("" if unknown)
  home: TeamKey;
  away: TeamKey;
  homeGoals: number | null;  // null = not played yet
  awayGoals: number | null;
  played: boolean;           // fupa "POST" i.e. result present
}

export interface RawTeam {
  key: TeamKey;
  name: string;
  short: string;
  logoBase: string;          // fupa image path without the size
  link: string;
}

export interface CompetitionMeta {
  name: string;              // e.g. "D-Juniorinnen Landesliga St. 1 Hinrunde"
  region: string;            // e.g. "Berlin"
}

/** Source for team identity + crests, plus a results/fixtures fallback - today: fupa.
 *  (Labels come from fussball.de's matchplan header, venues from its per-match detail pages.) */
export interface StructureAdapter {
  /** All games (played + scheduled) of a competition - only a fallback for results[]/fixtures[]. */
  fetchGames(slug: string): Promise<RawGame[]>;
  /** Teams (name/short/logo/link) of a competition - the source of truth for team identity. */
  fetchTeams(slug: string): Promise<RawTeam[]>;
  /** Club crest as raw PNG bytes (for the logo store). null on error/missing path. */
  fetchLogoBytes(logoBase: string): Promise<Uint8Array | null>;
}

/** An Empor game as fussball.de delivers it: opponent as a RAW NAME (key mapping happens in the
 *  generate step, since it needs the fupa team set), score font-decoded. */
export interface RawScheduleGame {
  date: string;                    // YYYY-MM-DD
  time: string;                    // "HH:MM"
  oppName: string;                 // fussball.de opponent name (raw)
  empHome: boolean;
  score: [number, number] | null;  // [home, away] or null
  spielId: string;                 // fussball.de match id (detail page /spiel/{id})
  // per-match venue from the fussball.de detail page (DFB-official, not the home stadium):
  venue: MatchVenue | null;
  comp: string;                    // competition header (e.g. "...Bezirksliga..." / "Berlin-Pokal")
  isLeague: boolean;               // comp is the configured league (Landesliga/Bezirksliga)
}

/** Venue of a single game (fussball.de detail page). Coordinates are added later at geocoding
 *  time (generate step) - here just name + address. */
export interface MatchVenue {
  name: string;    // e.g. "Kunstrasenplatz, Rennbahnstraße KR1"
  address: string; // e.g. "Rennbahnstr. 45, 13086 Berlin" (for route + geocoding)
}

/** A league game (fussball.de, name-based) of ALL teams - played (score) or scheduled (score=null). */
export interface RawLeagueGame {
  date: string;         // YYYY-MM-DD
  time: string;         // "HH:MM" ("" if unknown)
  homeName: string;     // fussball.de name (raw)
  awayName: string;
  score: [number, number] | null; // null = not played yet (upcoming fixture)
  spielId: string;      // fussball.de match id (detail page /spiel/{id})
}

/** Team name (raw) -> fussball.de team page (from the matchplan widget). */
export interface RawTeamLink { name: string; url: string; }

/** One row of the official fussball.de table (second source for the cross-check). */
export interface OfficialStanding { rank: number; name: string; points: number; }

/** Source for the complete, current Empor schedule - today: fussball.de.
 *  Implementations: matchplan widget (+font decode) | Playwright | api-fussball.de. */
export interface ScheduleAdapter {
  /** Empor's games (dates + font-decoded results + venue) + the full league header (for the kicker). */
  fetchSchedule(teamId: string, leagueLabel: string): Promise<{ games: RawScheduleGame[]; league: string }>;
  /** ALL league games (played + scheduled) via the team ids linked in the seed matchplan. */
  fetchLeagueGames?(seedTeamId: string, leagueLabel: string): Promise<RawLeagueGame[]>;
  /** The league's fussball.de team pages (name -> URL) from the seed matchplan. */
  fetchTeamLinks?(seedTeamId: string): Promise<RawTeamLink[]>;
  /** Official fussball.de table (rank/name/points) as an independent cross-check (WP1). */
  fetchTable?(seedTeamId: string): Promise<OfficialStanding[] | null>;
}
