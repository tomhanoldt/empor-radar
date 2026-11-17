// Entry point of the TS/Bun scraper: generate all leagues and inject them into template.html.
// Run (mounted at the repo root): bun run src/scraper/cli/main.ts [configPath] [templatePath]

import { loadConfig } from "../config.ts";
import { FupaAdapter } from "../adapters/fupa.ts";
import { FussballAdapter } from "../adapters/fussball.ts";
import { generateLeague } from "../pipeline/generate.ts";
import { injectLeagues, injectLogos, assertInjectedValid } from "../pipeline/inject.ts";
import { loadLogoPool } from "../pipeline/logos.ts";
import { Geocoder } from "../io/geocode.ts";
import { GeoCache } from "../io/geocache.ts";
import type { LeagueData } from "../types.ts";

const configPath = Bun.argv[2] ?? "scraper.config.json";
const templatePath = Bun.argv[3] ?? "src/template.html";
const geoCachePath = "geocache.json";

const cfg = await loadConfig(configPath);
const fupa = new FupaAdapter(cfg);
const fussball = new FussballAdapter(cfg);

// Persistent address cache: known venues are served without a Nominatim call, so an outage / 429
// never blocks an update or wipes the map; only a brand-new venue is geocoded. Shared across leagues.
const geoCache = await GeoCache.load(geoCachePath);
const geo = new Geocoder(cfg.browserUserAgent, cfg.requestDelaySeconds, geoCache);

const generated: LeagueData[] = [];
for (const lg of cfg.leagues) {
  try {
    const data = await generateLeague(cfg, lg, fupa, fussball, geo);
    const played = data.matches.filter((m) => m.score).length;
    console.log(
      `· ${lg.key}: ${Object.keys(data.teams).length} teams, ${data.matches.length} games ` +
        `(${played} with a result), ${Object.keys(data.venues).length} venues`,
    );
    generated.push(data);
  } catch (e) {
    console.error(`  ! league '${lg.key}' failed: ${(e as Error).message}`);
  }
}
// Persist any newly geocoded venue (additive, never deletes) so it is never re-fetched.
if (await geoCache.save(geoCachePath)) console.log(`· geocache.json updated · ${geoCache.size} venues`);

if (generated.length === 0) {
  console.error("No league generated - template.html NOT changed.");
  process.exit(1);
}

// Safety net: a league with games but zero resolved venues means the venue source (fussball.de
// detail pages) or the geocoder failed wholesale. Emitting it would silently wipe the map, so
// abort loudly and leave the last good template.html untouched.
const venueless = generated.filter((g) => g.matches.length > 0 && Object.keys(g.venues).length === 0);
if (venueless.length > 0) {
  const keys = venueless.map((g) => g.key).join(", ");
  console.error(`Aborting: ${keys} resolved 0 venues (venue source / geocoding failing) - template.html NOT changed.`);
  process.exit(1);
}

// Shared crest pool: ONE data: URI per clubSlug from the store (public/logos), shared across all
// leagues. Missing crests -> point at `make import-logos` (fetches them from fupa).
const usedKeys = new Set<string>();
for (const g of generated) for (const k of Object.keys(g.teams)) usedKeys.add(k);
const { logos, missing } = await loadLogoPool(cfg.logoDir, [...usedKeys]);
if (missing.length) {
  console.warn(`  ! no crest in the store for: ${missing.join(", ")} → run 'make import-logos'`);
}

const tpl = await Bun.file(templatePath).text();
const patched = injectLogos(injectLeagues(tpl, generated), logos);

// Regression guard: the injected block must be a valid JSON array.
try {
  assertInjectedValid(patched);
} catch (e) {
  console.error(`${(e as Error).message} - template.html NOT written.`);
  process.exit(1);
}

await Bun.write(templatePath, patched);
console.log(
  `template.html patched · ${generated.map((g) => g.key).join(", ")} · ${Object.keys(logos).length} crests`,
);
