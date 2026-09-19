import { test, expect, describe } from "bun:test";
import { MODELS, modelByKey, SHIPPED_MODEL_KEY, adjPoisson, adjPoissonTW, homeAlways } from "./adapters.ts";
import { buildTable } from "./ratings.ts";
import type { FitContext, PlayedGame } from "./types.ts";
import type { ModelConfig } from "../types.ts";

const games: PlayedGame[] = [
  { home: "a", away: "b", hg: 3, ag: 0 },
  { home: "b", away: "c", hg: 1, ag: 1 },
  { home: "c", away: "a", hg: 0, ag: 2 },
];
const keys = ["a", "b", "c"];
const cm: ModelConfig = { pseudoGames: 4, iters: 40, homeAdvFallback: 1.15, maxGoals: 8 };
const ctx: FitContext = { cm, games, teamKeys: keys, table: buildTable(games, keys) };

describe("registry", () => {
  test("keys are unique", () => {
    const ks = MODELS.map((m) => m.key);
    expect(new Set(ks).size).toBe(ks.length);
  });
  test("shipped model is registered", () => {
    expect(modelByKey.has(SHIPPED_MODEL_KEY)).toBe(true);
  });
  test("modelByKey is consistent with MODELS", () => {
    for (const m of MODELS) expect(modelByKey.get(m.key)).toBe(m);
  });
  test("real models plus two baselines", () => {
    expect(MODELS.filter((m) => m.baseline).length).toBe(2);
    expect(MODELS.filter((m) => !m.baseline).length).toBeGreaterThanOrEqual(4);
    expect(modelByKey.has("adj-poisson-dc")).toBe(true);
    expect(modelByKey.has("adj-poisson-tw")).toBe(true);
  });
});

describe("predictions", () => {
  test("every model yields normalized, in-range 1X2 probabilities", () => {
    for (const m of MODELS) {
      const o = m.fit(ctx).predict("a", "b");
      for (const p of [o.pH, o.pD, o.pA]) {
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThanOrEqual(1);
      }
      expect(o.pH + o.pD + o.pA).toBeCloseTo(1, 9);
    }
  });
  test("adjPoisson favours the stronger side at home", () => {
    const o = adjPoisson.fit(ctx).predict("a", "b");
    expect(o.pH).toBeGreaterThan(o.pA);
  });
  test("home-always baseline always predicts a home win", () => {
    const o = homeAlways.fit(ctx).predict("x", "y");
    expect(o.pH).toBe(1);
    expect(o.pD).toBe(0);
    expect(o.pA).toBe(0);
  });
  test("time-weighting with all games dated at asOf equals unweighted", () => {
    const dated = games.map((g) => ({ ...g, date: "2026-09-19" }));
    const ctxT = { cm, games: dated, teamKeys: keys, table: buildTable(dated, keys), asOf: "2026-09-19" };
    const tw = adjPoissonTW.fit(ctxT).predict("a", "b");
    const base = adjPoisson.fit(ctxT).predict("a", "b");
    expect(tw.pH).toBeCloseTo(base.pH, 10);
    expect(tw.pA).toBeCloseTo(base.pA, 10);
  });
});
