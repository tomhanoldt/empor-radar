// Club-crest store: one PNG per clubSlug under logoDir (public/logos), committed to the repo and
// deduplicated (team key = clubSlug, clubs in several leagues share one file).
//
// - loadLogoPool: reads the existing crests as data: URIs (for the scrape/embed step).
// - importLogos: fetches MISSING crests from fupa and stores them (import task, not on every scrape).

import type { TeamKey } from "../types.ts";
import type { FupaAdapter } from "../adapters/fupa.ts";

const logoPath = (dir: string, key: TeamKey): string => `${dir.replace(/\/+$/, "")}/${key}.png`;

/**
 * Reads the stored crests for the requested keys as `data:image/png;base64` URIs.
 * `missing` lists keys without a file (the caller then points at `make import-logos`).
 */
export async function loadLogoPool(
  dir: string,
  keys: TeamKey[],
): Promise<{ logos: Record<TeamKey, string>; missing: TeamKey[] }> {
  const logos: Record<TeamKey, string> = {};
  const missing: TeamKey[] = [];
  for (const key of [...new Set(keys)].sort()) {
    const file = Bun.file(logoPath(dir, key));
    if (!(await file.exists())) {
      missing.push(key);
      continue;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    logos[key] = `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
  }
  return { logos, missing };
}

/**
 * Maps each requested key to its crest FILENAME ("<key>.png") when that file exists in the store,
 * for the data.json output (crests are served as files, not embedded). `missing` lists keys without
 * a file (the caller then points at `make import-logos`).
 */
export async function loadLogoFilenames(
  dir: string,
  keys: TeamKey[],
): Promise<{ files: Record<TeamKey, string>; missing: TeamKey[] }> {
  const files: Record<TeamKey, string> = {};
  const missing: TeamKey[] = [];
  for (const key of [...new Set(keys)].sort()) {
    if (await Bun.file(logoPath(dir, key)).exists()) files[key] = `${key}.png`;
    else missing.push(key);
  }
  return { files, missing };
}

export interface ImportResult {
  imported: TeamKey[]; // newly fetched and stored
  skipped: TeamKey[];  // already in the store (or skipped without force)
  failed: TeamKey[];   // fupa returned no crest / no logoBase
}

/**
 * Fetches the crests for the given clubs (key -> fupa logoBase) from fupa and stores them - by
 * default only the missing ones. `force` refetches all (e.g. for changed crests).
 */
export async function importLogos(
  fupa: FupaAdapter,
  dir: string,
  clubs: Record<TeamKey, string>,
  force = false,
): Promise<ImportResult> {
  const res: ImportResult = { imported: [], skipped: [], failed: [] };
  for (const key of Object.keys(clubs).sort()) {
    const logoBase = clubs[key]!;
    if (!force && (await Bun.file(logoPath(dir, key)).exists())) {
      res.skipped.push(key);
      continue;
    }
    const bytes = await fupa.fetchLogoBytes(logoBase);
    if (!bytes) {
      res.failed.push(key);
      continue;
    }
    await Bun.write(logoPath(dir, key), bytes);
    res.imported.push(key);
  }
  return res;
}
