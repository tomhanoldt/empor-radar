// fussball.de-Adapter: kompletter Empor-Spielplan + frische, font-dekodierte Ergebnisse +
// der SPIELORT PRO SPIEL (DFB-offiziell, aus der Spiel-Detailseite – NICHT das Heimstadion) +
// frische Ergebnisse ALLER Liga-Teams (über die im Matchplan verlinkten Team-IDs).
// Reine Parser (parseMatchplanGames/parseMatchplan/parseScore/parseLocation/cleanVenueName/
// extractTeamIds) sind ohne Netz testbar.

import type { ScheduleAdapter, RawScheduleGame, RawResultGame, MatchVenue, ScraperConfig } from "../types.ts";
import { getText, sleep } from "../http.ts";
import { FontDecoder } from "../fontdecode.ts";

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const detailUrl = (spielId: string): string => `https://www.fussball.de/spiel/-/spiel/${spielId}`;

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

export class FussballAdapter implements ScheduleAdapter {
  private readonly dec: FontDecoder;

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
    return getText(this.matchplanUrl(teamId), this.cfg.userAgent, { "X-Requested-With": "XMLHttpRequest" });
  }

  private async fetchVenue(spielId: string): Promise<MatchVenue | null> {
    if (!spielId) return null;
    try {
      return parseLocation(await getText(detailUrl(spielId), this.cfg.userAgent));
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
        venue,
      });
    }
    return out;
  }

  /**
   * Frische Ergebnisse ALLER Liga-Teams: der Seed-Matchplan (Empor) verlinkt jeden Gegner mit
   * Team-ID; über deren Matchpläne kommen alle Liga-Spiele (dedupliziert per Spiel-ID). Scores
   * werden mit dem jeweils response-eigenen WOFF dekodiert. Nur gespielte Spiele.
   */
  async fetchLeagueResults(seedTeamId: string, leagueLabel: string): Promise<RawResultGame[]> {
    const seedHtml = await this.matchplanHtml(seedTeamId);
    const teamIds = new Set<string>([seedTeamId, ...extractTeamIds(seedHtml)]);
    const bySpiel = new Map<string, RawResultGame>();

    for (const id of teamIds) {
      const html = id === seedTeamId ? seedHtml : await this.matchplanHtml(id).catch(() => "");
      if (id !== seedTeamId) await sleep(this.cfg.requestDelaySeconds);
      if (!html) continue;
      const { font, games } = parseMatchplanGames(html, leagueLabel);
      for (const g of games) {
        if (!g.spielId || bySpiel.has(g.spielId)) continue;
        const score = parseScore(await this.dec.decode(font, g.scoreCell));
        if (!score) continue; // nur gespielte
        bySpiel.set(g.spielId, { date: g.date, homeName: g.homeName, awayName: g.awayName, score });
      }
    }
    return [...bySpiel.values()];
  }
}
