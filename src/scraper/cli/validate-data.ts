// `make validate-data`: validates public/data.json against the shared zod contract and runs the
// cross-checks beyond shape (referential integrity + crest files present). Used as the deploy gate
// so a broken data.json never goes live. Exits non-zero with a clear message on any failure.
// Run (mounted at the repo root): bun run src/scraper/cli/validate-data.ts [dataPath] [logoDir]

import { existsSync } from "node:fs";
import { DataFileSchema } from "../../../schema/data-contract.ts";
import { crossCheckDataFile } from "../pipeline/validate.ts";

const dataPath = Bun.argv[2] ?? "public/data.json";
const logoDir = (Bun.argv[3] ?? "public/logos").replace(/\/+$/, "");

const file = Bun.file(dataPath);
if (!(await file.exists())) {
  console.error(`✗ ${dataPath} not found`);
  process.exit(1);
}

let raw: unknown;
try {
  raw = JSON.parse(await file.text());
} catch (e) {
  console.error(`✗ ${dataPath} is not valid JSON: ${(e as Error).message}`);
  process.exit(1);
}

// 1. Shape: zod. A failure here aborts (the cross-checks assume a valid shape).
const parsed = DataFileSchema.safeParse(raw);
if (!parsed.success) {
  console.error(`✗ ${dataPath} does not match the data contract:`);
  for (const issue of parsed.error.issues) {
    console.error(`   • ${issue.path.join(".") || "<root>"}: ${issue.message}`);
  }
  process.exit(1);
}
const data = parsed.data;

// 2. Cross-checks beyond shape (referential integrity + crest files present).
const errors = crossCheckDataFile(data, (filename) => existsSync(`${logoDir}/${filename}`));
if (errors.length) {
  console.error(`✗ ${dataPath} failed ${errors.length} cross-check(s):`);
  for (const e of errors) console.error(`   • ${e}`);
  process.exit(1);
}

const teamCount = data.leagues.reduce((n, lg) => n + Object.keys(lg.teams).length, 0);
console.log(
  `✓ ${dataPath} valid · ${data.leagues.length} leagues (${data.leagues
    .map((l) => l.key)
    .join(", ")}), ${teamCount} teams · generatedAt ${data.generatedAt}`,
);
