// fussball.de-Adapter: vollständiger Empor-Spielplan + frische, font-dekodierte Ergebnisse.
// Quelle: Matchplan-Widget (ajax.team.matchplan). Scores sind per response-eigener WOFF
// verschleiert -> FontDecoder. Gegner kommen als ROHER NAME (Key-Mapping erst im generate).

import type { ScheduleAdapter, RawScheduleGame, ScraperConfig } from "../types.ts";
import { getText } from "../http.ts";
import { FontDecoder } from "../fontdecode.ts";

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, "");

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
    const font = html.match(/data-obfuscation="([^"]+)"/)?.[1] ?? "";

    const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1] ?? "");
    const headRe = /[A-Za-zä]+, (\d{2})\.(\d{2})\.(\d{4}) - (\d{2}:\d{2}) Uhr \| ([^<]+?)</;

    let head: { date: string; time: string; league: string } | null = null;
    const out: RawScheduleGame[] = [];

    for (const row of rows) {
      const h = row.match(headRe);
      if (h) {
        head = { date: `${h[3]}-${h[2]}-${h[1]}`, time: h[4]!, league: (h[5] ?? "").trim() };
        continue;
      }
      const names = [...row.matchAll(/class="club-name">\s*([^<]+?)\s*</g)].map((m) => (m[1] ?? "").trim());
      if (names.length < 2 || !head) continue;
      if (!head.league.toLowerCase().includes(leagueLabel.toLowerCase())) continue;

      const empHome = norm(names[0]!).includes("empor");
      if (!empHome && !norm(names[1]!).includes("empor")) continue; // kein Empor-Spiel -> überspringen
      const oppName = empHome ? names[1]! : names[0]!;

      // Score aus der column-score-Zelle font-dekodieren; "N:M" = gespielt, sonst null.
      const cell = row.match(/<td class="column-score">([\s\S]*?)<\/td>/)?.[1] ?? "";
      const decoded = (await this.dec.decode(font, cell.replace(/<[^>]+>/g, ""))).replace(/\s+/g, "");
      const sm = decoded.match(/^(\d+):(\d+)$/);
      const score: [number, number] | null = sm ? [Number(sm[1]), Number(sm[2])] : null;

      out.push({ date: head.date, time: head.time, oppName, empHome, score });
    }
    return out;
  }
}
