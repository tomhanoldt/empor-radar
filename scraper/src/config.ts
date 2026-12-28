import type { ScraperConfig, LeagueConfig, ModelConfig } from "./types.ts";

const REQUIRED_STRINGS: (keyof ScraperConfig)[] = [
  "apiBase",
  "matchesPath",
  "fussballMatchplan",
  "fussballClubMatchplan",
  "fussballClubId",
  "logoSize",
  "logoDir",
  "browserUserAgent",
  "emporKey",
  "emporClubSlug",
  "season",
  "seasonVon",
  "seasonBis",
];

const MODEL_NUMBERS: (keyof ModelConfig)[] = ["pseudoGames", "iters", "homeAdvFallback", "maxGoals"];
const LEAGUE_STRINGS: (keyof LeagueConfig)[] = ["key", "switchLabel", "competitionSlug", "fussballTeamId"];

const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.length > 0;

/**
 * Validates the loaded config for exactly the fields whose absence would otherwise blow up deep and
 * cryptically in the scraper (URL templates, Empor keys, season window, modelConfig, leagues[]).
 * Collects ALL errors and throws once with a readable list. Returns the typed config on success.
 */
export function validateConfig(cfg: unknown): ScraperConfig {
  const errors: string[] = [];
  if (!cfg || typeof cfg !== "object") throw new Error("Invalid config.json: not an object");
  const c = cfg as Partial<ScraperConfig>;

  for (const k of REQUIRED_STRINGS) {
    if (!nonEmpty(c[k])) errors.push(`field "${k}" missing or empty`);
  }

  const mc = c.modelConfig;
  if (!mc || typeof mc !== "object") errors.push('field "modelConfig" missing');
  else for (const k of MODEL_NUMBERS) {
    if (typeof mc[k] !== "number") errors.push(`modelConfig.${k} missing or not a number`);
  }

  for (const k of ["name", "address"] as const) {
    if (!nonEmpty(c.homeGround?.[k])) errors.push(`homeGround.${k} missing or empty`);
  }

  const leagues = c.leagues;
  if (!Array.isArray(leagues) || leagues.length === 0) {
    errors.push("leagues[] missing or empty");
  } else {
    const keys = new Set<string>();
    leagues.forEach((lg: Partial<LeagueConfig>, i) => {
      for (const k of LEAGUE_STRINGS) {
        if (!nonEmpty(lg[k])) errors.push(`leagues[${i}].${k} missing or empty`);
      }
      if (nonEmpty(lg.key)) {
        if (keys.has(lg.key)) errors.push(`duplicate league key "${lg.key}"`);
        keys.add(lg.key);
      }
    });
  }

  if (errors.length) throw new Error(`Invalid config.json:\n- ${errors.join("\n- ")}`);
  return cfg as ScraperConfig;
}

/** Loads and validates scraper.config.json (league list + globals). */
export async function loadConfig(path: string): Promise<ScraperConfig> {
  const text = await Bun.file(path).text();
  return validateConfig(JSON.parse(text));
}
