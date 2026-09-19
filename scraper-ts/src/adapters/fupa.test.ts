import { test, expect, describe } from "bun:test";
import { resolveTeamKey, cleanVenueName, joinAddress } from "./fupa.ts";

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
