// Bewertungsmetriken für 1X2-Prognosen (modell-unabhängig). y: 0=Heim, 1=Remis, 2=Auswärts.

export const outcome = (hg: number, ag: number): 0 | 1 | 2 => (hg > ag ? 0 : hg === ag ? 1 : 2);

/** Ranked Probability Score (ordinale Metrik – bestraft „weit daneben" stärker). */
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
