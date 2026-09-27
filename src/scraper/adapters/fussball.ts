// fussball.de-Adapter: kompletter Empor-Spielplan + frische, font-dekodierte Ergebnisse +
// der SPIELORT PRO SPIEL (DFB-offiziell, aus der Spiel-Detailseite – NICHT das Heimstadion) +
// frische Ergebnisse ALLER Liga-Teams (über die im Matchplan verlinkten Team-IDs).
// Reine Parser (parseMatchplanGames/parseMatchplan/parseScore/parseLocation/cleanVenueName/
// extractTeamIds) sind ohne Netz testbar.

import type { ScheduleAdapter, RawScheduleGame, RawLeagueGame, RawTeamLink, OfficialStanding, MatchVenue, ScraperConfig } from "../types.ts";
import { getText, sleep } from "../io/http.ts";
import { FontDecoder } from "../io/fontdecode.ts";

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** fussball.de-Detailseite (= Spielort + offizielle Spieldaten) zu einer Spiel-ID. */
export const spielUrl = (spielId: string): string => `https://www.fussball.de/spiel/-/spiel/${spielId}`;

/** Ein Liga-Spiel aus dem Matchplan-Widget (beide Namen, Score noch font-obfuskiert). */
export interface MatchplanGame {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  homeName: string;
  awayName: string;
  scoreCell: string; // font-obfuskiert, Tags entfernt
  spielId: string; // fussball.de-Spiel-ID (Detailseite = Spielort)
}

/** Eine geparste Empor-Matchplan-Zeile (Gegner-Sicht). */
export interface ParsedRow {
  date: string;
  time: string;
  oppName: string;
  empHome: boolean;
  scoreCell: string;
  spielId: string;
}

/** Rein: alle Liga-Spiele eines Matchplan-Widgets (kein Team-Filter). Font-Name aus data-obfuscation. */
export function parseMatchplanGames(html: string, leagueLabel: string): { font: string; games: MatchplanGame[] } {
  const font = html.match(/data-obfuscation="([^"]+)"/)?.[1] ?? "";
  const trs = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1] ?? "");
  const headRe = /[A-Za-zä]+, (\d{2})\.(\d{2})\.(\d{4}) - (\d{2}:\d{2}) Uhr \| ([^<]+?)</;
  const label = leagueLabel.toLowerCase();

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
    if (!head.league.toLowerCase().includes(label)) continue;

    const scoreCell = (tr.match(/<td class="column-score">([\s\S]*?)<\/td>/)?.[1] ?? "").replace(/<[^>]+>/g, "");
    const spielId = tr.match(/\/-\/spiel\/([0-9A-Z]+)/)?.[1] ?? "";
    games.push({ date: head.date, time: head.time, homeName: names[0]!, awayName: names[1]!, scoreCell, spielId });
  }
  return { font, games };
}

/** Rein: Empor-Zeilen (Gegner-Sicht) aus dem Matchplan – baut auf parseMatchplanGames auf. */
export function parseMatchplan(html: string, leagueLabel: string): { font: string; rows: ParsedRow[] } {
  const { font, games } = parseMatchplanGames(html, leagueLabel);
  const rows: ParsedRow[] = [];
  for (const g of games) {
    const empHome = norm(g.homeName).includes("empor");
    if (!empHome && !norm(g.awayName).includes("empor")) continue; // kein Empor-Spiel
    rows.push({
      date: g.date,
      time: g.time,
      oppName: empHome ? g.awayName : g.homeName,
      empHome,
      scoreCell: g.scoreCell,
      spielId: g.spielId,
    });
  }
  return { font, rows };
}

/** Rein: alle im Matchplan verlinkten Team-IDs (eindeutig) – die Gegner-Teams der Liga. */
export function extractTeamIds(html: string): string[] {
  return [...new Set([...html.matchAll(/team-id\/([0-9A-Z]+)/g)].map((m) => m[1]!))];
}

