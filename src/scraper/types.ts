// Domain- und Config-Typen für den (neuen) TypeScript-Scraper.
// Runtime-unabhängig (Bun oder Node) – reine Typen, keine I/O.
// Spiegelt das Datenmodell aus CLAUDE.md / template.html (AUTO:leagues).

// ---------------------------------------------------------------- Config -------
export interface ModelConfig {
  pseudoGames: number;
  iters: number;
  homeAdvFallback: number;
  maxGoals: number;
}

/** Ein Liga-Eintrag in config.leagues[] – minimal für den Menschen. */
export interface LeagueConfig {
  key: string;              // interner Key, z.B. "d1"
  switchLabel: string;      // Titel-Umschalter, z.B. "D I"
  competitionSlug: string;  // fupa-Wettbewerb (Hinrunde)
  fussballTeamId: string;   // fussball.de-Team-ID
  // optionale Overrides (sonst aus fupa abgeleitet):
  title?: string;
  kicker?: string;
  leagueLabel?: string;
  palette?: string[];
  nameToKey?: Record<string, string>; // fussball.de-Gegnername -> fupa-clubSlug
}

export interface ScraperConfig {
  apiBase: string;
  matchesPath: string;      // "/competitions/{slug}/seasons/current/matches"
  matchPath: string;        // "/matches/{id}"
  fussballMatchplan: string;
  logoSize: string;
  logoDir: string;          // Verein-Logo-Store (eine PNG je clubSlug, dedupliziert)
  templateFile: string;
  userAgent: string;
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
export type TeamKey = string; // = fupa clubSlug, unser Verein -> emporKey ("empor")

export interface Team {
  name: string;
  short: string;
  color: string;
  us?: boolean;      // nur unser Verein
  logo?: string;     // data:-URI (zur Laufzeit gemischt)
  link?: string;     // fupa-Team-Seite
}

export interface Venue {
  name: string;
  address: string;   // exakt, für Google-Maps-Route
  lat: number;
  lng: number;
}

/** Empors eigenes Spiel. score/venue können fehlen (noch nicht bekannt). */
export interface Match {
  date: string;                 // YYYY-MM-DD
  time: string;                 // "HH:MM" oder ""
  home: TeamKey;
  away: TeamKey;
  venue: string | null;         // Venue-Slug
  score: [number, number] | null; // [heim, gast]
  st: number | null;            // Spieltag (optional)
  url: string;
  rueck?: boolean;              // Rückrunde (dormant)
}

export interface TableRow {
  team: TeamKey;
  sp: number; g: number; u: number; v: number; gf: number; ga: number;
}

/** Ergebnis eines übrigen Liga-Spiels (ohne Empor) – fürs Modell UND den Ligaspiele-Browser. */
export interface ResultGame { home: TeamKey; away: TeamKey; hs: number; as: number; date: string; url?: string }

/** Künftige Ansetzung der übrigen Teams – nur fürs Popover. */
export interface Fixture { home: TeamKey; away: TeamKey; date: string; time?: string; url?: string }

/** Ein fertiges Liga-Objekt (landet als Element in AUTO:leagues). */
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
  teamVenues: Record<TeamKey, string>; // Team -> Heim-Venue-Slug (fürs Popover)
  // table[] entfällt bewusst: die Tabelle wird client-seitig aus results[]+matches[] berechnet.
  matches: Match[];
  results: ResultGame[];
  fixtures: Fixture[];
  // logos entfallen hier bewusst: Vereinswappen liegen als geteilter Pool (SCRAPED_LOGOS,
  // eine data:-URI je clubSlug) außerhalb der Ligen, damit Clubs in beiden Ligen nicht doppeln.
  links: Record<TeamKey, string>;       // fupa-Teamseite je Team
  fussball: Record<TeamKey, string>;    // fussball.de-Teamseite je Team
}

// ---------------------------------------------------------------- Adapters -----
// Ein "rohes" gespieltes/angesetztes Liga-Spiel, quelle-neutral.
export interface RawGame {
  date: string;              // YYYY-MM-DD ("" wenn unbekannt)
  time: string;              // "HH:MM" ("" wenn unbekannt)
  home: TeamKey;
  away: TeamKey;
  homeGoals: number | null;  // null = noch nicht gespielt
  awayGoals: number | null;
  played: boolean;           // fupa "POST" bzw. Ergebnis vorhanden
}

export interface RawTeam {
  key: TeamKey;
  name: string;
  short: string;
  logoBase: string;          // fupa-Bildpfad ohne Größe
  link: string;
}

