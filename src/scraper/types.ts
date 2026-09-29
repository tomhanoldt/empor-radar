// Domain and config types for the TypeScript scraper.
// Runtime-independent (Bun or Node) - pure types, no I/O.
// Mirrors the data model from CLAUDE.md / template.html (AUTO:leagues).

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
}

export interface ScraperConfig {
  apiBase: string;
  matchesPath: string;      // "/competitions/{slug}/seasons/current/matches"
  matchPath: string;        // "/matches/{id}"
  fussballMatchplan: string;
  logoSize: string;
  logoDir: string;          // club-crest store (one PNG per clubSlug, deduplicated)
  templateFile: string;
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

/** A finished league object (becomes an element in AUTO:leagues). */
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

/** Venue including its slug (key in the venues dict). */
export type KeyedVenue = Venue & { slug: string };

/** Source for structure/results/venues/logos/meta - today: fupa. */
export interface StructureAdapter {
  /** All games (played + scheduled) of a competition. */
  fetchGames(slug: string): Promise<RawGame[]>;
  /** Teams (name/short/logo/link) of a competition. */
  fetchTeams(slug: string): Promise<RawTeam[]>;
  /** Competition metadata (for derived text). */
  fetchMeta(slug: string): Promise<CompetitionMeta | null>;
  /** Home venue per team (coordinates from the match detail). */
  fetchVenueMap(slug: string): Promise<Map<TeamKey, KeyedVenue>>;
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
  /** Empor's games (dates + font-decoded results + venue) for a league. */
  fetchSchedule(teamId: string, leagueLabel: string): Promise<RawScheduleGame[]>;
  /** ALL league games (played + scheduled) via the team ids linked in the seed matchplan. */
  fetchLeagueGames?(seedTeamId: string, leagueLabel: string): Promise<RawLeagueGame[]>;
  /** The league's fussball.de team pages (name -> URL) from the seed matchplan. */
  fetchTeamLinks?(seedTeamId: string): Promise<RawTeamLink[]>;
  /** Official fussball.de table (rank/name/points) as an independent cross-check (WP1). */
  fetchTable?(seedTeamId: string): Promise<OfficialStanding[] | null>;
}
