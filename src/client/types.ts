// Client-side data shapes: the league objects injected into template.html (AUTO:leagues) plus the
// runtime-only views the app derives from them (decorated matches, prediction, standings, ...).
// These mirror the scraper's LeagueData (src/scraper/types.ts); kept local so the browser code
// stays decoupled and can add its runtime-only fields (Team.logo/fupa/fb, DecoratedMatch, ...).

export type Score = [number, number];

/** A team as injected, plus the fields merged in at runtime (logo/link URLs). */
export interface Team {
  name: string;
  short: string;
  color: string;
  us?: boolean;
  logo?: string; // data: URI, merged in from SCRAPED_LOGOS at load time
  fupa?: string; // fupa team page, merged in from League.links
  fb?: string;   // fussball.de team page, merged in from League.fussball
}

export interface Venue {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface ModelConfig {
  pseudoGames: number;
  iters: number;
  homeAdvFallback: number;
  maxGoals: number;
}

/** Empor's own game as injected (score/venue may be missing = not known yet). */
export interface Match {
  date: string;
  time: string;
  home: string;
  away: string;
  venue: string | null;
  score: Score | null;
  st: number | null;
  url: string;
  rueck?: boolean;
}

export interface ResultGame { home: string; away: string; hs: number; as: number; date: string; url?: string }
export interface Fixture { home: string; away: string; date: string; time?: string; url?: string }

/** A non-league Empor game or tournament (scraped friendlies/cup + hand-entered). Shown only in the
 *  schedule + the "next game" box. `empHome: null` = tournament (no home/away, `opp` is the title). */
export interface ExtraGame {
  date: string;
  time: string;
  comp: string;              // short label: "Pokal" | "Freundschaft" | "Turnier" | ...
  opp: string;               // opponent display name, or tournament title
  empHome: boolean | null;
  venue: string | null;
  score: Score | null;
  url?: string;
  note?: string;
}
export interface LeagueMeta { updated: string; season: string; fupa: string; dataWarning?: string }

/** One league object from AUTO:leagues (GENERATED_LEAGUES). */
export interface League {
  ready?: boolean;
  key: string;
  switchLabel: string;
  title: string;
  kicker: string;
  meta: LeagueMeta;
  config: ModelConfig;
  teams: Record<string, Team>;
  venues: Record<string, Venue>;
  teamVenues?: Record<string, string>;
  matches: Match[];
  extra?: ExtraGame[];
  results?: ResultGame[];
  fixtures?: Fixture[];
  links?: Record<string, string>;
  fussball?: Record<string, string>;
}

export type MatchStatus = "done" | "next" | "later";

/** An Empor match after decorateMatches(): date/kickoff parsed, status classified. */
export interface DecoratedMatch extends Match {
  dt: Date;
  kt: number;
  played: boolean;
  future: boolean;
  status: MatchStatus;
  rank?: number;
}

/** Anything openMatchDetail()/emporView() can render: a decorated match, a league-games row or a
 *  sheet-games row. home/away are team keys; the rest is optional depending on the source. */
export interface MatchLike {
  home: string;
  away: string;
  score: Score | null;
  dt?: Date | null;
  date?: string;
  time?: string;
  venue?: string | null;
  url?: string;
}

/** A row of the Ligaspiele list (all league games, home/away = team keys). */
export interface LeagueGameRow {
  home: string;
  away: string;
  score: Score | null;
  date?: string;
  dt?: Date | null;
  time?: string;
  venue?: string | null;
  url?: string;
  played: boolean;
  done?: boolean;
  live?: boolean;
}

/** A row of a team's game list (home is a boolean = "this team played at home"). */
export interface TeamGameRow {
  opp: string;
  home: boolean;
  score: Score | null;
  dt: Date | null;
  hasDate: boolean;
  played: boolean;
  date?: string;
  time?: string;
  venue?: string | null;
  url?: string;
}

export interface Prediction {
  lh: number; la: number; pH: number; pD: number; pA: number; games: number; exp: [number, number];
}
export interface EmporView {
  win: number; draw: number; loss: number; opp: string; exp: [number, number]; games: number; emHome: boolean;
}
/** The six raw counters of a standings row (tableRow's fallback has these but no team key). */
export interface StatLine { sp: number; g: number; u: number; v: number; gf: number; ga: number }
export interface StandingRow extends StatLine { team: string }
/** A standings row enriched for the table view (goal difference + points). */
export interface TableViewRow extends StandingRow { gd: number; pts: number }
/** One entry of a team's recent form (result letter + tooltip). */
export interface FormEntry { r: "S" | "U" | "N"; txt: string }
export interface Ratings {
  att: Record<string, number>;
  def: Record<string, number>;
  H: number;
  mu: number;
  mg: Record<string, number>;
  cover: Record<string, number>;
  ngames: number;
  r: number | null;
}
export interface StrengthInfo { att: number; def: number; games: number; mg: number; cover: number; L: number }

export interface Districts { bounds?: number[]; polys: [number, number][][] }
