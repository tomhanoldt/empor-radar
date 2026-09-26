import { test, expect, describe } from "bun:test";
import { resolveTeamKey, cleanVenueName, joinAddress, toRawGame } from "./fupa.ts";

describe("resolveTeamKey", () => {
  test("our club slug maps to emporKey", () => {
    expect(resolveTeamKey("sv-empor-berlin", "sv-empor-berlin", "empor")).toBe("empor");
  });
  test("other clubs keep their slug", () => {
    expect(resolveTeamKey("pfeffersport", "sv-empor-berlin", "empor")).toBe("pfeffersport");
  });
  test("undefined slug -> empty key", () => {
    expect(resolveTeamKey(undefined, "sv-empor-berlin", "empor")).toBe("");
  });
});

describe("cleanVenueName", () => {
  test("strips surrounding quotes and collapses whitespace", () => {
    expect(cleanVenueName('  "Sportplatz   Kleine   Hamburger Straße"  ')).toBe(
      "Sportplatz Kleine Hamburger Straße",
    );
  });
  test("falls back to 'Sportplatz' when empty", () => {
    expect(cleanVenueName("")).toBe("Sportplatz");
    expect(cleanVenueName(undefined)).toBe("Sportplatz");
    expect(cleanVenueName('  ""  ')).toBe("Sportplatz");
  });
  test("leaves a clean name untouched", () => {
    expect(cleanVenueName("Stadion Rehberge")).toBe("Stadion Rehberge");
  });
});

describe("joinAddress", () => {
  test("joins street, postcode and city", () => {
    expect(joinAddress({ street: "Cantianstraße 24", postcode: "10437", city: "Berlin" })).toBe(
      "Cantianstraße 24 10437 Berlin",
    );
  });
  test("skips missing parts", () => {
    expect(joinAddress({ street: "Musterweg 1", city: "Berlin" })).toBe("Musterweg 1 Berlin");
    expect(joinAddress({})).toBe("");
  });
});

describe("toRawGame", () => {
  test("POST with both goals -> played, dated", () => {
    expect(toRawGame("a", "b", "POST", 3, 1, "2026-09-12T11:30:00")).toEqual({
      date: "2026-09-12",
      time: "11:30",
      home: "a",
      away: "b",
      homeGoals: 3,
      awayGoals: 1,
      played: true,
    });
  });
  test("PRE -> not played, goals null", () => {
    const g = toRawGame("a", "b", "PRE", null, null, "2026-10-01T10:00:00");
    expect(g?.played).toBe(false);
    expect(g?.homeGoals).toBeNull();
    expect(g?.awayGoals).toBeNull();
  });
  test("POST but a goal missing -> not played", () => {
    expect(toRawGame("a", "b", "POST", 2, null, "2026-09-12T11:30:00")?.played).toBe(false);
  });
  test("null when a team key is empty", () => {
    expect(toRawGame("", "b", "POST", 1, 0, "2026-09-12T11:30:00")).toBeNull();
    expect(toRawGame("a", "", "POST", 1, 0, "2026-09-12T11:30:00")).toBeNull();
  });
  test("empty kickoff -> empty date/time", () => {
    const g = toRawGame("a", "b", "PRE", null, null, undefined);
    expect(g?.date).toBe("");
    expect(g?.time).toBe("");
  });
});
