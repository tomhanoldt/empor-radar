// Entrypoint des TS/Bun-Scrapers: alle Ligen generieren und in template.html injizieren.
// Aufruf (im Repo-Root gemountet): bun run src/scraper/main.ts [configPath] [templatePath]

import { loadConfig } from "../config.ts";
import { FupaAdapter } from "../adapters/fupa.ts";
import { FussballAdapter } from "../adapters/fussball.ts";
import { generateLeague } from "../pipeline/generate.ts";
import { injectLeagues, injectLogos, assertInjectedValid } from "../pipeline/inject.ts";
import { loadLogoPool } from "../pipeline/logos.ts";
import type { LeagueData } from "../types.ts";

const configPath = Bun.argv[2] ?? "scraper.config.json";
const templatePath = Bun.argv[3] ?? "src/template.html";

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

// Geteilter Wappen-Pool: je clubSlug EINE data:-URI aus dem Store (public/logos), über alle
// Ligen geteilt. Fehlende Wappen -> Hinweis auf `make import-logos` (holt sie von fupa).
const usedKeys = new Set<string>();
for (const g of generated) for (const k of Object.keys(g.teams)) usedKeys.add(k);
const { logos, missing } = await loadLogoPool(cfg.logoDir, [...usedKeys]);
if (missing.length) {
  console.warn(`  ! Kein Wappen im Store für: ${missing.join(", ")} → 'make import-logos' ausführen`);
}

const tpl = await Bun.file(templatePath).text();
const patched = injectLogos(injectLeagues(tpl, generated), logos);

// Regressions-Guard: der injizierte Block muss ein valides JSON-Array sein.
try {
  assertInjectedValid(patched);
} catch (e) {
  console.error(`${(e as Error).message} – template.html NICHT geschrieben.`);
  process.exit(1);
}

await Bun.write(templatePath, patched);
console.log(
  `template.html gepatcht · ${generated.map((g) => g.key).join(", ")} · ${Object.keys(logos).length} Wappen`,
);
