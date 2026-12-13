// fussball.de adapter: the complete Empor schedule + fresh, font-decoded results +
// the PER-MATCH VENUE (DFB-official, from the match detail page - NOT the home stadium) +
// fresh results of ALL league teams (via the team ids linked in the matchplan).
// The pure parsers (parseMatchplanGames/parseMatchplan/parseScore/parseLocation/cleanVenueName/
// extractTeamIds) are testable without the network.

import type { ScheduleAdapter, RawScheduleGame, RawLeagueGame, RawTeamLink, OfficialStanding, MatchVenue, ScraperConfig } from "../types.ts";
import { getText, sleep } from "../io/http.ts";
import { FontDecoder } from "../io/fontdecode.ts";

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** fussball.de detail page (= venue + official match data) for a match id. */
export const spielUrl = (spielId: string): string => `https://www.fussball.de/spiel/-/spiel/${spielId}`;

/** One game from the matchplan widget (both names, score still font-obfuscated). */
export interface MatchplanGame {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  homeName: string;
  awayName: string;
  scoreCell: string; // font-obfuscated, tags removed
  spielId: string; // fussball.de match id (detail page = venue)
  comp: string; // competition header, e.g. "D-Juniorinnen Bezirksliga St. 1" / "Berlin-Pokal"
}

/** A parsed Empor matchplan row (opponent view). `isLeague` = the row's competition is the league. */
export interface ParsedRow {
  date: string;
  time: string;
  oppName: string;
  empHome: boolean;
  scoreCell: string;
  spielId: string;
  comp: string;
  isLeague: boolean;
}

/** Pure: ALL games of a matchplan widget (no competition filter), each tagged with its competition
 *  header (`comp`). Font name from data-obfuscation. Callers filter by competition as needed. */
export function parseMatchplanGames(html: string): { font: string; games: MatchplanGame[] } {
  const font = html.match(/data-obfuscation="([^"]+)"/)?.[1] ?? "";
  const trs = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1] ?? "");
  const headRe = /[A-Za-zä]+, (\d{2})\.(\d{2})\.(\d{4}) - (\d{2}:\d{2}) Uhr \| ([^<]+?)</;

  let head: { date: string; time: string; league: string } | null = null;
  const games: MatchplanGame[] = [];

  for (const tr of trs) {
    const h = tr.match(headRe);
    if (h) {
      head = { date: `${h[3]}-${h[2]}-${h[1]}`, time: h[4]!, league: (h[5] ?? "").trim() };
      continue;
    }
    const names = [...tr.matchAll(/class="club-name">\s*([^<]+?)\s*</g)].map((m) => (m[1] ?? "").trim());
    if (names.length < 2 || !head) continue;

    const scoreCell = (tr.match(/<td class="column-score">([\s\S]*?)<\/td>/)?.[1] ?? "").replace(/<[^>]+>/g, "");
    const spielId = tr.match(/\/-\/spiel\/([0-9A-Z]+)/)?.[1] ?? "";
    games.push({ date: head.date, time: head.time, homeName: names[0]!, awayName: names[1]!, scoreCell, spielId, comp: head.league });
  }
  return { font, games };
}

/** Pure: ALL Empor rows (opponent view) from the matchplan, each tagged whether it is a league game
 *  (`isLeague`). `leagueName` is the full header of the first league row (for the kicker). */
export function parseMatchplan(html: string, leagueLabel: string): { font: string; rows: ParsedRow[]; leagueName: string } {
  const { font, games } = parseMatchplanGames(html);
  const label = leagueLabel.toLowerCase();
  const rows: ParsedRow[] = [];
  let leagueName = "";
  for (const g of games) {
    const empHome = norm(g.homeName).includes("empor");
    if (!empHome && !norm(g.awayName).includes("empor")) continue; // not an Empor game
    const isLeague = g.comp.toLowerCase().includes(label);
    if (isLeague && !leagueName) leagueName = g.comp;
    rows.push({
      date: g.date,
      time: g.time,
      oppName: empHome ? g.awayName : g.homeName,
      empHome,
      scoreCell: g.scoreCell,
      spielId: g.spielId,
      comp: g.comp,
      isLeague,
    });
  }
  return { font, rows, leagueName };
}

/** Pure: all team ids linked in the matchplan (unique) - the league's opponent teams. */
export function extractTeamIds(html: string): string[] {
  return [...new Set([...html.matchAll(/team-id\/([0-9A-Z]+)/g)].map((m) => m[1]!))];
}