/** Rein: "N:M" (nach Whitespace-Entfernung) -> [heim, gast], sonst null (nicht gespielt). */
export function parseScore(decoded: string): [number, number] | null {
  const sm = decoded.replace(/\s+/g, "").match(/^(\d+):(\d+)$/);
  return sm ? [Number(sm[1]), Number(sm[2])] : null;
}

/**
 * Rein: säubert den fussball.de-Ortsnamen zu einem aussagekräftigen Anzeigenamen. fussball.de
 * liefert "<Platztyp>, <Ort> <Platz-Code>" (z.B. "Kunstrasenplatz, Rennbahnstraße KR1"). Der
 * Platztyp ("Kunstrasenplatz") ist für alle Plätze gleich – wir zeigen den ORT ("Rennbahnstraße").
 */
export function cleanVenueName(raw: string): string {
  const segs = raw.split(/,\s*/).map((s) => s.trim()).filter(Boolean);
  const pitch = /platz$|^rasen$|^kunstrasen$/i; // führender Platztyp: Kunstrasenplatz, Rasenplatz, …
  const parts = segs.length > 1 && pitch.test(segs[0]!) ? segs.slice(1) : segs;
  const name = parts.join(", ").replace(/\s+[A-Z]{1,3}\d+$/, "").trim(); // Platz-Code "KR1" entfernen
  return name || raw;
}

/**
 * Rein: liest den Spielort aus einer fussball.de-Spiel-Detailseite. Der Ort steht in
 * `<a class="location" href="…maps?q=ADRESSE"> NAME, ADRESSE </a>`. Name = Text vor der Adresse.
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
 * Rein: Team-Name -> fussball.de-Teamseite aus dem Matchplan-Widget. Jeder Verein ist als
 * `<a class="club-wrapper" href="…/team-id/…"> … class="club-name">NAME< … </a>` verlinkt.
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
 * Rein: liest die offizielle fussball.de-Tabelle (Zweitquelle). Jede Zeile hat Rang, Vereinsname
 * und Punkte (Widget ist NICHT font-obfuskiert). Reihenfolge der Spalten: rank, club, points.
 */
export function parseStandings(html: string): OfficialStanding[] {
  const out: OfficialStanding[] = [];
  const re = /class="column-rank[^"]*"[^>]*>\s*(\d+)[.\s]*<[\s\S]*?class="club-name">\s*([^<]+?)\s*<[\s\S]*?class="column-points[^"]*"[^>]*>\s*(\d+)\s*</g;
  for (const m of html.matchAll(re)) out.push({ rank: Number(m[1]), name: m[2]!.trim(), points: Number(m[3]) });
  return out;
}

/**
 * Rein: dedupliziert Liga-Spiele je `spielId`, bevorzugt aber den Eintrag MIT Ergebnis. Verlegte
 * Spiele stehen im Matchplan doppelt unter EINER spielId: ein leerer Verlegungs-Zeiger am alten
 * Termin und das echte Ergebnis am neuen. First-wins würde den Score verlieren.
 */
export function dedupBySpielId(games: RawLeagueGame[]): RawLeagueGame[] {
  const by = new Map<string, RawLeagueGame>();
  for (const g of games) {
    if (!g.spielId) continue;
    const prev = by.get(g.spielId);
    if (prev && !(g.score && !prev.score)) continue; // nur ersetzen, wenn neu ein Ergebnis bringt
    by.set(g.spielId, g);
  }
  return [...by.values()];
}

export class FussballAdapter implements ScheduleAdapter {
  private readonly dec: FontDecoder;
  private readonly mpCache = new Map<string, Promise<string>>(); // Matchplan je Team-ID nur einmal holen

