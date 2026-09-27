// Komposition: fupa (Struktur/Orte/Logos/Meta) + fussball.de (Spielplan + frische Scores)
// -> ein fertiges LeagueData je Liga (Element in AUTO:leagues).

import type {
  ScraperConfig,
  LeagueConfig,
  LeagueData,
  Team,
  ResultGame,
  Fixture,
  Match,
  Venue,
  MatchVenue,
  RawLeagueGame,
  OfficialStanding,
  TeamKey,
  CompetitionMeta,
} from "../types.ts";
import type { FupaAdapter } from "../adapters/fupa.ts";
import type { FussballAdapter } from "../adapters/fussball.ts";
import { spielUrl } from "../adapters/fussball.ts";
import { Geocoder } from "../io/geocode.ts";

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const GEOCODER_UA = "empor-d2-radar-scraper/1.0";

/** kicker + leagueLabel aus den fupa-Metadaten ableiten (sonst config-Override). */
export function deriveLabels(meta: CompetitionMeta | null): { leagueLabel?: string; kicker?: string } {
  const name = meta?.name ?? "";
  const m = name.match(/^(.*?)\s+(\S*(?:liga|klasse))\s+St\.?\s*(\d+)/i);
  if (!m) return {};
  const jug = (m[1] ?? "").trim();
  const liga = (m[2] ?? "").trim();
  const staffel = m[3] ?? "";
  const region = meta?.region ?? "";
  return { leagueLabel: liga, kicker: `${jug} · ${liga}${region ? ` ${region}` : ""} · Staffel ${staffel}` };
}

/** Ein Empor-Spiel mit aufgelöstem Gegner-Key (Zwischenform vor der Match-Konstruktion). */
export interface KeyedGame {
  date: string;
  time: string;
  oppKey: TeamKey;
  empHome: boolean;
  score: [number, number] | null;
  venue: MatchVenue | null; // DFB-offizieller Spielort (fussball.de), pro Spiel
  spielId?: string;         // fussball.de-Spiel-ID (Detailseite)
}

/** Dedup je Leg (Gegner + Heim/Auswärts): bei Doppelung das Spiel MIT Ergebnis bevorzugen. */
export function dedupLegs(games: KeyedGame[]): KeyedGame[] {
  const byLeg = new Map<string, KeyedGame>();
  for (const g of games) {
    const leg = `${g.oppKey}|${g.empHome ? "H" : "A"}`;
    const prev = byLeg.get(leg);
    if (!prev || (g.score && !prev.score)) byLeg.set(leg, g);
  }
  return [...byLeg.values()];
}

/** fussball.de-Gegnername -> fupa-Key: Overrides, exakt, dann eindeutiger Teilstring. */
export function matchKeyByName(
  oppName: string,
  nameToKey: Record<string, string>,
  nameOf: Map<TeamKey, string>,
): TeamKey | null {
  const n = norm(oppName);
  if (!n) return null;
  const valid = new Set(nameOf.keys());
  for (const [k, key] of Object.entries(nameToKey)) if (norm(k) === n && valid.has(key)) return key;
  for (const [key, name] of nameOf) if (norm(name) === n) return key;
  const cands: Array<[number, TeamKey]> = [];
  for (const [key, name] of nameOf) {
    const fn = norm(name);
    if (fn && (fn.includes(n) || n.includes(fn))) cands.push([Math.abs(fn.length - n.length), key]);
  }
  cands.sort((a, b) => a[0] - b[0]);
  const c0 = cands[0];
  const c1 = cands[1];
  if (c0 && (cands.length === 1 || (c1 && c0[0] !== c1[0]))) return c0[1];
  return null;
}

/** Kontext für {@link splitLeagueGames}: bekannte Teams, Empor-Key, Namens-Mapping und heutiges Datum. */
export interface SplitContext {
  nameToKey: Record<string, string>;
  nameOf: Map<TeamKey, string>;
  empor: TeamKey;
  teams: Set<TeamKey>;
  today: string; // YYYY-MM-DD
}

/**
 * Rein: teilt die fussball.de-Liga-Spiele (name-basiert) in gespielte -> results[] und angesetzte
 * -> fixtures[]. Empor-Spiele und unbekannte Teams fallen raus (Empor kommt aus matches[]). Guards:
 * ein "gespieltes" Spiel in der Zukunft ist unplausibel, ein ungespieltes in der Vergangenheit ist
 * ein unberichtetes Ergebnis – beide werden verworfen.
 */