export interface CompetitionMeta {
  name: string;              // z.B. "D-Juniorinnen Landesliga St. 1 Hinrunde"
  region: string;            // z.B. "Berlin"
}

/** Venue inkl. Slug (Key im venues-Dict). */
export type KeyedVenue = Venue & { slug: string };

/** Quelle für Struktur/Ergebnisse/Orte/Logos/Meta – heute: fupa. */
export interface StructureAdapter {
  /** Alle Spiele (gespielt + angesetzt) eines Wettbewerbs. */
  fetchGames(slug: string): Promise<RawGame[]>;
  /** Teams (Name/Kürzel/Logo/Link) eines Wettbewerbs. */
  fetchTeams(slug: string): Promise<RawTeam[]>;
  /** Wettbewerbs-Metadaten (für abgeleitete Texte). */
  fetchMeta(slug: string): Promise<CompetitionMeta | null>;
  /** Heim-Spielort je Team (Koordinaten aus dem Match-Detail). */
  fetchVenueMap(slug: string): Promise<Map<TeamKey, KeyedVenue>>;
  /** Vereinswappen als rohe PNG-Bytes (für den Logo-Store). null bei Fehler/fehlendem Pfad. */
  fetchLogoBytes(logoBase: string): Promise<Uint8Array | null>;
}

/** Empor-Spiel wie fussball.de es liefert: Gegner als ROHER NAME (Key-Mapping erst im
 *  generate-Schritt, da dafür die fupa-Teammenge nötig ist), Score font-dekodiert. */
export interface RawScheduleGame {
  date: string;                    // YYYY-MM-DD
  time: string;                    // "HH:MM"
  oppName: string;                 // fussball.de-Gegnername (roh)
  empHome: boolean;
  score: [number, number] | null;  // [heim, gast] oder null
  spielId: string;                 // fussball.de-Spiel-ID (Detailseite /spiel/{id})
  // Spielort PRO SPIEL aus der fussball.de-Detailseite (DFB-offiziell, nicht das Heimstadion):
  venue: MatchVenue | null;
}

/** Spielort eines einzelnen Spiels (fussball.de-Detailseite). Koordinaten kommen erst
 *  beim Geocoding (generate-Schritt) dazu – hier nur Name + Adresse. */
export interface MatchVenue {
  name: string;    // z.B. "Kunstrasenplatz, Rennbahnstraße KR1"
  address: string; // z.B. "Rennbahnstr. 45, 13086 Berlin" (für Route + Geocoding)
}

/** Ein Liga-Spiel (fussball.de, name-basiert) ALLER Teams – gespielt (score) oder angesetzt (score=null). */
export interface RawLeagueGame {
  date: string;         // YYYY-MM-DD
  time: string;         // "HH:MM" ("" wenn unbekannt)
  homeName: string;     // fussball.de-Name (roh)
  awayName: string;
  score: [number, number] | null; // null = noch nicht gespielt (künftige Ansetzung)
  spielId: string;      // fussball.de-Spiel-ID (Detailseite /spiel/{id})
}

/** Team-Name (roh) -> fussball.de-Teamseite (aus dem Matchplan-Widget). */
export interface RawTeamLink { name: string; url: string; }

/** Eine Zeile der offiziellen fussball.de-Tabelle (Zweitquelle für den Cross-Check). */
export interface OfficialStanding { rank: number; name: string; points: number; }

/** Quelle für den vollständigen, aktuellen Empor-Spielplan – heute: fussball.de.
 *  Implementierungen: Matchplan-Widget (+Font-Decode) | Playwright | api-fussball.de. */
export interface ScheduleAdapter {
  /** Empors Spiele (Termine + font-dekodierte Ergebnisse + Spielort) für eine Liga. */
  fetchSchedule(teamId: string, leagueLabel: string): Promise<RawScheduleGame[]>;
  /** ALLE Liga-Spiele (gespielt + angesetzt) über die im Seed-Matchplan verlinkten Team-IDs. */
  fetchLeagueGames?(seedTeamId: string, leagueLabel: string): Promise<RawLeagueGame[]>;
  /** fussball.de-Teamseiten der Liga (Name -> URL) aus dem Seed-Matchplan. */
  fetchTeamLinks?(seedTeamId: string): Promise<RawTeamLink[]>;
  /** Offizielle fussball.de-Tabelle (Rang/Name/Punkte) als unabhängiger Cross-Check (WP1). */
  fetchTable?(seedTeamId: string): Promise<OfficialStanding[] | null>;
}
