import { test, expect, describe } from "bun:test";
import { deriveLabels, matchKeyByName } from "./generate.ts";
import type { TeamKey } from "./types.ts";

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
