// Shape tests for the shared zod data contract (schema/data-contract.ts): a valid DataFile parses,
// and each kind of malformed input is rejected.
import { test, expect, describe } from "bun:test";
import { DataFileSchema, TeamSchema } from "../../schema/data-contract.ts";
import { validDataFile } from "./pipeline/data-fixtures.ts";

describe("DataFileSchema", () => {
  test("parses a valid DataFile", () => {
    expect(() => DataFileSchema.parse(validDataFile())).not.toThrow();
  });

  test("rejects a missing required field (league.key)", () => {
    const d = validDataFile();
    const league = d.leagues[0]!;
    const withoutKey: Record<string, unknown> = { ...league };
    withoutKey.key = undefined; // required string absent -> rejected
    const bad = { ...d, leagues: [withoutKey] };
    expect(DataFileSchema.safeParse(bad).success).toBe(false);
  });

  test("rejects a wrong type (matches is not an array)", () => {
    const d = validDataFile() as unknown as { leagues: Array<Record<string, unknown>> };
    d.leagues[0]!.matches = "nope";
    expect(DataFileSchema.safeParse(d).success).toBe(false);
  });

  test("rejects a wrong type (score is not a 2-tuple)", () => {
    const d = validDataFile();
    // @ts-expect-error intentional bad data
    d.leagues[0]!.matches[0]!.score = [1, 2, 3];
    expect(DataFileSchema.safeParse(d).success).toBe(false);
  });

  test("rejects a bad generatedAt (not an ISO datetime)", () => {
    const d = validDataFile();
    d.generatedAt = "2026-10-10"; // date only, no time -> not an ISO datetime
    expect(DataFileSchema.safeParse(d).success).toBe(false);
  });

  test("rejects empty leagues", () => {
    const d = validDataFile();
    d.leagues = [];
    expect(DataFileSchema.safeParse(d).success).toBe(false);
  });

  test("rejects a Team.logo that is a base64 data: URI instead of a filename", () => {
    const d = validDataFile();
    d.leagues[0]!.teams.empor!.logo = "data:image/png;base64,iVBORw0KGgo=";
    expect(DataFileSchema.safeParse(d).success).toBe(false);
  });

  test("accepts a '<clubSlug>.png' Team.logo filename", () => {
    expect(TeamSchema.safeParse({ name: "X", short: "X", color: "#000", logo: "borussia-pankow-1960.png" }).success).toBe(true);
  });
});
