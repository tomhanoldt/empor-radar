// Integration guard: the real, committed public/data.json must parse against the contract AND pass
// every cross-check (same path as `make validate-data`). Runs offline (reads local files only).
import { test, expect, describe } from "bun:test";
import { existsSync } from "node:fs";
import { DataFileSchema } from "../../schema/data-contract.ts";
import { crossCheckDataFile } from "./pipeline/validate.ts";

const DATA_PATH = "public/data.json";
const LOGO_DIR = "public/logos";

describe("public/data.json", () => {
  test("exists, parses against the schema and passes all cross-checks", async () => {
    expect(existsSync(DATA_PATH)).toBe(true);
    const raw: unknown = JSON.parse(await Bun.file(DATA_PATH).text());

    const parsed = DataFileSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const errors = crossCheckDataFile(parsed.data, (f) => existsSync(`${LOGO_DIR}/${f}`));
    expect(errors).toEqual([]);
    expect(parsed.data.leagues.length).toBeGreaterThan(0);
  });
});
