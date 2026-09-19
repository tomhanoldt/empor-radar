// Prognosemodell (Port von template.html computeRatings/predict) + Verteilungen + Metriken.
// Wird vom Backtest (WP2/WP3) genutzt und liefert build_table auch an generate.ts.

import type { ModelConfig, TableRow, TeamKey } from "./types.ts";

export interface PlayedGame {
  home: TeamKey;
  away: TeamKey;
  hg: number;
  ag: number;
}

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

function leagueAvg(table: Map<TeamKey, TableRow>): number {
  let g = 0;
  let goals = 0;
  for (const r of table.values()) {
    g += r.sp;
    goals += r.gf;
  }
  return g > 0 ? goals / g : 3;
}

export interface Ratings {
  att: Map<TeamKey, number>;
  def: Map<TeamKey, number>;
  H: number;
  mu: number;
}

/** Gegner-adjustierte Angriffs-/Abwehrstärke, gemischt mit Tabellen-Stärke (Port). */
export function computeRatings(
  cm: ModelConfig,
  games: PlayedGame[],
  teamKeys: TeamKey[],
  tableRows: TableRow[],
): Ratings {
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
  for (const x of games) {
    hg += x.hg;
    ag += x.ag;
  }
  let H = games.length >= 6 && ag > 0 ? Math.sqrt(hg / Math.max(ag, 0.1)) : cm.homeAdvFallback;
  H = Math.min(1.5, Math.max(1.0, H));
  if (!Number.isFinite(H)) H = cm.homeAdvFallback;
  const mu = games.length ? games.reduce((s, x) => s + x.hg + x.ag, 0) / (2 * games.length) : L;

  const a = new Map<TeamKey, number>(teamKeys.map((t) => [t, 1]));
  const d = new Map<TeamKey, number>(teamKeys.map((t) => [t, 1]));
  const mg = new Map<TeamKey, number>(teamKeys.map((t) => [t, 0]));
  for (const x of games) {
    mg.set(x.home, (mg.get(x.home) ?? 0) + 1);
    mg.set(x.away, (mg.get(x.away) ?? 0) + 1);
  }
  for (let it = 0; it < cm.iters; it++) {
    const an = new Map<TeamKey, number>(teamKeys.map((t) => [t, 0]));
    const ad = new Map<TeamKey, number>(teamKeys.map((t) => [t, 0]));
    for (const x of games) {
      an.set(x.home, (an.get(x.home) ?? 0) + x.hg);
      ad.set(x.home, (ad.get(x.home) ?? 0) + mu * (d.get(x.away) ?? 1) * H);
      an.set(x.away, (an.get(x.away) ?? 0) + x.ag);
      ad.set(x.away, (ad.get(x.away) ?? 0) + (mu * (d.get(x.home) ?? 1)) / H);
    }
    for (const t of teamKeys) if ((ad.get(t) ?? 0) > 0) a.set(t, (an.get(t) ?? 0) / (ad.get(t) ?? 1));
    const cn = new Map<TeamKey, number>(teamKeys.map((t) => [t, 0]));
    const cd = new Map<TeamKey, number>(teamKeys.map((t) => [t, 0]));
    for (const x of games) {
      cn.set(x.home, (cn.get(x.home) ?? 0) + x.ag);
      cd.set(x.home, (cd.get(x.home) ?? 0) + (mu * (a.get(x.away) ?? 1)) / H);
      cn.set(x.away, (cn.get(x.away) ?? 0) + x.hg);
      cd.set(x.away, (cd.get(x.away) ?? 0) + mu * (a.get(x.home) ?? 1) * H);
    }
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

// -------------------------------------------------- Verteilungen -----------------
function factorial(n: number): number {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}
export const poisPmf = (k: number, lam: number): number => (Math.exp(-lam) * lam ** k) / factorial(k);

/** Negative-Binomial-PMF (Mittel lam, Dispersion r; r->inf ~ Poisson). */
export function nbPmf(k: number, lam: number, r: number): number {
  const p = r / (r + lam);
  const lg = lgamma(k + r) - lgamma(r) - lgamma(k + 1);
  return Math.exp(lg + r * Math.log(p) + k * Math.log(1 - p));
}

/** Dispersion r aus Toren je Team/Spiel (Momentenmethode); null wenn nicht überdispersed. */
export function estimateR(games: PlayedGame[]): number | null {
  const goals: number[] = [];
  for (const g of games) goals.push(g.hg, g.ag);
  if (goals.length < 6) return null;
  const m = goals.reduce((s, x) => s + x, 0) / goals.length;
  const v = goals.reduce((s, x) => s + (x - m) ** 2, 0) / goals.length;
  if (m <= 0 || v <= m) return null;
  return (m * m) / (v - m);
}

export interface Outcome1x2 {
  lh: number;
  la: number;
  pH: number;
  pD: number;
  pA: number;
}

export function predictDist(
  cm: ModelConfig,
  R: Ratings,
  home: TeamKey,
  away: TeamKey,
  pmf: (k: number, lam: number) => number,
): Outcome1x2 {
  const L = R.mu;
  const lh = Math.max(0.12, L * (R.att.get(home) ?? 1) * (R.def.get(away) ?? 1) * R.H);
  const la = Math.max(0.12, (L * (R.att.get(away) ?? 1) * (R.def.get(home) ?? 1)) / R.H);
  const M = cm.maxGoals;
  let pH = 0;
  let pD = 0;
  let pA = 0;
  for (let i = 0; i <= M; i++) {
    const pi = pmf(i, lh);
    for (let j = 0; j <= M; j++) {
      const p = pi * pmf(j, la);
      if (i > j) pH += p;
      else if (i === j) pD += p;
      else pA += p;
    }
  }
  const s = pH + pD + pA;
  return { lh, la, pH: pH / s, pD: pD / s, pA: pA / s };
}

export const predict = (cm: ModelConfig, R: Ratings, home: TeamKey, away: TeamKey): Outcome1x2 =>
  predictDist(cm, R, home, away, poisPmf);

// -------------------------------------------------- Metriken ---------------------
export const outcome = (hg: number, ag: number): 0 | 1 | 2 => (hg > ag ? 0 : hg === ag ? 1 : 2);

export function rps(p: [number, number, number], y: number): number {
  const c1p = p[0];
  const c2p = p[0] + p[1];
  const c1y = y === 0 ? 1 : 0;
  const c2y = y === 0 || y === 1 ? 1 : 0;
  return 0.5 * ((c1p - c1y) ** 2 + (c2p - c2y) ** 2);
}
export const brier = (p: [number, number, number], y: number): number =>
  p.reduce((s, pi, i) => s + (pi - (i === y ? 1 : 0)) ** 2, 0);
export const logloss = (p: [number, number, number], y: number): number =>
  -Math.log(Math.max(1e-12, p[y] ?? 1e-12));

// stdlib hat kein lgamma -> Lanczos-Approximation
function lgamma(x: number): number {
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  x -= 1;
  let a = c[0]!;
  const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i]! / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
