// Test-Helfer: extrahiert Funktionen aus dem ausgelieferten template.html (per Klammer-Matching,
// formatierungs-unabhängig) und baut daraus ein lauffähiges Frontend-Modell. Damit lässt sich das
// Vanilla-JS im Artefakt direkt gegen die TS-Implementierung testen (Parity + Verhalten).

import { buildTable } from "./models/ratings.ts";
import type { PlayedGame } from "./models/types.ts";
import type { ModelConfig } from "./types.ts";

/** Extrahiert `function name(...) { ... }` aus dem Quelltext per Klammer-Zählung. */
export function extractFn(src: string, name: string): string {
  const start = src.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`function ${name}() nicht in template.html gefunden`);
  const open = src.indexOf("{", start);
  let depth = 0;
  for (let j = open; j < src.length; j++) {
    const ch = src[j];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return src.slice(start, j + 1);
    }
  }
  throw new Error(`unbalancierte Klammern bei ${name}()`);
}

/** Lädt das ausgelieferte template.html (Repo-Root, relativ zum scraper-ts-Arbeitsverzeichnis). */
export function loadTemplate(): Promise<string> {
  return Bun.file("src/template.html").text();
}

export type Prediction = {
  lh: number;
  la: number;
  pH: number;
  pD: number;
  pA: number;
  games: number;
  exp: [number, number];
};
export type EmporView = {
  win: number;
  draw: number;
  loss: number;
  opp: string;
  exp: [number, number];
  games: number;
  emHome: boolean;
};
export type StandingRow = { team: string; sp: number; g: number; u: number; v: number; gf: number; ga: number };
export interface FrontendModel {
  predict(home: string, away: string): Prediction;
  emporView(m: { home: string; away: string; score?: [number, number] | null }): EmporView;
  computeStandings(): StandingRow[];
}

const MODEL_FNS = [
  "fact",
  "pois",
  "lgammaf",
  "nbin",
  "estimateDisp",
  "computeStandings",
  "standings",
  "tableRow",
  "leagueAvg",
  "allGames",
  "computeRatings",
  "predict",
  "emporView",
];

/** Baut ein lauffähiges Frontend-Modell aus den extrahierten Funktionen und synthetischen Daten. */
export function buildFrontendModel(
  html: string,
  games: PlayedGame[],
  teamKeys: string[],
  cm: ModelConfig,
): FrontendModel {
  const table = buildTable(games, teamKeys);
  const results = games.map((g) => ({ home: g.home, away: g.away, hs: g.hg, as: g.ag }));
  const src = MODEL_FNS.map((n) => extractFn(html, n)).join("\n");
  const DATA = { table, results, matches: [] as unknown[] };
  const T: Record<string, object> = {};
  for (const t of teamKeys) T[t] = {};
  const factory = new Function(
    "DATA",
    "T",
    "CFG",
    `let RAT=null, STAND=null;\n${src}\nreturn { predict, emporView, computeStandings };`,
  );
  return factory(DATA, T, cm) as FrontendModel;
}