export function splitLeagueGames(
  games: RawLeagueGame[],
  ctx: SplitContext,
): { results: ResultGame[]; fixtures: Fixture[] } {
  const results: ResultGame[] = [];
  const fixtures: Fixture[] = [];
  for (const g of games) {
    const home = matchKeyByName(g.homeName, ctx.nameToKey, ctx.nameOf);
    const away = matchKeyByName(g.awayName, ctx.nameToKey, ctx.nameOf);
    if (!home || !away || home === ctx.empor || away === ctx.empor) continue;
    if (!ctx.teams.has(home) || !ctx.teams.has(away)) continue;
    const url = g.spielId ? spielUrl(g.spielId) : undefined;
    if (g.score) {
      if (g.date && g.date > ctx.today) continue; // gespielt, aber in der Zukunft -> unplausibel
      const r: ResultGame = { home, away, hs: g.score[0], as: g.score[1], date: g.date };
      if (url) r.url = url;
      results.push(r);
    } else {
      if (g.date && g.date < ctx.today) continue; // vergangenes Spiel ohne Ergebnis (unberichtet)
      const fx: Fixture = { home, away, date: g.date };
      if (g.time) fx.time = g.time;
      if (url) fx.url = url;
      fixtures.push(fx);
    }
  }
  return { results, fixtures };
}

/**
 * Rein: vergleicht die aus results[]+matches[] berechneten Punkte je Team mit der offiziellen
 * fussball.de-Tabelle. Gibt eine kurze Warn-Meldung zurück, wenn Punkte abweichen – sonst undefined.
 * Nicht zuordenbare offizielle Zeilen werden übersprungen (kein Fehlalarm).
 */
export function crossCheckTable(
  official: OfficialStanding[] | null,
  results: ResultGame[],
  matches: Match[],
  teams: Record<TeamKey, Team>,
  nameToKey: Record<string, string>,
  nameOf: Map<TeamKey, string>,
  today: string,
): string | undefined {
  // Offizielle Tabelle nicht ladbar -> ehrlich flaggen (gleiches Warn-Icon), statt still zu überspringen.
  if (!official || official.length === 0) return `Tabelle konnte nicht gegen fussball.de geprüft werden. Stand ${today}.`;
  const pts = new Map<TeamKey, number>();
  const add1 = (k: TeamKey, gf: number, ga: number): void => {
    if (!(k in teams)) return;
    pts.set(k, (pts.get(k) ?? 0) + (gf > ga ? 3 : gf === ga ? 1 : 0));
  };
  for (const r of results) {
    add1(r.home, r.hs, r.as);
    add1(r.away, r.as, r.hs);
  }
  for (const m of matches)
    if (m.score) {
      add1(m.home, m.score[0], m.score[1]);
      add1(m.away, m.score[1], m.score[0]);
    }
  const diffs: string[] = [];
  for (const o of official) {
    const key = matchKeyByName(o.name, nameToKey, nameOf);
    if (!key) continue; // nicht zuordenbar -> kein Fehlalarm
    const ours = pts.get(key) ?? 0;
    if (ours !== o.points) diffs.push(`${teams[key]?.short ?? key} ${ours}≠${o.points}`);
  }
  if (diffs.length === 0) return undefined;
  const shown = diffs.slice(0, 3).join(", ") + (diffs.length > 3 ? " u.a." : "");
  return `Berechnete Tabelle weicht von fussball.de ab (${shown}). Stand ${today}.`;
}

