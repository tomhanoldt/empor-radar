import { test, expect, describe } from "bun:test";
import { deriveLabels, matchKeyByName, dedupLegs, type KeyedGame } from "./generate.ts";
import type { TeamKey } from "../types.ts";

describe("deriveLabels", () => {
  test("derives leagueLabel + kicker from a competition name", () => {
    const r = deriveLabels({ name: "D-Juniorinnen Landesliga St. 1 Hinrunde", region: "Berlin" });
    expect(r.leagueLabel).toBe("Landesliga");
    expect(r.kicker).toBe("D-Juniorinnen · Landesliga Berlin · Staffel 1");
  });
  test("handles Bezirksliga and no region", () => {
    const r = deriveLabels({ name: "D-Juniorinnen Bezirksliga St. 1", region: "" });
    expect(r.leagueLabel).toBe("Bezirksliga");
    expect(r.kicker).toBe("D-Juniorinnen · Bezirksliga · Staffel 1");
  });
  test("empty object when it cannot parse", () => {
    expect(deriveLabels({ name: "Etwas ganz anderes", region: "Berlin" })).toEqual({});
    expect(deriveLabels(null)).toEqual({});
  });
});

describe("matchKeyByName", () => {
  const nameOf = new Map<TeamKey, string>([
    ["empor", "SV Empor Berlin"],
    ["fc-concordia", "FC Concordia Wilhelmsruh 1895"],
    ["pfeffersport", "Pfeffersport"],
  ]);

  test("exact (normalized) name match", () => {
    expect(matchKeyByName("SV Empor Berlin", {}, nameOf)).toBe("empor");
  });
  test("override wins over fuzzy matching", () => {
    expect(matchKeyByName("Pfeffer", { Pfeffer: "pfeffersport" }, nameOf)).toBe("pfeffersport");
  });
  test("unique substring match", () => {
    expect(matchKeyByName("Concordia", {}, nameOf)).toBe("fc-concordia");
  });
  test("null when nothing matches", () => {
    expect(matchKeyByName("Hertha BSC", {}, nameOf)).toBeNull();
  });
  test("null on empty input", () => {
    expect(matchKeyByName("", {}, nameOf)).toBeNull();
  });
  test("null when substring is ambiguous (tie)", () => {
    const amb = new Map<TeamKey, string>([
      ["a", "Berlin A"],
      ["b", "Berlin B"],
    ]);
    expect(matchKeyByName("Berlin", {}, amb)).toBeNull();
  });
  test("ignores an override pointing at an unknown key", () => {
    expect(matchKeyByName("Empor", { Empor: "does-not-exist" }, nameOf)).toBe("empor");
  });
});

describe("dedupLegs", () => {
  const g = (oppKey: string, empHome: boolean, score: [number, number] | null, date = "d"): KeyedGame => ({
    date,
    time: "",
    oppKey,
    empHome,
    score,
    venue: null,
  });

  test("prefers the scored game over an unscored duplicate leg", () => {
    const out = dedupLegs([g("x", true, null, "d1"), g("x", true, [2, 1], "d2")]);
    expect(out.length).toBe(1);
    expect(out[0]!.score).toEqual([2, 1]);
  });
  test("keeps home and away legs of the same opponent separate", () => {
    const out = dedupLegs([g("x", true, [1, 0]), g("x", false, [0, 1])]);
    expect(out.length).toBe(2);
  });
  test("keeps the first when neither duplicate is scored", () => {
    const out = dedupLegs([g("x", true, null, "d1"), g("x", true, null, "d2")]);
    expect(out.length).toBe(1);
    expect(out[0]!.date).toBe("d1");
  });
  test("does not downgrade a scored leg to a later unscored one", () => {
    const out = dedupLegs([g("x", true, [3, 0], "d1"), g("x", true, null, "d2")]);
    expect(out[0]!.score).toEqual([3, 0]);
  });
});
