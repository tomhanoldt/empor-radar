// Output step: turn the generated leagues into `public/data.json` — the single runtime data source
// for the SvelteKit app. Replaces the old template.html patching (AUTO:leagues / AUTO:logos). Crests
// are no longer embedded as base64: each team gets a `logo` FILENAME ("<clubSlug>.png") when that
// file exists in the crest store (public/logos), otherwise `logo` is omitted (the app falls back to
// a monogram). The payload is validated against the shared zod contract BEFORE writing, so a broken
// or partial data.json is never produced.

import { DataFileSchema, type DataFile, type HomeGames } from "../../../schema/data-contract.ts";
import type { LeagueData } from "../types.ts";
import { loadLogoFilenames } from "./logos.ts";

/**
 * Builds the validated `data.json` payload from the generated leagues: sets each team's crest
 * filename from the store (`logoDir`), stamps `generatedAt`, and parses the result through the
 * shared schema (throws on any mismatch). Returns `{ data, missing }` where `missing` lists the
 * club keys that have no crest in the store.
 */
export async function buildDataFile(
  leagues: LeagueData[],
  logoDir: string,
  generatedAt: string = new Date().toISOString(),
  homeGames?: HomeGames,
): Promise<{ data: DataFile; missing: string[] }> {
  const usedKeys = new Set<string>();
  for (const lg of leagues) for (const k of Object.keys(lg.teams)) usedKeys.add(k);
  const { files, missing } = await loadLogoFilenames(logoDir, [...usedKeys]);

  // Attach crest filenames where a file exists; teams without a crest keep no `logo` (the app
  // renders a monogram fallback). Upstream team objects never carry a `logo`, so nothing to clear.
  for (const lg of leagues)
    for (const [key, team] of Object.entries(lg.teams)) {
      const file = files[key];
      if (file) team.logo = file;
    }

  const data = DataFileSchema.parse({ generatedAt, leagues, homeGames });
  return { data, missing };
}

/** The `homeGames` block of the current data file; undefined if there is none (or it is unreadable). */
export async function readHomeGames(path: string): Promise<HomeGames | undefined> {
  try {
    return DataFileSchema.parse(await Bun.file(path).json()).homeGames;
  } catch {
    return undefined;
  }
}

/**
 * Builds and writes `public/data.json` (pretty-printed). Validation happens in {@link buildDataFile};
 * on a schema mismatch it throws and nothing is written.
 */
export async function writeDataFile(
  outPath: string,
  leagues: LeagueData[],
  logoDir: string,
  homeGames?: HomeGames,
  generatedAt?: string,
): Promise<{ data: DataFile; missing: string[] }> {
  const { data, missing } = await buildDataFile(leagues, logoDir, generatedAt, homeGames);
  await Bun.write(outPath, `${JSON.stringify(data, null, 2)}\n`);
  return { data, missing };
}