/** Pure: "N:M" (after removing whitespace) -> [home, away], otherwise null (not played). */
export function parseScore(decoded: string): [number, number] | null {
  const sm = decoded.replace(/\s+/g, "").match(/^(\d+):(\d+)$/);
  return sm ? [Number(sm[1]), Number(sm[2])] : null;
}

/**
 * Pure: cleans the fussball.de venue name into a meaningful display name. fussball.de returns
 * "<pitch type>, <place> <court code>" (e.g. "Kunstrasenplatz, Rennbahnstraße KR1"). The pitch
 * type ("Kunstrasenplatz") is the same for all pitches - we show the PLACE ("Rennbahnstraße").
 */
export function cleanVenueName(raw: string): string {
  const segs = raw.split(/,\s*/).map((s) => s.trim()).filter(Boolean);
  const pitch = /platz$|^rasen$|^kunstrasen$/i; // leading pitch type: Kunstrasenplatz, Rasenplatz, …
  const parts = segs.length > 1 && pitch.test(segs[0]!) ? segs.slice(1) : segs;
  const name = parts.join(", ").replace(/\s+[A-Z]{1,3}\d+$/, "").trim(); // remove court code "KR1"
  return name || raw;
}

/**
 * Pure: reads the venue from a fussball.de match detail page. The venue is in
 * `<a class="location" href="…maps?q=ADDRESS"> NAME, ADDRESS </a>`. Name = text before the address.
 */
export function parseLocation(detailHtml: string): MatchVenue | null {
  const a = detailHtml.match(/<a\b([^>]*\bclass="location"[^>]*)>([\s\S]*?)<\/a>/);
  if (!a) return null;
  const href = a[1]!.match(/href="([^"]*)"/)?.[1] ?? "";
  const text = a[2]!.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const address = decodeURIComponent((href.match(/[?&]q=([^&]+)/)?.[1] ?? "").replace(/\+/g, " ")).trim();
  let name = text;
  if (address && text.endsWith(address)) name = text.slice(0, text.length - address.length).replace(/,\s*$/, "").trim();
  name = cleanVenueName(name || address || text);
  return { name, address: address || text };
}

/**
 * Pure: team name -> fussball.de team page from the matchplan widget. Each club is linked as
 * `<a class="club-wrapper" href="…/team-id/…"> … class="club-name">NAME< … </a>`.
 */
export function parseTeamLinks(html: string): RawTeamLink[] {
  const out: RawTeamLink[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/<a\b([^>]*\bclass="club-wrapper"[^>]*)>([\s\S]*?)<\/a>/g)) {
    const url = m[1]!.match(/href="([^"]+)"/)?.[1] ?? "";
    const name = (m[2]!.match(/class="club-name">\s*([^<]+?)\s*</)?.[1] ?? "").trim();
    if (!url || !name || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, url });
  }
  return out;
}

/**
 * Pure: reads the official fussball.de table (second source). Each row has rank, club name and
 * points (the widget is NOT font-obfuscated). Column order: rank, club, points.
 */
export function parseStandings(html: string): OfficialStanding[] {
  const out: OfficialStanding[] = [];
  const re = /class="column-rank[^"]*"[^>]*>\s*(\d+)[.\s]*<[\s\S]*?class="club-name">\s*([^<]+?)\s*<[\s\S]*?class="column-points[^"]*"[^>]*>\s*(\d+)\s*</g;
  for (const m of html.matchAll(re)) out.push({ rank: Number(m[1]), name: m[2]!.trim(), points: Number(m[3]) });
  return out;
}

/**
 * Pure: deduplicates league games by `spielId`, but prefers the entry WITH a result. Rescheduled
 * games appear twice in the matchplan under ONE spielId: an empty reschedule pointer at the old
 * date and the real result at the new one. First-wins would lose the score.
 */
export function dedupBySpielId(games: RawLeagueGame[]): RawLeagueGame[] {
  const by = new Map<string, RawLeagueGame>();
  for (const g of games) {
    if (!g.spielId) continue;
    const prev = by.get(g.spielId);
    if (prev && !(g.score && !prev.score)) continue; // only replace if the new one adds a result
    by.set(g.spielId, g);
  }
  return [...by.values()];
}

export class FussballAdapter implements ScheduleAdapter {
  private readonly dec: FontDecoder;
  private readonly mpCache = new Map<string, Promise<string>>(); // fetch the matchplan per team id only once

  constructor(private readonly cfg: ScraperConfig) {
    this.dec = new FontDecoder(cfg.browserUserAgent);
  }

