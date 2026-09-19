// Gemeinsame Bausteine der Modelle: Tabelle bauen + Stärken schätzen.
// Diese Ratings sind verteilungs-UNABHÄNGIG: Poisson- und NegBinom-Adapter teilen sie sich,
// nur die ScoreDist (dists.ts) unterscheidet sich.

import type { ModelConfig, TableRow, TeamKey } from "../types.ts";
import type { PlayedGame, Ratings } from "./types.ts";

export function buildTable(games: PlayedGame[], teamKeys: TeamKey[]): TableRow[] {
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

export function leagueAvg(table: Map<TeamKey, TableRow>): number {
  let g = 0;
  let goals = 0;
  for (const r of table.values()) {
    g += r.sp;
    goals += r.gf;
  }
  return g > 0 ? goals / g : 3;
}

/** Flache Stärken (att=def=1) auf Basis des Ligaschnitts – für die Liga-Ø-Baseline. */
export function flatRatings(cm: ModelConfig, teamKeys: TeamKey[], tableRows: TableRow[]): Ratings {
  const mu = leagueAvg(new Map(tableRows.map((r) => [r.team, r] as const)));
  return {
    att: new Map(teamKeys.map((t) => [t, 1])),
    def: new Map(teamKeys.map((t) => [t, 1])),
    H: cm.homeAdvFallback,
    mu,
  };
}

/**
 * Exponentielle Zeitgewichtung (Dixon-Coles): ein Spiel `d` Tage vor dem Stichtag zählt
 * 0.5^(d/halfLifeDays). Ohne Datum/gültigen Stichtag = Gewicht 1 (ungewichtet).
 */
export function decayWeights(games: PlayedGame[], asOf: string, halfLifeDays: number): number[] {
  const t0 = Date.parse(asOf);
  return games.map((g) => {
    if (!g.date || !Number.isFinite(t0)) return 1;
    const days = Math.max(0, (t0 - Date.parse(g.date)) / 86_400_000);
    return Math.pow(0.5, days / halfLifeDays);
  });
}

/** Gegner-adjustierte Angriffs-/Abwehrstärke, gemischt mit Tabellen-Stärke (Port aus template.html). */
export function computeRatings(
  cm: ModelConfig,
  games: PlayedGame[],
  teamKeys: TeamKey[],
  tableRows: TableRow[],
  weights?: readonly number[],
): Ratings {
  const wt = (i: number): number => weights?.[i] ?? 1;
  const table = new Map(tableRows.map((r) => [r.team, r] as const));
  const tRow = (t: TeamKey): TableRow => table.get(t) ?? { team: t, sp: 0, g: 0, u: 0, v: 0, gf: 0, ga: 0 };
  const L = leagueAvg(table);

  const norm = (o: Map<TeamKey, number>): void => {
    let s = 0;
    for (const t of teamKeys) s += o.get(t) ?? 0;
    const mean = teamKeys.length ? s / teamKeys.length : 1;
    if (mean > 0) for (const t of teamKeys) o.set(t, (o.get(t) ?? 0) / mean);
  };

  let hg = 0;
  let ag = 0;
  let W = 0;
  games.forEach((x, i) => {
    const w = wt(i);
    hg += w * x.hg;
    ag += w * x.ag;
    W += w;
  });
  let H = games.length >= 6 && ag > 0 ? Math.sqrt(hg / Math.max(ag, 0.1)) : cm.homeAdvFallback;
  H = Math.min(1.5, Math.max(1.0, H));
  if (!Number.isFinite(H)) H = cm.homeAdvFallback;
  const mu = W > 0 ? (hg + ag) / (2 * W) : L;

  const a = new Map<TeamKey, number>(teamKeys.map((t) => [t, 1]));
  const d = new Map<TeamKey, number>(teamKeys.map((t) => [t, 1]));
  const mg = new Map<TeamKey, number>(teamKeys.map((t) => [t, 0]));
  games.forEach((x, i) => {
    const w = wt(i);
    mg.set(x.home, (mg.get(x.home) ?? 0) + w);
    mg.set(x.away, (mg.get(x.away) ?? 0) + w);
  });
  for (let it = 0; it < cm.iters; it++) {
    const an = new Map<TeamKey, number>(teamKeys.map((t) => [t, 0]));
    const ad = new Map<TeamKey, number>(teamKeys.map((t) => [t, 0]));
    games.forEach((x, i) => {
      const w = wt(i);
      an.set(x.home, (an.get(x.home) ?? 0) + w * x.hg);
      ad.set(x.home, (ad.get(x.home) ?? 0) + w * mu * (d.get(x.away) ?? 1) * H);
      an.set(x.away, (an.get(x.away) ?? 0) + w * x.ag);
      ad.set(x.away, (ad.get(x.away) ?? 0) + (w * mu * (d.get(x.home) ?? 1)) / H);
    });
    for (const t of teamKeys) if ((ad.get(t) ?? 0) > 0) a.set(t, (an.get(t) ?? 0) / (ad.get(t) ?? 1));
    const cn = new Map<TeamKey, number>(teamKeys.map((t) => [t, 0]));
    const cd = new Map<TeamKey, number>(teamKeys.map((t) => [t, 0]));
    games.forEach((x, i) => {
      const w = wt(i);
      cn.set(x.home, (cn.get(x.home) ?? 0) + w * x.ag);
      cd.set(x.home, (cd.get(x.home) ?? 0) + (w * mu * (a.get(x.away) ?? 1)) / H);
      cn.set(x.away, (cn.get(x.away) ?? 0) + w * x.hg);
      cd.set(x.away, (cd.get(x.away) ?? 0) + w * mu * (a.get(x.home) ?? 1) * H);
    });
    for (const t of teamKeys) if ((cd.get(t) ?? 0) > 0) d.set(t, (cn.get(t) ?? 0) / (cd.get(t) ?? 1));
    norm(a);
    norm(d);
  }

  const k = cm.pseudoGames;
  const att = new Map<TeamKey, number>();
  const def = new Map<TeamKey, number>();
  for (const t of teamKeys) {
    const m = mg.get(t) ?? 0;
    const w = m + k > 0 ? m / (m + k) : 0;
    const adjA = w * (a.get(t) ?? 1) + (1 - w);
    const adjD = w * (d.get(t) ?? 1) + (1 - w);
    const sp = tRow(t).sp;
    const wr = sp + k > 0 ? sp / (sp + k) : 0;
    const rawA = wr * ((sp ? tRow(t).gf / sp : L) / L) + (1 - wr);
    const rawD = wr * ((sp ? tRow(t).ga / sp : L) / L) + (1 - wr);
    const c = sp > 0 ? Math.min(1, m / sp) : m > 0 ? 1 : 0;
    att.set(t, c * adjA + (1 - c) * rawA);
    def.set(t, c * adjD + (1 - c) * rawD);
  }
  return { att, def, H, mu: L };
}
