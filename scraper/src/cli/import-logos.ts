// Import task: fetches the crests of ALL league clubs from fupa into the store once
// (public/logos, one PNG per clubSlug). Not run on every scrape - only when a new club appears or a
// crest changes. By default only the MISSING crests are fetched.
//
// Run (mounted at the repo root):  bun run scraper/src/cli/import-logos.ts [--force] [configPath]

import { loadConfig } from "../config.ts";
import { FupaAdapter } from "../adapters/fupa.ts";
import { importLogos } from "../pipeline/logos.ts";
import type { TeamKey } from "../types.ts";

const args = Bun.argv.slice(2);
const force = args.includes("--force");
const configPath = args.find((a) => !a.startsWith("--")) ?? "scraper/scraper.config.json";

const cfg = await loadConfig(configPath);
const fupa = new FupaAdapter(cfg);

// Collect clubSlug -> logoBase across all leagues (deduplicated: same club = same key).
const clubs: Record<TeamKey, string> = {};
for (const lg of cfg.leagues) {
  try {
    for (const t of await fupa.fetchTeams(lg.competitionSlug)) {
      if (t.logoBase && !clubs[t.key]) clubs[t.key] = t.logoBase;
    }
  } catch (e) {
    console.error(`  ! league '${lg.key}': teams not loadable: ${(e as Error).message}`);
  }
}

if (Object.keys(clubs).length === 0) {
  console.error("No clubs found - store unchanged.");
  process.exit(1);
}

const res = await importLogos(fupa, cfg.logoDir, clubs, force);
const failNote = res.failed.length ? `, ${res.failed.length} without a crest` : "";
console.log(
  `crest store (${cfg.logoDir}): ${res.imported.length} fetched, ${res.skipped.length} present${failNote}`,
);
if (res.imported.length) console.log(`  + ${res.imported.join(", ")}`);
if (res.failed.length) console.warn(`  ! no crest from fupa: ${res.failed.join(", ")}`);
