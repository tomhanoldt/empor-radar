import { test, expect, describe } from "bun:test";
import { validateConfig } from "./config.ts";
import type { ScraperConfig } from "./types.ts";

const valid = (): ScraperConfig => ({
  apiBase: "https://api.example",
  matchesPath: "/c/{slug}/matches",
  fussballMatchplan: "https://fb/{id}/{von}/{bis}",
  fussballClubMatchplan: "https://fb/club/{id}/{von}/{bis}",
  fussballClubId: "club1",
  homeGround: { name: "Stadion", address: "Weg 1, 10437 Berlin" },
  logoSize: "3",
  logoDir: "public/logos",
  browserUserAgent: "ua",
  requestDelaySeconds: 1,
  emporKey: "empor",
  emporClubSlug: "sv-empor-berlin",
  season: "2026/27",
  seasonVon: "01.08.2026",
  seasonBis: "31.12.2026",
  modelConfig: { pseudoGames: 4, iters: 40, homeAdvFallback: 1.15, maxGoals: 8 },
  palette: ["#111"],
  venueNames: {},
  leagues: [{ key: "d1", switchLabel: "D I", competitionSlug: "slug-1", fussballTeamId: "id1" }],
});

describe("validateConfig", () => {
  test("accepts a valid config and returns it", () => {
    const c = valid();
    expect(validateConfig(c)).toBe(c);
  });
  test("rejects a non-object", () => {
    expect(() => validateConfig(null)).toThrow(/config\.json/);
    expect(() => validateConfig(42)).toThrow(/config\.json/);
  });
  test("reports a missing required string", () => {
    const c = valid() as unknown as Record<string, unknown>;
    c.apiBase = undefined;
    expect(() => validateConfig(c)).toThrow(/apiBase/);
  });
  test("reports an incomplete home ground", () => {
    const c = { ...valid(), homeGround: { name: "Stadion" } };
    expect(() => validateConfig(c)).toThrow(/homeGround\.address missing/);
  });
  test("reports an empty leagues array", () => {
    const c = { ...valid(), leagues: [] };
    expect(() => validateConfig(c)).toThrow(/leagues\[\] missing or empty/);
  });
  test("reports a league missing a required field", () => {
    const c = valid();
    // @ts-expect-error - intentionally incomplete
    c.leagues = [{ key: "d1", switchLabel: "D I" }];
    expect(() => validateConfig(c)).toThrow(/leagues\[0\]\.competitionSlug/);
  });
  test("reports duplicate league keys", () => {
    const c = valid();
    c.leagues = [c.leagues[0]!, { ...c.leagues[0]! }];
    expect(() => validateConfig(c)).toThrow(/duplicate league key "d1"/);
  });
  test("reports a non-numeric modelConfig field", () => {
    const c = valid();
    // @ts-expect-error - intentionally wrong type
    c.modelConfig.iters = "40";
    expect(() => validateConfig(c)).toThrow(/modelConfig\.iters/);
  });
  test("collects several errors at once", () => {
    const c = { leagues: [] };
    let msg = "";
    try {
      validateConfig(c);
    } catch (e) {
      msg = (e as Error).message;
    }
    expect(msg.split("\n").length).toBeGreaterThan(3);
  });
});
