// Verein-Wappen-Store: eine PNG je clubSlug unter logoDir (public/logos), im Repo eingecheckt
// und dedupliziert (Team-Key = clubSlug, Clubs in mehreren Ligen teilen sich eine Datei).
//
// - loadLogoPool: liest die vorhandenen Wappen als data:-URIs (für den Scrape/Embed-Schritt).
// - importLogos: holt FEHLENDE Wappen von fupa und legt sie ab (Import-Task, nicht bei jedem Scrape).

import type { TeamKey } from "../types.ts";
import type { FupaAdapter } from "../adapters/fupa.ts";

const logoPath = (dir: string, key: TeamKey): string => `${dir.replace(/\/+$/, "")}/${key}.png`;

/**
 * Liest die im Store abgelegten Wappen der angefragten Keys als `data:image/png;base64`-URIs.
 * `missing` listet Keys ohne Datei (der Aufrufer weist dann auf `make import-logos` hin).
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

export interface ImportResult {
  imported: TeamKey[]; // neu geholt und abgelegt
  skipped: TeamKey[];  // schon im Store (oder ohne force übersprungen)
  failed: TeamKey[];   // fupa lieferte kein Wappen / kein logoBase
}

/**
 * Holt für die übergebenen Clubs (Key -> fupa-logoBase) die Wappen von fupa und legt sie im Store
 * ab – standardmäßig nur die, die noch fehlen. `force` lädt alle neu (z. B. für geänderte Logos).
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
