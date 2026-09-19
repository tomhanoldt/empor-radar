import { test, expect, describe } from "bun:test";
import { MODELS, modelByKey, SHIPPED_MODEL_KEY, adjPoisson, homeAlways } from "./adapters.ts";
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
  test("four models, two baselines", () => {
    expect(MODELS.length).toBe(4);
    expect(MODELS.filter((m) => m.baseline).length).toBe(2);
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
});
