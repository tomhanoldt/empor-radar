// Parity guard: the prediction model SHIPPED in the artifact (template.html, vanilla JS) must match
// the TS adapter (evaluated in the backtest). Otherwise "analysed" and "shipped" drift apart
// (relevant when a winner is ported into template.html). We extract the shipped functions
// (frontend-extract.ts), feed both sides identical data and compare 1X2.
//
// If this test fails after the shipped model was changed on purpose (e.g. NegBinom ported), switch
// the comparison here to the new model - don't throw it away.

import { test, expect, describe } from "bun:test";
import { modelByKey, SHIPPED_MODEL_KEY } from "./models/adapters.ts";
import { buildTable } from "./models/ratings.ts";
import { buildFrontendModel, loadClientJs } from "./frontend-extract.ts";
import type { FitContext, PlayedGame } from "./models/types.ts";
import type { ModelConfig } from "./types.ts";

const html = await loadClientJs();
// Always compare against the CURRENTLY shipped model (SHIPPED_MODEL_KEY).
const shipped = modelByKey.get(SHIPPED_MODEL_KEY)!;

// Deliberately OVERDISPERSED (blowouts + many 0:0), so the NegBinom path (dispersion r valid) is
// actually tested - not the Poisson fallback.
const games: PlayedGame[] = [
  { home: "a", away: "b", hg: 6, ag: 0 },
  { home: "b", away: "c", hg: 0, ag: 0 },
  { home: "c", away: "a", hg: 1, ag: 5 },
  { home: "a", away: "d", hg: 0, ag: 0 },
  { home: "d", away: "b", hg: 7, ag: 1 },
  { home: "c", away: "d", hg: 0, ag: 2 },
];
const keys = ["a", "b", "c", "d"];
const cm: ModelConfig = { pseudoGames: 4, iters: 40, homeAdvFallback: 1.15, maxGoals: 8 };

describe(`frontend ⇄ TS model parity (${SHIPPED_MODEL_KEY})`, () => {
  const ctx: FitContext = { cm, games, teamKeys: keys, table: buildTable(games, keys) };
  const fe = buildFrontendModel(html, games, keys, cm);

  test(`1X2 matches the TS ${SHIPPED_MODEL_KEY} adapter for several pairings`, () => {
    for (const [h, a] of [["a", "b"], ["c", "d"], ["b", "a"], ["d", "c"]] as const) {
      const ts = shipped.fit(ctx).predict(h, a);
      const p = fe.predict(h, a);
      expect(p.pH).toBeCloseTo(ts.pH, 8);
      expect(p.pD).toBeCloseTo(ts.pD, 8);
      expect(p.pA).toBeCloseTo(ts.pA, 8);
    }
  });
});

describe("computeStandings (shipped) == TS buildTable", () => {
  const fe = buildFrontendModel(html, games, keys, cm);
  test("identical rows in identical order", () => {
    const ts = buildTable(games, keys);
    const client = fe.computeStandings();
    expect(client.length).toBe(ts.length);
    for (let i = 0; i < ts.length; i++) {
      const c = client[i]!;
      const t = ts[i]!;
      expect(c.team).toBe(t.team);
      expect([c.sp, c.g, c.u, c.v, c.gf, c.ga]).toEqual([t.sp, t.g, t.u, t.v, t.gf, t.ga]);
    }
  });
});

describe("emporView (shipped) keeps home:away order", () => {
  // Dataset with "empor": one home and one away game.
  const eg: PlayedGame[] = [
    { home: "empor", away: "x", hg: 2, ag: 1 },
    { home: "y", away: "empor", hg: 0, ag: 3 },
    { home: "x", away: "y", hg: 1, ag: 1 },
  ];
  const ek = ["empor", "x", "y"];
  const fe = buildFrontendModel(html, eg, ek, cm);

  test("Empor at home: win = home probability, exp in home:away order", () => {
    const v = fe.emporView({ home: "empor", away: "x" });
    const p = fe.predict("empor", "x");
    expect(v.emHome).toBe(true);
    expect(v.win).toBeCloseTo(p.pH, 12);
    expect(v.loss).toBeCloseTo(p.pA, 12);
    expect(v.exp).toEqual(p.exp); // [heim, gast] – NICHT gedreht
    expect(v.opp).toBe("x");
  });

  test("Empor away: win = away probability", () => {
    const v = fe.emporView({ home: "y", away: "empor" });
    const p = fe.predict("y", "empor");
    expect(v.emHome).toBe(false);
    expect(v.win).toBeCloseTo(p.pA, 12);
    expect(v.loss).toBeCloseTo(p.pH, 12);
    expect(v.exp).toEqual(p.exp); // weiterhin [heim, gast]
    expect(v.opp).toBe("y");
  });
});
