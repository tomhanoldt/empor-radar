// Count distributions (ScoreDist) + the shared score-matrix method that turns ratings + a
// distribution into a 1X2 prediction. Switching Poisson <-> NegBinom is just a swap of the PMF.

import type { ModelConfig, TeamKey } from "../types.ts";
import type { Outcome1x2, PlayedGame, Ratings, ScoreDist } from "./types.ts";

function factorial(n: number): number {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

export const poisPmf: ScoreDist = (k, lam) => (Math.exp(-lam) * lam ** k) / factorial(k);

/** Negative-Binomial PMF (mean lam, dispersion r; r->inf ~ Poisson). */
export function nbPmf(k: number, lam: number, r: number): number {
  const p = r / (r + lam);
  const lg = lgamma(k + r) - lgamma(r) - lgamma(k + 1);
  return Math.exp(lg + r * Math.log(p) + k * Math.log(1 - p));
}

/** Dispersion r from goals per team/game (method of moments); null if not overdispersed. */
export function estimateR(games: PlayedGame[]): number | null {
  const goals: number[] = [];
  for (const g of games) goals.push(g.hg, g.ag);
  if (goals.length < 6) return null;
  const m = goals.reduce((s, x) => s + x, 0) / goals.length;
  const v = goals.reduce((s, x) => s + (x - m) ** 2, 0) / goals.length;
  if (m <= 0 || v <= m) return null;
  return (m * m) / (v - m);
}

/** Expected goals (home:away) from ratings. */
export function lambdas(R: Ratings, home: TeamKey, away: TeamKey): [number, number] {
  const L = R.mu;
  const lh = Math.max(0.12, L * (R.att.get(home) ?? 1) * (R.def.get(away) ?? 1) * R.H);
  const la = Math.max(0.12, (L * (R.att.get(away) ?? 1) * (R.def.get(home) ?? 1)) / R.H);
  return [lh, la];
}

/** Independent score matrix over a ScoreDist -> P(home/draw/away). */
export function scoreMatrix(
  cm: ModelConfig,
  R: Ratings,
  home: TeamKey,
  away: TeamKey,
  pmf: ScoreDist,
): Outcome1x2 {
  const [lh, la] = lambdas(R, home, away);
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

/**
 * Score matrix with the Dixon-Coles low-score correction: the tau factor couples the four 0/1-goal
 * cells (damps/boosts 0:0, 1:0, 0:1, 1:1 depending on rho). rho<0 ~ more close results. Cells are
 * clamped at >=0 and renormalized at the end. rho=0 is identical to scoreMatrix.
 */
export function scoreMatrixDC(
  cm: ModelConfig,
  R: Ratings,
  home: TeamKey,
  away: TeamKey,
  pmf: ScoreDist,
  rho: number,
): Outcome1x2 {
  const [lh, la] = lambdas(R, home, away);
  const tau = (i: number, j: number): number =>
    i === 0 && j === 0
      ? 1 - lh * la * rho
      : i === 0 && j === 1
        ? 1 + lh * rho
        : i === 1 && j === 0
          ? 1 + la * rho
          : i === 1 && j === 1
            ? 1 - rho
            : 1;
  const M = cm.maxGoals;
  let pH = 0;
  let pD = 0;
  let pA = 0;
  for (let i = 0; i <= M; i++) {
    const pi = pmf(i, lh);
    for (let j = 0; j <= M; j++) {
      const p = Math.max(0, pi * pmf(j, la) * tau(i, j));
      if (i > j) pH += p;
      else if (i === j) pD += p;
      else pA += p;
    }
  }
  const s = pH + pD + pA;
  return { lh, la, pH: pH / s, pD: pD / s, pA: pA / s };
}

// the stdlib has no lgamma -> Lanczos approximation (for the NegBinom PMF)
export function lgamma(x: number): number {
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  const z = x - 1;
  let a = c[0]!;
  const t = z + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i]! / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}
