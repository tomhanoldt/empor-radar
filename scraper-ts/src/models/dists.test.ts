import { test, expect, describe } from "bun:test";
import { poisPmf, nbPmf, estimateR, lambdas, scoreMatrix, scoreMatrixDC, lgamma } from "./dists.ts";
import type { PlayedGame, Ratings } from "./types.ts";
import type { ModelConfig } from "../types.ts";

describe("poisPmf", () => {
  test("k=0 equals e^-lam", () => {
    expect(poisPmf(0, 2)).toBeCloseTo(Math.exp(-2), 12);
  });
  test("sums to ~1 over 0..30", () => {
    let s = 0;
    for (let k = 0; k <= 30; k++) s += poisPmf(k, 3);
    expect(s).toBeCloseTo(1, 8);
  });
  test("mean equals lambda", () => {
    let m = 0;
    for (let k = 0; k <= 50; k++) m += k * poisPmf(k, 3.5);
    expect(m).toBeCloseTo(3.5, 6);
  });
});

describe("lgamma", () => {
  test("lgamma(n+1) = ln(n!)", () => {
    expect(lgamma(1)).toBeCloseTo(0, 10); // ln(0!)
    expect(lgamma(5)).toBeCloseTo(Math.log(24), 8); // ln(4!)
    expect(lgamma(6)).toBeCloseTo(Math.log(120), 8); // ln(5!)
  });
});

describe("nbPmf", () => {
  test("sums to ~1", () => {
    let s = 0;
    for (let k = 0; k <= 80; k++) s += nbPmf(k, 3, 4);
    expect(s).toBeCloseTo(1, 6);
  });
  test("mean equals lambda", () => {
    let m = 0;
    for (let k = 0; k <= 300; k++) m += k * nbPmf(k, 3, 4);
    expect(m).toBeCloseTo(3, 4);
  });
  test("approaches Poisson as r grows large", () => {
    expect(nbPmf(2, 3, 1e6)).toBeCloseTo(poisPmf(2, 3), 4);
  });
});

describe("estimateR", () => {
  test("null when too few goals", () => {
    expect(estimateR([{ home: "a", away: "b", hg: 1, ag: 1 }])).toBeNull();
  });
  test("null when not overdispersed (var <= mean)", () => {
    const flat: PlayedGame[] = Array.from({ length: 6 }, () => ({ home: "a", away: "b", hg: 1, ag: 1 }));
    expect(estimateR(flat)).toBeNull();
  });
  test("positive r for overdispersed goals", () => {
    const games: PlayedGame[] = [
      { home: "a", away: "b", hg: 0, ag: 0 },
      { home: "a", away: "b", hg: 10, ag: 0 },
      { home: "a", away: "b", hg: 0, ag: 9 },
      { home: "a", away: "b", hg: 8, ag: 1 },
    ];
    const r = estimateR(games);
    expect(r).not.toBeNull();
    expect(r as number).toBeGreaterThan(0);
  });
});

describe("lambdas", () => {
  const R: Ratings = {
    att: new Map([["h", 1.5], ["a", 0.8]]),
    def: new Map([["h", 0.9], ["a", 1.2]]),
    H: 1.2,
    mu: 3,
  };
  test("applies home advantage in home:away order", () => {
    const [lh, la] = lambdas(R, "h", "a");
    expect(lh).toBeCloseTo(3 * 1.5 * 1.2 * 1.2, 10); // mu*att_h*def_a*H
    expect(la).toBeCloseTo((3 * 0.8 * 0.9) / 1.2, 10); // mu*att_a*def_h/H
  });
  test("floors at 0.12", () => {
    const R0: Ratings = {
      att: new Map([["h", 0], ["a", 0]]),
      def: new Map([["h", 0], ["a", 0]]),
      H: 1,
      mu: 3,
    };
    const [lh, la] = lambdas(R0, "h", "a");
    expect(lh).toBe(0.12);
    expect(la).toBe(0.12);
  });
});

describe("scoreMatrix", () => {
  const cm: ModelConfig = { pseudoGames: 4, iters: 40, homeAdvFallback: 1.15, maxGoals: 8 };
  const R: Ratings = {
    att: new Map([["h", 1.5], ["a", 0.8]]),
    def: new Map([["h", 0.9], ["a", 1.2]]),
    H: 1.2,
    mu: 3,
  };
  test("1X2 probabilities sum to 1", () => {
    const o = scoreMatrix(cm, R, "h", "a", poisPmf);
    expect(o.pH + o.pD + o.pA).toBeCloseTo(1, 10);
  });
  test("stronger home team favoured", () => {
    const o = scoreMatrix(cm, R, "h", "a", poisPmf);
    expect(o.pH).toBeGreaterThan(o.pA);
  });
});

describe("scoreMatrixDC (Dixon-Coles)", () => {
  const cm: ModelConfig = { pseudoGames: 4, iters: 40, homeAdvFallback: 1.15, maxGoals: 8 };
  const R: Ratings = {
    att: new Map([["h", 1.2], ["a", 0.9]]),
    def: new Map([["h", 1.0], ["a", 1.1]]),
    H: 1.15,
    mu: 3,
  };
  test("rho = 0 is identical to plain scoreMatrix", () => {
    const dc = scoreMatrixDC(cm, R, "h", "a", poisPmf, 0);
    const base = scoreMatrix(cm, R, "h", "a", poisPmf);
    expect(dc.pH).toBeCloseTo(base.pH, 10);
    expect(dc.pD).toBeCloseTo(base.pD, 10);
    expect(dc.pA).toBeCloseTo(base.pA, 10);
  });
  test("probabilities stay normalized for negative rho", () => {
    const dc = scoreMatrixDC(cm, R, "h", "a", poisPmf, -0.1);
    expect(dc.pH + dc.pD + dc.pA).toBeCloseTo(1, 10);
    for (const p of [dc.pH, dc.pD, dc.pA]) expect(p).toBeGreaterThanOrEqual(0);
  });
});
