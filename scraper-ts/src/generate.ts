// Komposition: fupa (Struktur/Orte/Logos/Meta) + fussball.de (Spielplan + frische Scores)
// -> ein fertiges LeagueData je Liga (Element in AUTO:leagues).

import type {
  ScraperConfig,
  LeagueConfig,
  LeagueData,
  Team,
  TableRow,
  ResultGame,
  Fixture,
  Match,
  Venue,
  TeamKey,
  CompetitionMeta,
} from "./types.ts";
import type { FupaAdapter } from "./adapters/fupa.ts";
import type { FussballAdapter } from "./adapters/fussball.ts";

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** kicker + leagueLabel aus den fupa-Metadaten ableiten (sonst config-Override). */
function deriveLabels(meta: CompetitionMeta | null): { leagueLabel?: string; kicker?: string } {
  const name = meta?.name ?? "";
  const m = name.match(/^(.*?)\s+(\S*(?:liga|klasse))\s+St\.?\s*(\d+)/i);
  if (!m) return {};
  const jug = (m[1] ?? "").trim();
  const liga = (m[2] ?? "").trim();
  const staffel = m[3] ?? "";
  const region = meta?.region ?? "";
  return { leagueLabel: liga, kicker: `${jug} · ${liga}${region ? " " + region : ""} · Staffel ${staffel}` };
}

/** fussball.de-Gegnername -> fupa-Key: Overrides, exakt, dann eindeutiger Teilstring. */
function matchKeyByName(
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

interface PlayedGame {
  home: TeamKey;
  away: TeamKey;
  hg: number;
  ag: number;
}

function buildTable(games: PlayedGame[], teamKeys: TeamKey[]): TableRow[] {
  const rows = new Map<TeamKey, TableRow>();
  for (const t of teamKeys) rows.set(t, { team: t, sp: 0, g: 0, u: 0, v: 0, gf: 0, ga: 0 });
  for (const gm of games) {
    for (const [k, gf, ga] of [
      [gm.home, gm.hg, gm.ag],
      [gm.away, gm.ag, gm.hg],
    ] as const) {
      const r = rows.get(k);
      if (!r) continue;
      r.sp++;
      r.gf += gf;
      r.ga += ga;
      if (gf > ga) r.g++;
      else if (gf === ga) r.u++;
      else r.v++;
    }
  }
  return [...rows.values()].sort((a, b) => {
    const pa = a.g * 3 + a.u;
    const pb = b.g * 3 + b.u;
    return pb - pa || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.team.localeCompare(b.team);
  });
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

  // Spielorte (fupa) – nur die referenzierten landen im venues-Dict.
  const vmap = await fupa.fetchVenueMap(slug);
  const venues: Record<string, Venue> = {};
  const venueKeyFor = (teamKey: TeamKey): string | null => {
    const v = vmap.get(teamKey);
    if (!v) return null;
    venues[v.slug] = { name: cfg.venueNames[v.name] ?? v.name, address: v.address, lat: v.lat, lng: v.lng };
    return v.slug;
  };

  // Logos + Links (fupa)
  const logos: Record<TeamKey, string> = {};
  const links: Record<TeamKey, string> = {};
  for (const t of rawTeams) {
    if (t.link) links[t.key] = t.link;
    const logo = await fupa.fetchLogo(t.logoBase);
    if (logo) logos[t.key] = logo;
  }

  // Empor-Spielplan aus fussball.de (frische Scores) -> Key-Mapping + Dedup je Leg (|H/|A).
  const schedule = await fussball.fetchSchedule(lg.fussballTeamId, leagueLabel);
  const byLeg = new Map<
    string,
    { date: string; time: string; oppKey: TeamKey; empHome: boolean; score: [number, number] | null }
  >();
  for (const s of schedule) {
    const key = matchKeyByName(s.oppName, lg.nameToKey ?? {}, nameOf);
    if (!key) {
      console.warn(`  ! ${lg.key}: Gegner nicht zugeordnet: ${s.oppName}`);
      continue;
    }
    const leg = `${key}|${s.empHome ? "H" : "A"}`;
    const prev = byLeg.get(leg);
    if (!prev || (s.score && !prev.score)) {
      byLeg.set(leg, { date: s.date, time: s.time, oppKey: key, empHome: s.empHome, score: s.score });
    }
  }

  const matches: Match[] = [];
  for (const g of byLeg.values()) {
    const home = g.empHome ? empor : g.oppKey;
    const away = g.empHome ? g.oppKey : empor;
    matches.push({ date: g.date, time: g.time, home, away, venue: venueKeyFor(home), score: g.score, st: null, url: "" });
  }
  matches.sort((a, b) => a.date.localeCompare(b.date));

  // Tabelle/Modell: fupa-Nicht-Empor-Spiele (Zukunfts-Guard) + Empors fussball-Spiele.
  const results: ResultGame[] = [];
  const played: PlayedGame[] = [];
  for (const g of fupaGames) {
    if (!g.played || g.homeGoals == null || g.awayGoals == null) continue;
    if (g.home === empor || g.away === empor) continue; // Empor kommt frisch aus fussball
    if (g.date && g.date > today) continue; // "gespieltes" Zukunfts-Spiel verwerfen
    if (!(g.home in teams) || !(g.away in teams)) continue;
    results.push({ home: g.home, away: g.away, hs: g.homeGoals, as: g.awayGoals });
    played.push({ home: g.home, away: g.away, hg: g.homeGoals, ag: g.awayGoals });
  }
  for (const m of matches) {
    if (m.score) played.push({ home: m.home, away: m.away, hg: m.score[0], ag: m.score[1] });
  }
  const table = buildTable(played, teamKeys);

  // Künftige Ansetzungen der übrigen Teams (fupa PRE, ohne Empor) – nur fürs Popover.
  const fixSeen = new Set<string>();
  const fixtures: Fixture[] = [];
  for (const g of fupaGames) {
    if (g.played || !g.date) continue;
    if (g.home === empor || g.away === empor) continue;
    if (!(g.home in teams) || !(g.away in teams)) continue;
    const sig = `${g.date}|${g.home}|${g.away}`;
    if (fixSeen.has(sig)) continue;
    fixSeen.add(sig);
    fixtures.push({ home: g.home, away: g.away, date: g.date });
  }
  fixtures.sort((a, b) => a.date.localeCompare(b.date) || a.home.localeCompare(b.home));

  return {
    ready: true,
    key: lg.key,
    switchLabel: lg.switchLabel,
    title,
    kicker,
    meta: { updated: today, season: cfg.season, fupa: `https://www.fupa.net/league/${slug}` },
    config: cfg.modelConfig,
    teams,
    venues,
    table,
    matches,
    results,
    fixtures,
    logos,
    links,
  };
}
