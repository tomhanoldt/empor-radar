// fussball.de-Adapter: vollständiger Empor-Spielplan + frische, font-dekodierte Ergebnisse.
// Quelle: Matchplan-Widget (ajax.team.matchplan). Scores sind per response-eigener WOFF
// verschleiert -> FontDecoder. Gegner kommen als ROHER NAME (Key-Mapping erst im generate).
//
// Aufgeteilt: parseMatchplan() ist REIN (HTML -> Empor-Zeilen, Score noch obfuskiert),
// fetchSchedule() ergänzt nur Netz-Fetch + async Font-Decode. So ist das Parsing testbar.

import type { ScheduleAdapter, RawScheduleGame, ScraperConfig } from "../types.ts";
import { getText } from "../http.ts";
import { FontDecoder } from "../fontdecode.ts";

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Eine geparste Matchplan-Zeile; `scoreCell` ist noch font-obfuskiert (Tags entfernt). */
export interface ParsedRow {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  oppName: string;
  empHome: boolean;
  scoreCell: string;
}

/**
 * Rein: parst das Matchplan-HTML zu Empor-Zeilen der gesuchten Liga. Der Font-Name (WOFF-ID)
 * kommt aus data-obfuscation; die Scores bleiben obfuskiert (Decode passiert netzseitig).
 */
export function parseMatchplan(html: string, leagueLabel: string): { font: string; rows: ParsedRow[] } {
  const font = html.match(/data-obfuscation="([^"]+)"/)?.[1] ?? "";
  const trs = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1] ?? "");
  const headRe = /[A-Za-zä]+, (\d{2})\.(\d{2})\.(\d{4}) - (\d{2}:\d{2}) Uhr \| ([^<]+?)</;
  const label = leagueLabel.toLowerCase();

  let head: { date: string; time: string; league: string } | null = null;
  const rows: ParsedRow[] = [];

  for (const tr of trs) {
    const h = tr.match(headRe);
    if (h) {
      head = { date: `${h[3]}-${h[2]}-${h[1]}`, time: h[4]!, league: (h[5] ?? "").trim() };
      continue;
    }
    const names = [...tr.matchAll(/class="club-name">\s*([^<]+?)\s*</g)].map((m) => (m[1] ?? "").trim());
    if (names.length < 2 || !head) continue;
    if (!head.league.toLowerCase().includes(label)) continue;

    const empHome = norm(names[0]!).includes("empor");
    if (!empHome && !norm(names[1]!).includes("empor")) continue; // kein Empor-Spiel
    const oppName = empHome ? names[1]! : names[0]!;
    const scoreCell = (tr.match(/<td class="column-score">([\s\S]*?)<\/td>/)?.[1] ?? "").replace(/<[^>]+>/g, "");

    rows.push({ date: head.date, time: head.time, oppName, empHome, scoreCell });
  }
  return { font, rows };
}

/** Rein: "N:M" (nach Whitespace-Entfernung) -> [heim, gast], sonst null (nicht gespielt). */
export function parseScore(decoded: string): [number, number] | null {
  const sm = decoded.replace(/\s+/g, "").match(/^(\d+):(\d+)$/);
  return sm ? [Number(sm[1]), Number(sm[2])] : null;
}

export class FussballAdapter implements ScheduleAdapter {
  private readonly dec: FontDecoder;

  constructor(private readonly cfg: ScraperConfig) {
    this.dec = new FontDecoder(cfg.userAgent);
  }

  async fetchSchedule(teamId: string, leagueLabel: string): Promise<RawScheduleGame[]> {
    const url = this.cfg.fussballMatchplan
      .replace("{id}", teamId)
      .replace("{von}", this.cfg.seasonVon)
      .replace("{bis}", this.cfg.seasonBis);
    const html = await getText(url, this.cfg.userAgent, { "X-Requested-With": "XMLHttpRequest" });

    const { font, rows } = parseMatchplan(html, leagueLabel);
    const out: RawScheduleGame[] = [];
    for (const r of rows) {
      const decoded = await this.dec.decode(font, r.scoreCell);
      out.push({ date: r.date, time: r.time, oppName: r.oppName, empHome: r.empHome, score: parseScore(decoded) });
    }
    return out;
  }
}