  constructor(private readonly cfg: ScraperConfig) {
    this.dec = new FontDecoder(cfg.userAgent);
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
      p = getText(this.matchplanUrl(teamId), this.cfg.userAgent, { "X-Requested-With": "XMLHttpRequest" });
      this.mpCache.set(teamId, p);
    }
    return p;
  }

  /** fussball.de-Teamseiten der Liga (aus Empors Matchplan – dort sind alle Gegner + Empor verlinkt). */
  async fetchTeamLinks(seedTeamId: string): Promise<RawTeamLink[]> {
    return parseTeamLinks(await this.matchplanHtml(seedTeamId));
  }

  /**
   * Offizielle fussball.de-Tabelle der Liga: Empors Teamseite verlinkt das Tabellen-Widget
   * (ajax.team.table mit Staffel-ID). null, wenn die Kette (Teamseite -> Tabellen-URL) nicht auflösbar ist.
   */
  async fetchTable(seedTeamId: string): Promise<OfficialStanding[] | null> {
    try {
      const own = parseTeamLinks(await this.matchplanHtml(seedTeamId)).find((l) => l.url.includes(seedTeamId));
      if (!own) return null;
      const page = await getText(own.url, this.cfg.userAgent);
      const tableUrl = page.match(/https:\/\/www\.fussball\.de\/ajax\.team\.table\/-\/[^"'\s<]+/)?.[0];
      if (!tableUrl) return null;
      const rows = parseStandings(await getText(tableUrl, this.cfg.userAgent, { "X-Requested-With": "XMLHttpRequest" }));
      return rows.length ? rows : null;
    } catch {
      return null;
    }
  }

  private async fetchVenue(spielId: string): Promise<MatchVenue | null> {
    if (!spielId) return null;
    try {
      return parseLocation(await getText(spielUrl(spielId), this.cfg.userAgent));
    } catch {
      return null;
    }
  }

  async fetchSchedule(teamId: string, leagueLabel: string): Promise<RawScheduleGame[]> {
    const html = await this.matchplanHtml(teamId);
    const { font, rows } = parseMatchplan(html, leagueLabel);
    const out: RawScheduleGame[] = [];
    for (const r of rows) {
      const decoded = await this.dec.decode(font, r.scoreCell);
      const venue = await this.fetchVenue(r.spielId); // DFB-offizieller Spielort (auch für kommende Spiele)
      await sleep(this.cfg.requestDelaySeconds);
      out.push({
        date: r.date,
        time: r.time,
        oppName: r.oppName,
        empHome: r.empHome,
        score: parseScore(decoded),
        spielId: r.spielId,
        venue,
      });
    }
    return out;
  }

  /**
   * ALLE Liga-Spiele (gespielt + angesetzt) ALLER Teams: der Seed-Matchplan (Empor) verlinkt jeden
   * Gegner mit Team-ID; über deren Matchpläne kommen alle Liga-Spiele (dedupliziert per Spiel-ID).
   * Scores werden mit dem jeweils response-eigenen WOFF dekodiert (null = noch nicht gespielt).
   */
  async fetchLeagueGames(seedTeamId: string, leagueLabel: string): Promise<RawLeagueGame[]> {
    const seedHtml = await this.matchplanHtml(seedTeamId);
    const teamIds = new Set<string>([seedTeamId, ...extractTeamIds(seedHtml)]);
    const decoded: RawLeagueGame[] = [];

    for (const id of teamIds) {
      const html = id === seedTeamId ? seedHtml : await this.matchplanHtml(id).catch(() => "");
      if (id !== seedTeamId) await sleep(this.cfg.requestDelaySeconds);
      if (!html) continue;
      const { font, games } = parseMatchplanGames(html, leagueLabel);
      for (const g of games) {
        if (!g.spielId) continue;
        const score = parseScore(await this.dec.decode(font, g.scoreCell));
        decoded.push({ date: g.date, time: g.time, homeName: g.homeName, awayName: g.awayName, score, spielId: g.spielId });
      }
    }
    return dedupBySpielId(decoded); // je spielId das Spiel MIT Ergebnis bevorzugen (verlegte Spiele)
  }
}
