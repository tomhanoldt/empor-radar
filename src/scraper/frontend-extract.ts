// Test helper: extracts functions from the shipped client (src/client/app.ts, type-stripped to JS
// via brace matching, format-independent) and builds a runnable frontend model from them. This lets
// us test the exact code that ships in the artifact against the TS implementation (parity + behaviour).

import { buildTable } from "./models/ratings.ts";
import type { PlayedGame } from "./models/types.ts";
import type { ModelConfig } from "./types.ts";

/** Extracts `function name(...) { ... }` from the source via brace counting. */
export function extractFn(src: string, name: string): string {
  const start = src.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`function ${name}() not found in template.html`);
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
  throw new Error(`unbalanced braces at ${name}()`);
}

/** Loads the shipped client (src/client/app.ts) and strips its types to runnable JS, so the same
 *  brace-based extraction works against the TypeScript source of truth (repo root, relative to the
 *  scraper working directory). */
export async function loadClientJs(): Promise<string> {
  const ts = await Bun.file("src/client/app.ts").text();
  return new Bun.Transpiler({ loader: "ts", target: "browser" }).transformSync(ts);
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

/** Builds a runnable frontend model from the extracted functions and synthetic data. */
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
