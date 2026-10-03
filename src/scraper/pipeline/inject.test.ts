import { test, expect, describe } from "bun:test";
import { injectLeagues, injectLogos, assertInjectedValid } from "./inject.ts";
import type { LeagueData } from "../types.ts";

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
  matches: [],
  extra: [],
  results: [],
  fixtures: [],
  links: {},
  fussball: {},
});

const tpl = "head\n// >>> AUTO:leagues\nOLD CONTENT\n    // <<< AUTO:leagues\ntail";
const logoTpl = "a\n// >>> AUTO:logos\nOLD\n  // <<< AUTO:logos\nb";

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
    const arr = JSON.parse(`[${m![1]!.trim().replace(/,\s*$/, "")}]`) as LeagueData[];
    expect(arr.length).toBe(2);
    expect(arr[0]!.key).toBe("d1");
    expect(arr[1]!.key).toBe("d2");
  });
});

describe("injectLogos", () => {
  test("replaces the marker block and drops old content", () => {
    const out = injectLogos(logoTpl, { empor: "data:image/png;base64,AAA" });
    expect(out).toContain("// >>> AUTO:logos");
    expect(out).toContain("// <<< AUTO:logos");
    expect(out).not.toContain("OLD");
    expect(out).toContain('"empor": "data:image/png;base64,AAA"');
  });
  test("sorts keys for stable diffs", () => {
    const out = injectLogos(logoTpl, { zeta: "z", alpha: "a" });
    expect(out.indexOf('"alpha"')).toBeLessThan(out.indexOf('"zeta"'));
  });
  test("handles an empty pool without leaving stray braces", () => {
    const out = injectLogos(logoTpl, {});
    expect(out).toContain("// >>> AUTO:logos\n  // <<< AUTO:logos");
    expect(out).not.toContain("OLD");
  });
  test("preserves surrounding template text", () => {
    const out = injectLogos(logoTpl, { x: "y" });
    expect(out.startsWith("a\n")).toBe(true);
    expect(out.endsWith("\nb")).toBe(true);
  });
  test("throws when the marker is missing", () => {
    expect(() => injectLogos("no marker", { x: "y" })).toThrow(/AUTO:logos/);
  });
  test("the injected block parses inside a JS object literal", () => {
    const out = injectLogos(logoTpl, { empor: "d1", "borussia-pankow-1960": "d2" });
    const m = out.match(/\/\/ >>> AUTO:logos\n([\s\S]*?)\n\s*\/\/ <<< AUTO:logos/);
    expect(m).not.toBeNull();
    const obj = JSON.parse(`{${m![1]!.trim().replace(/,\s*$/, "")}}`) as Record<string, string>;
    expect(obj.empor).toBe("d1");
    expect(obj["borussia-pankow-1960"]).toBe("d2");
  });
});

describe("assertInjectedValid", () => {
  test("passes for a freshly injected template", () => {
    const out = injectLeagues(tpl, [lg("d1")]);
    expect(() => assertInjectedValid(out)).not.toThrow();
  });
  test("throws when the block is missing", () => {
    expect(() => assertInjectedValid("no markers, no leagues")).toThrow(/missing or empty/);
  });
  test("throws when the block is not valid JSON", () => {
    const broken = `x\n// >>> AUTO:leagues\n {"ready":true, oops }\n    // <<< AUTO:leagues\ny`;
    expect(() => assertInjectedValid(broken)).toThrow(/not valid JSON/);
  });
});