  private matchplanUrl(teamId: string): string {
    return this.cfg.fussballMatchplan
      .replace("{id}", teamId)
      .replace("{von}", this.cfg.seasonVon)
      .replace("{bis}", this.cfg.seasonBis);
  }

  private matchplanHtml(teamId: string): Promise<string> {
    let p = this.mpCache.get(teamId);
    if (!p) {
      p = getText(this.matchplanUrl(teamId), this.cfg.browserUserAgent, { "X-Requested-With": "XMLHttpRequest" });
      this.mpCache.set(teamId, p);
    }
    return p;
  }

  /** The league's fussball.de team pages (from Empor's matchplan - all opponents + Empor are linked there). */
  async fetchTeamLinks(seedTeamId: string): Promise<RawTeamLink[]> {
    return parseTeamLinks(await this.matchplanHtml(seedTeamId));
  }

  /**
   * The league's official fussball.de table: Empor's team page links the table widget
   * (ajax.team.table with the staffel id). null if the chain (team page -> table URL) can't be resolved.
   */
  async fetchTable(seedTeamId: string): Promise<OfficialStanding[] | null> {
    try {
      const own = parseTeamLinks(await this.matchplanHtml(seedTeamId)).find((l) => l.url.includes(seedTeamId));
      if (!own) return null;
      const page = await getText(own.url, this.cfg.browserUserAgent);
      const tableUrl = page.match(/https:\/\/www\.fussball\.de\/ajax\.team\.table\/-\/[^"'\s<]+/)?.[0];
      if (!tableUrl) return null;
      const rows = parseStandings(await getText(tableUrl, this.cfg.browserUserAgent, { "X-Requested-With": "XMLHttpRequest" }));
      return rows.length ? rows : null;
    } catch {
      return null;
    }
  }

  /**
   * The DFB-official venue of a single game (match detail page). null only when the page genuinely
   * carries no location (e.g. an upcoming game with no venue yet). A network/HTTP error is THROWN,
   * not swallowed - otherwise a transient fussball.de failure silently drops the venue.
   */
  async fetchVenue(spielId: string): Promise<MatchVenue | null> {
    if (!spielId) return null;
    return parseLocation(await getText(spielUrl(spielId), this.cfg.browserUserAgent));
  }

  async fetchSchedule(teamId: string, leagueLabel: string): Promise<{ games: RawScheduleGame[]; league: string }> {
    const html = await this.matchplanHtml(teamId);
    const { font, rows, leagueName } = parseMatchplan(html, leagueLabel);
    const out: RawScheduleGame[] = [];
    for (const r of rows) {
      const decoded = await this.dec.decode(font, r.scoreCell);
      const venue = await this.fetchVenue(r.spielId); // DFB-official venue (also for upcoming games)
      await sleep(this.cfg.requestDelaySeconds);
      out.push({
        date: r.date,
        time: r.time,
        oppName: r.oppName,
        empHome: r.empHome,
        score: parseScore(decoded),
        spielId: r.spielId,
        venue,
        comp: r.comp,
        isLeague: r.isLeague,
      });
    }
    return { games: out, league: leagueName };
  }

  /**
   * ALL league games (played + scheduled) of ALL teams: the seed matchplan (Empor) links every
   * opponent by team id; their matchplans yield all league games (deduplicated by match id).
   * Scores are decoded with each response's own WOFF (null = not played yet).
   */
  async fetchLeagueGames(seedTeamId: string, leagueLabel: string): Promise<RawLeagueGame[]> {
    const seedHtml = await this.matchplanHtml(seedTeamId);
    const teamIds = new Set<string>([seedTeamId, ...extractTeamIds(seedHtml)]);
    const decoded: RawLeagueGame[] = [];

    for (const id of teamIds) {
      const html = id === seedTeamId ? seedHtml : await this.matchplanHtml(id).catch(() => "");
      if (id !== seedTeamId) await sleep(this.cfg.requestDelaySeconds);
      if (!html) continue;
      const { font, games } = parseMatchplanGames(html);
      const label = leagueLabel.toLowerCase();
      for (const g of games) {
        if (!g.spielId || !g.comp.toLowerCase().includes(label)) continue; // league games only
        const score = parseScore(await this.dec.decode(font, g.scoreCell));
        decoded.push({ date: g.date, time: g.time, homeName: g.homeName, awayName: g.awayName, score, spielId: g.spielId });
      }
    }
    return dedupBySpielId(decoded); // per spielId prefer the game WITH a result (rescheduled games)
  }
}
