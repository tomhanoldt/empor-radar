// Scoring metrics for 1X2 predictions (model-independent). y: 0=home, 1=draw, 2=away.

export const outcome = (hg: number, ag: number): 0 | 1 | 2 => (hg > ag ? 0 : hg === ag ? 1 : 2);

/** Ranked Probability Score (ordinal metric - penalizes "far off" more strongly). */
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
