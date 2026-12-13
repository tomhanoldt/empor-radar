import { test, expect, describe } from "bun:test";
import { buildTable, leagueAvg, flatRatings, computeRatings, decayWeights } from "./ratings.ts";
import type { PlayedGame } from "./types.ts";
import type { ModelConfig } from "../types.ts";

const games: PlayedGame[] = [
  { home: "a", away: "b", hg: 3, ag: 0 }, // a beats b
  { home: "b", away: "c", hg: 1, ag: 1 }, // b draws c
  { home: "c", away: "a", hg: 0, ag: 2 }, // a beats c away
];
const keys = ["a", "b", "c"];
const cm: ModelConfig = { pseudoGames: 4, iters: 40, homeAdvFallback: 1.15, maxGoals: 8 };

describe("buildTable", () => {
  const t = buildTable(games, keys);
  test("one row per team", () => expect(t.length).toBe(3));
  test("team a: 2 wins, 5:0 goals", () => {
    const a = t.find((r) => r.team === "a")!;
    expect(a.sp).toBe(2);
    expect(a.g).toBe(2);
    expect(a.gf).toBe(5);
    expect(a.ga).toBe(0);
  });
  test("draws counted for b and c", () => {
    expect(t.find((r) => r.team === "b")!.u).toBe(1);
    expect(t.find((r) => r.team === "c")!.u).toBe(1);
  });
  test("leader is team a", () => expect(t[0]!.team).toBe("a"));
  test("tie broken by goal difference (c above b)", () => {
    const order = t.map((r) => r.team);
    expect(order.indexOf("c")).toBeLessThan(order.indexOf("b"));
  });
  test("ignores games with unknown teams", () => {
    const t2 = buildTable([{ home: "a", away: "zzz", hg: 1, ag: 0 }], keys);
    expect(t2.find((r) => r.team === "a")!.sp).toBe(1);
    expect(t2.some((r) => r.team === "zzz")).toBe(false);
  });
});

describe("leagueAvg", () => {
  test("total goals-for / total games", () => {
    const m = new Map(buildTable(games, keys).map((r) => [r.team, r] as const));
    expect(leagueAvg(m)).toBeCloseTo(7 / 6, 10); // (5+1+1) / (2+2+2)
  });
});

describe("flatRatings", () => {
  test("attack/defense all 1, H=fallback, mu=leagueAvg", () => {
    const R = flatRatings(cm, keys, buildTable(games, keys));
    expect([...R.att.values()].every((v) => v === 1)).toBe(true);
    expect([...R.def.values()].every((v) => v === 1)).toBe(true);
    expect(R.H).toBe(cm.homeAdvFallback);
    expect(R.mu).toBeCloseTo(7 / 6, 10);
  });
});

describe("decayWeights", () => {
  const dated: PlayedGame[] = [
    { home: "a", away: "b", hg: 1, ag: 0, date: "2026-09-19" }, // = asOf
    { home: "a", away: "b", hg: 1, ag: 0, date: "2026-08-20" }, // 30 days earlier
  ];
  test("weight 1 at asOf, exactly 0.5 one half-life earlier", () => {
    const w = decayWeights(dated, "2026-09-19", 30);
    expect(w[0]!).toBeCloseTo(1, 10);
    expect(w[1]!).toBeCloseTo(0.5, 5);
  });
  test("older games weigh strictly less", () => {
    const w = decayWeights(dated, "2026-09-19", 30);
    expect(w[0]!).toBeGreaterThan(w[1]!);
  });
  test("weight 1 without date or with an invalid asOf", () => {
    expect(decayWeights([{ home: "a", away: "b", hg: 0, ag: 0 }], "2026-09-19", 30)[0]).toBe(1);
    expect(decayWeights(dated, "not-a-date", 30).every((w) => w === 1)).toBe(true);
  });
});

describe("computeRatings", () => {
  test("uniform weights equal the unweighted ratings", () => {
    const base = computeRatings(cm, games, keys, buildTable(games, keys));
    const wt = computeRatings(cm, games, keys, buildTable(games, keys), [1, 1, 1]);
    for (const k of keys) expect(wt.att.get(k)!).toBeCloseTo(base.att.get(k)!, 12);
  });
  test("dominant team has higher attack than weak team", () => {
    const R = computeRatings(cm, games, keys, buildTable(games, keys));
    expect(R.att.get("a")!).toBeGreaterThan(R.att.get("b")!);
  });
  test("home advantage stays within [1.0, 1.5]", () => {
    const R = computeRatings(cm, games, keys, buildTable(games, keys));
    expect(R.H).toBeGreaterThanOrEqual(1.0);
    expect(R.H).toBeLessThanOrEqual(1.5);
  });
  test("ratings finite for every team", () => {
    const R = computeRatings(cm, games, keys, buildTable(games, keys));
    for (const k of keys) {
      expect(Number.isFinite(R.att.get(k)!)).toBe(true);
      expect(Number.isFinite(R.def.get(k)!)).toBe(true);
    }
  });
});
