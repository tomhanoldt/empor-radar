import type { ScraperConfig } from "./types.ts";

/** Lädt die (mit dem Python-Scraper geteilte) config.json. */
export async function loadConfig(path: string): Promise<ScraperConfig> {
  const text = await Bun.file(path).text();
  return JSON.parse(text) as ScraperConfig;
}
