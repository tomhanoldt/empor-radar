// Entry point of the TS/Bun scraper: generate all leagues and write public/data.json — the single
// runtime data source for the SvelteKit app. (It used to patch src/template.html via AUTO:leagues /
// AUTO:logos; that template is now parked and fed from data.json instead.)
// Run (mounted at the repo root): bun run scraper/src/cli/main.ts [configPath] [outPath]

import { loadConfig } from "../config.ts";
import { FupaAdapter } from "../adapters/fupa.ts";
import { FussballAdapter } from "../adapters/fussball.ts";
import { fetchClubMatchplan } from "../adapters/clubplan.ts";
import { generateLeague } from "../pipeline/generate.ts";
import { buildHomeGames } from "../pipeline/homegames.ts";
import { readHomeGames, writeDataFile } from "../pipeline/datafile.ts";
import { Geocoder } from "../io/geocode.ts";
import { GeoCache } from "../io/geocache.ts";
import type { LeagueData } from "../types.ts";

const configPath = Bun.argv[2] ?? "scraper/scraper.config.json";
const outPath = Bun.argv[3] ?? "public/data.json";
const geoCachePath = "scraper/geocache.json";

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
    const rueck = data.matches.filter((m) => m.rueck).length;
    console.log(
      `· ${lg.key}: ${Object.keys(data.teams).length} teams, ${data.matches.length} games ` +
        `(${played} with a result, ${rueck} Rückrunde), ${Object.keys(data.venues).length} venues`,
    );
    generated.push(data);
  } catch (e) {
    console.error(`  ! league '${lg.key}' failed: ${(e as Error).message}`);
  }
}
// Persist any newly geocoded venue (additive, never deletes) so it is never re-fetched.
if (await geoCache.save(geoCachePath)) console.log(`· geocache.json updated · ${geoCache.size} venues`);

// Data-integrity guard: never write a partial/empty data.json.
if (generated.length === 0) {
  console.error("No league generated - public/data.json NOT written.");
  process.exit(1);
}

// Safety net: a league with games but zero resolved venues means the venue source (fussball.de
// detail pages) or the geocoder failed wholesale. Writing it would silently wipe the map, so abort
// loudly and leave the last good public/data.json untouched.
const venueless = generated.filter((g) => g.matches.length > 0 && Object.keys(g.venues).length === 0);
if (venueless.length > 0) {
  const keys = venueless.map((g) => g.key).join(", ");
  console.error(`Aborting: ${keys} resolved 0 venues (venue source / geocoding failing) - public/data.json NOT written.`);
  process.exit(1);
}

// All club matches at the home ground ("Heimspiele"); keeps the previous block if the source fails.
const homeGames = await buildHomeGames(cfg, fetchClubMatchplan, await readHomeGames(outPath));

// Write public/data.json, validated against the shared zod contract (writeDataFile throws on a
// mismatch -> nothing is written). Crests are set as filenames from the store; missing ones -> hint.
try {
  const { data, missing } = await writeDataFile(outPath, generated, cfg.logoDir, homeGames);
  if (missing.length) {
    console.warn(`  ! no crest in the store for: ${missing.join(", ")} → run 'make import-logos'`);
  }
  console.log(
    `${outPath} written · ${data.leagues.map((g) => g.key).join(", ")} · generatedAt ${data.generatedAt}`,
  );
} catch (e) {
  console.error(`${(e as Error).message} - public/data.json NOT written.`);
  process.exit(1);
}
