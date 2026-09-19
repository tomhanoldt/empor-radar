import { test, expect, describe } from "bun:test";
import { injectLeagues, assertInjectedValid } from "./inject.ts";
import type { LeagueData } from "./types.ts";

const lg = (key: string): LeagueData => ({
  ready: true,
  key,
  switchLabel: key.toUpperCase(),
  title: "T",
  kicker: "K",
  meta: { updated: "2026-09-19", season: "2026/27", fupa: "x" },
  config: { pseudoGames: 4, iters: 40, homeAdvFallback: 1.15, maxGoals: 8 },
  teams: {},
  venues: {},
  teamVenues: {},
  table: [],
  matches: [],
  results: [],
  fixtures: [],
  logos: {},
  links: {},
});

const tpl = `head\n// >>> AUTO:leagues\nOLD CONTENT\n    // <<< AUTO:leagues\ntail`;

describe("injectLeagues", () => {
  test("replaces the marker block and drops old content", () => {
    const out = injectLeagues(tpl, [lg("d1")]);
    expect(out).toContain("// >>> AUTO:leagues");
    expect(out).toContain("// <<< AUTO:leagues");
    expect(out).not.toContain("OLD CONTENT");
    expect(out).toContain('"key": "d1"');
  });
  test("preserves surrounding template text", () => {
    const out = injectLeagues(tpl, [lg("d1")]);
    expect(out.startsWith("head\n")).toBe(true);
    expect(out.endsWith("\ntail")).toBe(true);
  });
  test("throws when the marker is missing", () => {
    expect(() => injectLeagues("no marker here", [lg("d1")])).toThrow(/AUTO:leagues/);
  });
  test("injected block parses back as a JSON array", () => {
    const out = injectLeagues(tpl, [lg("d1"), lg("d2")]);
    const m = out.match(/\/\/ >>> AUTO:leagues\n([\s\S]*?)\n\s*\/\/ <<< AUTO:leagues/);
    expect(m).not.toBeNull();
    const arr = JSON.parse("[" + m![1]!.trim().replace(/,\s*$/, "") + "]") as LeagueData[];
    expect(arr.length).toBe(2);
    expect(arr[0]!.key).toBe("d1");
    expect(arr[1]!.key).toBe("d2");
  });
});

describe("assertInjectedValid", () => {
  test("passes for a freshly injected template", () => {
    const out = injectLeagues(tpl, [lg("d1")]);
    expect(() => assertInjectedValid(out)).not.toThrow();
  });
  test("throws when the block is missing", () => {
    expect(() => assertInjectedValid("no markers, no leagues")).toThrow(/fehlt oder ist leer/);
  });
  test("throws when the block is not valid JSON", () => {
    const broken = `x\n// >>> AUTO:leagues\n {"ready":true, oops }\n    // <<< AUTO:leagues\ny`;
    expect(() => assertInjectedValid(broken)).toThrow(/kein valides JSON/);
  });
});
