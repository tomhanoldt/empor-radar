// Cross-check tests (pipeline/validate.ts): each fixture trips exactly one integrity guard, plus a
// happy-path fixture that passes everything. `logoExists` is stubbed from FIXTURE_LOGOS (no fs).
import { test, expect, describe } from "bun:test";
import { crossCheckDataFile } from "./validate.ts";
import { validDataFile, FIXTURE_LOGOS } from "./data-fixtures.ts";

const logoExists = (f: string): boolean => FIXTURE_LOGOS.has(f);

describe("crossCheckDataFile", () => {
  test("happy path: a valid DataFile has no errors", () => {
    expect(crossCheckDataFile(validDataFile(), logoExists)).toEqual([]);
  });

  test("unknown team key in matches", () => {
    const d = validDataFile();
    d.leagues[0]!.matches[0]!.away = "ghost";
    const errs = crossCheckDataFile(d, logoExists);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toContain('unknown team "ghost"');
  });

  test("unknown team key in results", () => {
    const d = validDataFile();
    d.leagues[0]!.results![0]!.home = "ghost";
    expect(crossCheckDataFile(d, logoExists).some((e) => e.includes('results.home') && e.includes("ghost"))).toBe(true);
  });

  test("unknown team key in fixtures", () => {
    const d = validDataFile();
    d.leagues[0]!.fixtures![0]!.away = "ghost";
    expect(crossCheckDataFile(d, logoExists).some((e) => e.includes("fixtures.away") && e.includes("ghost"))).toBe(true);
  });

  test("match.venue points at a missing venue", () => {
    const d = validDataFile();
    d.leagues[0]!.matches[0]!.venue = "nowhere";
    const errs = crossCheckDataFile(d, logoExists);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toContain('unknown venue "nowhere"');
  });

  test("teamVenues value points at a missing venue", () => {
    const d = validDataFile();
    d.leagues[0]!.teamVenues!.empor = "gone";
    expect(crossCheckDataFile(d, logoExists).some((e) => e.includes("teamVenues") && e.includes("gone"))).toBe(true);
  });

  test("teamVenues key references an unknown team", () => {
    const d = validDataFile();
    d.leagues[0]!.teamVenues!.ghost = "v1";
    expect(crossCheckDataFile(d, logoExists).some((e) => e.includes("teamVenues key") && e.includes("ghost"))).toBe(true);
  });

  test("Team.logo filename with no file in the store", () => {
    const d = validDataFile();
    d.leagues[0]!.teams.rival!.logo = "does-not-exist.png";
    const errs = crossCheckDataFile(d, logoExists);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toContain("does-not-exist.png");
  });

  test("duplicate leagues[].key", () => {
    const d = validDataFile();
    d.leagues.push(structuredClone(d.leagues[0]!));
    expect(crossCheckDataFile(d, logoExists).some((e) => e.includes("duplicate league key"))).toBe(true);
  });

  test("all leagues have empty teams", () => {
    const d = validDataFile();
    d.leagues[0]!.teams = {};
    d.leagues[0]!.matches = [];
    d.leagues[0]!.results = [];
    d.leagues[0]!.fixtures = [];
    d.leagues[0]!.teamVenues = {};
    expect(crossCheckDataFile(d, logoExists).some((e) => e.includes("non-empty teams"))).toBe(true);
  });
});
