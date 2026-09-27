// Import-Task: holt die Vereinswappen ALLER Liga-Clubs einmalig von fupa in den Store
// (public/logos, eine PNG je clubSlug). Läuft nicht bei jedem Scrape – nur wenn ein neuer Verein
// dazukommt oder sich ein Wappen ändert. Standardmäßig werden nur FEHLENDE Wappen geholt.
//
// Aufruf (Repo-Root gemountet):  bun run src/scraper/import-logos.ts [--force] [configPath]

import { loadConfig } from "../config.ts";
import { FupaAdapter } from "../adapters/fupa.ts";
import { importLogos } from "../pipeline/logos.ts";
import type { TeamKey } from "../types.ts";

const args = Bun.argv.slice(2);
const force = args.includes("--force");
const configPath = args.find((a) => !a.startsWith("--")) ?? "scraper.config.json";

const cfg = await loadConfig(configPath);
const fupa = new FupaAdapter(cfg);

// clubSlug -> logoBase über alle Ligen sammeln (dedupliziert: gleicher Verein = gleicher Key).
const clubs: Record<TeamKey, string> = {};
for (const lg of cfg.leagues) {
  try {
    for (const t of await fupa.fetchTeams(lg.competitionSlug)) {
      if (t.logoBase && !clubs[t.key]) clubs[t.key] = t.logoBase;
    }
  } catch (e) {
    console.error(`  ! Liga '${lg.key}': Teams nicht ladbar: ${(e as Error).message}`);
  }
}

if (Object.keys(clubs).length === 0) {
  console.error("Keine Clubs gefunden – Store unverändert.");
  process.exit(1);
}

const res = await importLogos(fupa, cfg.logoDir, clubs, force);
const failNote = res.failed.length ? `, ${res.failed.length} ohne Wappen` : "";
console.log(
  `Wappen-Store (${cfg.logoDir}): ${res.imported.length} geholt, ${res.skipped.length} vorhanden${failNote}`,
);
if (res.imported.length) console.log(`  + ${res.imported.join(", ")}`);
if (res.failed.length) console.warn(`  ! kein Wappen von fupa: ${res.failed.join(", ")}`);
