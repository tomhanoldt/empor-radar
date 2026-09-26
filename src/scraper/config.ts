import type { ScraperConfig, LeagueConfig, ModelConfig } from "./types.ts";

const REQUIRED_STRINGS: (keyof ScraperConfig)[] = [
  "apiBase",
  "matchesPath",
  "matchPath",
  "fussballMatchplan",
  "logoSize",
  "logoDir",
  "userAgent",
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
 * Prüft die geladene Config auf genau die Felder, deren Fehlen sonst tief/kryptisch im Scraper
 * knallt (URL-Templates, Empor-Keys, Saison-Fenster, modelConfig, leagues[]). Sammelt ALLE Fehler
 * und wirft einmal mit lesbarer Liste. Gibt bei Erfolg die typisierte Config zurück.
 */
export function validateConfig(cfg: unknown): ScraperConfig {
  const errors: string[] = [];
  if (!cfg || typeof cfg !== "object") throw new Error("Ungültige config.json: kein Objekt");
  const c = cfg as Partial<ScraperConfig>;

  for (const k of REQUIRED_STRINGS) {
    if (!nonEmpty(c[k])) errors.push(`Feld "${k}" fehlt oder ist leer`);
  }

  const mc = c.modelConfig;
  if (!mc || typeof mc !== "object") errors.push('Feld "modelConfig" fehlt');
  else for (const k of MODEL_NUMBERS) {
    if (typeof mc[k] !== "number") errors.push(`modelConfig.${k} fehlt oder ist keine Zahl`);
  }

  const leagues = c.leagues;
  if (!Array.isArray(leagues) || leagues.length === 0) {
    errors.push("leagues[] fehlt oder ist leer");
  } else {
    const keys = new Set<string>();
    leagues.forEach((lg: Partial<LeagueConfig>, i) => {
      for (const k of LEAGUE_STRINGS) {
        if (!nonEmpty(lg[k])) errors.push(`leagues[${i}].${k} fehlt oder ist leer`);
      }
      if (nonEmpty(lg.key)) {
        if (keys.has(lg.key)) errors.push(`doppelter league-Key "${lg.key}"`);
        keys.add(lg.key);
      }
    });
  }

  if (errors.length) throw new Error(`Ungültige config.json:\n- ${errors.join("\n- ")}`);
  return cfg as ScraperConfig;
}

/** Lädt und validiert die (mit dem Python-Scraper geteilte) config.json. */
export async function loadConfig(path: string): Promise<ScraperConfig> {
  const text = await Bun.file(path).text();
  return validateConfig(JSON.parse(text));
}
