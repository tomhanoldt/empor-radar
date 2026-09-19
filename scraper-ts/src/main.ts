// Entrypoint des TS/Bun-Scrapers: alle Ligen generieren und in template.html injizieren.
// Aufruf (im Repo-Root gemountet): bun run scraper-ts/src/main.ts [configPath] [templatePath]

import { loadConfig } from "./config.ts";
import { FupaAdapter } from "./adapters/fupa.ts";
import { FussballAdapter } from "./adapters/fussball.ts";
import { generateLeague } from "./generate.ts";
import { injectLeagues } from "./inject.ts";
import { leaguesInnerRe } from "./markers.ts";
import type { LeagueData } from "./types.ts";

const configPath = Bun.argv[2] ?? "../scraper/config.json";
const templatePath = Bun.argv[3] ?? "../template.html";

const cfg = await loadConfig(configPath);
const fupa = new FupaAdapter(cfg);
const fussball = new FussballAdapter(cfg);

const generated: LeagueData[] = [];
for (const lg of cfg.leagues) {
  try {
    const data = await generateLeague(cfg, lg, fupa, fussball);
    const played = data.matches.filter((m) => m.score).length;
    console.log(
      `· ${lg.key}: ${Object.keys(data.teams).length} Teams, ${data.matches.length} Spiele ` +
        `(${played} mit Ergebnis), ${Object.keys(data.venues).length} Orte`,
    );
    generated.push(data);
  } catch (e) {
    console.error(`  ! Liga '${lg.key}' fehlgeschlagen: ${(e as Error).message}`);
  }
}
if (generated.length === 0) {
  console.error("Keine Liga generiert – template.html NICHT verändert.");
  process.exit(1);
}

const tpl = await Bun.file(templatePath).text();
const patched = injectLeagues(tpl, generated);

// Regressions-Guard: der injizierte Block muss valides JSON sein.
const m = patched.match(leaguesInnerRe());
if (!m || !m[1] || !m[1].includes('"ready"')) {
  console.error("leagues-Block fehlt/leer – template.html NICHT geschrieben.");
  process.exit(1);
}
try {
  JSON.parse("[" + m[1].trim().replace(/,\s*$/, "") + "]");
} catch (e) {
  console.error(`leagues-Block kein valides JSON (${(e as Error).message}) – NICHT geschrieben.`);
  process.exit(1);
}

await Bun.write(templatePath, patched);
console.log(`template.html gepatcht · ${generated.map((g) => g.key).join(", ")}`);