export async function generateLeague(
  cfg: ScraperConfig,
  lg: LeagueConfig,
  fupa: FupaAdapter,
  fussball: FussballAdapter,
): Promise<LeagueData> {
  const slug = lg.competitionSlug;
  const empor = cfg.emporKey;
  const today = new Date().toISOString().slice(0, 10);

  const [rawTeams, fupaGames, meta] = await Promise.all([
    fupa.fetchTeams(slug),
    fupa.fetchGames(slug),
    fupa.fetchMeta(slug),
  ]);

  const derived = deriveLabels(meta);
  const leagueLabel = lg.leagueLabel ?? derived.leagueLabel;
  const kicker = lg.kicker ?? derived.kicker ?? "";
  const title = lg.title ?? `SV Empor Berlin ${lg.switchLabel}`;
  if (!leagueLabel) throw new Error(`${lg.key}: leagueLabel nicht ableitbar (fupa name=${meta?.name})`);

  // Teams: Farben aus der Palette; unser Verein speziell.
  const palette = lg.palette ?? cfg.palette;
  const teams: Record<TeamKey, Team> = {};
  let ci = 0;
  for (const t of [...rawTeams].sort((a, b) => a.key.localeCompare(b.key))) {
    if (t.key === empor) teams[t.key] = { name: "SV Empor Berlin", short: t.short, color: "#1b4fd8", us: true };
    else teams[t.key] = { name: t.name, short: t.short, color: palette[ci++ % palette.length] ?? "#666" };
  }
  const teamKeys = Object.keys(teams);
  const nameOf = new Map(Object.entries(teams).map(([k, t]) => [k, t.name] as const));

  // Spielorte (fupa). venueKeyFor legt den Ort ins venues-Dict an und liefert den Slug.
  const vmap = await fupa.fetchVenueMap(slug);
  const venues: Record<string, Venue> = {};
  const venueKeyFor = (teamKey: TeamKey): string | null => {
    const v = vmap.get(teamKey);
    if (!v) return null;
    venues[v.slug] = { name: cfg.venueNames[v.name] ?? v.name, address: v.address, lat: v.lat, lng: v.lng };
    return v.slug;
  };

  // Heim-Spielort je Team (fürs Mannschafts-Popover) – füllt zugleich das venues-Dict.
  const teamVenues: Record<TeamKey, string> = {};
  for (const k of teamKeys) {
    const s = venueKeyFor(k);
    if (s) teamVenues[k] = s;
  }

  // Links (fupa). Logos NICHT hier holen: sie kommen aus dem Verein-Store (public/logos, je
  // clubSlug eine PNG), befüllt vom Import-Task `make import-logos`, und werden in main.ts als
  // geteilter Pool eingebettet – so doppeln Clubs in beiden Ligen ihre Wappen nicht.
  const links: Record<TeamKey, string> = {};
  for (const t of rawTeams) {
    if (t.link) links[t.key] = t.link;
  }

  // fussball.de-Teamseiten (Name -> URL aus Empors Matchplan), auf die Keys gemappt.
  const fussballLinks: Record<TeamKey, string> = {};
  if (fussball.fetchTeamLinks) {
    for (const tl of await fussball.fetchTeamLinks(lg.fussballTeamId)) {
      const key = matchKeyByName(tl.name, lg.nameToKey ?? {}, nameOf);
      if (key && !fussballLinks[key]) fussballLinks[key] = tl.url;
    }
  }

  // Empor-Spielplan aus fussball.de (frische Scores) -> Key-Mapping, dann Dedup je Leg (|H/|A).
  const schedule = await fussball.fetchSchedule(lg.fussballTeamId, leagueLabel);
  const keyed: KeyedGame[] = [];
  for (const s of schedule) {
    const key = matchKeyByName(s.oppName, lg.nameToKey ?? {}, nameOf);
    if (!key) {
      console.warn(`  ! ${lg.key}: Gegner nicht zugeordnet: ${s.oppName}`);
      continue;
    }
    keyed.push({ date: s.date, time: s.time, oppKey: key, empHome: s.empHome, score: s.score, venue: s.venue, spielId: s.spielId });
  }

  // Spielort PRO SPIEL: fussball.de (Name+Adresse) + Koordinaten via Geocoding. Fällt auf das
  // fupa-Heimstadion zurück, wenn fussball keinen Ort liefert oder das Geocoding leer bleibt.
  const geo = new Geocoder(GEOCODER_UA, cfg.requestDelaySeconds);
  const matchVenueSlug = async (g: KeyedGame, homeKey: TeamKey): Promise<string | null> => {
    if (!g.venue || !g.venue.address) return venueKeyFor(homeKey);
    // Slug adress-basiert, "str."/"straße" vereinheitlicht, damit derselbe Platz nicht doppelt landet.
    const canon = g.venue.address.replace(/stra(ße|sse)|str\.?/gi, "strasse");
    const slug = `fb-${norm(canon).slice(0, 48)}`;
    if (!venues[slug]) {
      const geoc = await geo.geocode(g.venue.address);
      const fupaHome = vmap.get(homeKey);
      const c = geoc ?? (fupaHome ? { lat: fupaHome.lat, lng: fupaHome.lng } : null);
      if (!c) return venueKeyFor(homeKey); // gar keine Koordinaten -> alte Logik
      venues[slug] = { name: cfg.venueNames[g.venue.name] ?? g.venue.name, address: g.venue.address, lat: c.lat, lng: c.lng };
    }
    return slug;
  };

  const matches: Match[] = [];
  for (const g of dedupLegs(keyed)) {
    const home = g.empHome ? empor : g.oppKey;
    const away = g.empHome ? g.oppKey : empor;
    const venue = await matchVenueSlug(g, home);
    matches.push({ date: g.date, time: g.time, home, away, venue, score: g.score, st: null, url: g.spielId ? spielUrl(g.spielId) : "" });
  }
  matches.sort((a, b) => a.date.localeCompare(b.date));

  // Alle Liga-Spiele der übrigen Teams (ohne Empor) frisch von fussball.de: gespielte -> results[]
  // (Modell + Ligaspiele), angesetzte -> fixtures[] (kommende Spiele im Ligaspiele-Browser). Die
  // fussball.de-Matchpläne reichen bis Saisonende, also mehr Vorlauf als fupas kurze PRE-Liste.
  // Die Tabelle wird NICHT mehr hier gebaut – der Client berechnet sie aus results[]+matches[].
  const leagueGames = fussball.fetchLeagueGames ? await fussball.fetchLeagueGames(lg.fussballTeamId, leagueLabel) : [];
  const { results, fixtures } = splitLeagueGames(leagueGames, {
    nameToKey: lg.nameToKey ?? {},
    nameOf,
    empor,
    teams: new Set(Object.keys(teams)),
    today,
  });
  // Sicherheitsnetz: liefert fussball keine Ergebnisse, fupa als Fallback (Struktur, kann verzögert sein).
  if (results.length === 0) {
    console.warn(`  ! ${lg.key}: fussball-Ergebnisse leer -> Fallback fupa`);
    for (const g of fupaGames) {
      if (!g.played || g.homeGoals == null || g.awayGoals == null) continue;
      if (g.home === empor || g.away === empor) continue;
      if (g.date && g.date > today) continue;
      if (!(g.home in teams) || !(g.away in teams)) continue;
      results.push({ home: g.home, away: g.away, hs: g.homeGoals, as: g.awayGoals, date: g.date });
    }
  }
  if (fixtures.length === 0) {
    console.warn(`  ! ${lg.key}: fussball-Ansetzungen leer -> Fallback fupa (PRE)`);
    for (const g of fupaGames) {
      if (g.played || !g.date) continue;
      if (g.home === empor || g.away === empor) continue;
      if (!(g.home in teams) || !(g.away in teams)) continue;
      const fx: Fixture = { home: g.home, away: g.away, date: g.date };
      if (g.time) fx.time = g.time;
      fixtures.push(fx);
    }
  }
  fixtures.sort((a, b) => a.date.localeCompare(b.date) || a.home.localeCompare(b.home));

  // Cross-Source-Check (WP1): berechnete Punkte gegen die offizielle fussball.de-Tabelle. Beide
  // Quellen sind fussball.de – eine Abweichung deutet auf einen Fehler beim Ergebnis-Parsen
  // (Font-Decode/Namens-Zuordnung/Dedup) hin. Soft-Flag (meta.dataWarning), kein Build-Abbruch.
  const dataWarning = fussball.fetchTable
    ? crossCheckTable(await fussball.fetchTable(lg.fussballTeamId), results, matches, teams, lg.nameToKey ?? {}, nameOf, today)
    : undefined;
  const leagueMeta: LeagueData["meta"] = { updated: today, season: cfg.season, fupa: `https://www.fupa.net/league/${slug}` };
  if (dataWarning) {
    leagueMeta.dataWarning = dataWarning;
    console.warn(`  ! ${lg.key}: ${dataWarning}`);
  }

  return {
    ready: true,
    key: lg.key,
    switchLabel: lg.switchLabel,
    title,
    kicker,
    meta: leagueMeta,
    config: cfg.modelConfig,
    teams,
    venues,
    teamVenues,
    matches,
    results,
    fixtures,
    links,
    fussball: fussballLinks,
  };
}
