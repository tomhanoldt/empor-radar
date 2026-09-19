// Parity-Guard: das im Artefakt (template.html, Vanilla-JS) AUSGELIEFERTE Prognosemodell muss mit
// dem TS-Adapter `adj-poisson` (der im Backtest bewertet wird) übereinstimmen. Sonst driften
// „analysiert" und „ausgeliefert" auseinander (relevant spätestens bei WP3.6, wenn ein Gewinner
// nach template.html portiert wird). Wir extrahieren die Shipped-Funktionen per Klammer-Matching
// (formatierungs-unabhängig), füttern beide Seiten mit identischen Daten und vergleichen 1X2.
//
// Schlägt dieser Test fehl, nachdem das Shipped-Modell bewusst geändert wurde (z. B. NegBinom
// portiert), dann ist der Vergleich hier auf das neue Modell umzustellen – nicht wegwerfen.

import { test, expect, describe } from "bun:test";
import { adjPoisson } from "./models/adapters.ts";
import { buildTable } from "./models/ratings.ts";
import type { FitContext, PlayedGame } from "./models/types.ts";
import type { ModelConfig, TableRow } from "./types.ts";

/** Extrahiert `function name(...) { ... }` aus dem Quelltext per Klammer-Zählung. */
function extractFn(src: string, name: string): string {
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

const html = await Bun.file("../template.html").text();
const FRONTEND_FNS = ["fact", "pois", "tableRow", "leagueAvg", "allGames", "computeRatings", "predict"];
const frontendSrc = FRONTEND_FNS.map((n) => extractFn(html, n)).join("\n");

const games: PlayedGame[] = [
  { home: "a", away: "b", hg: 3, ag: 0 },
  { home: "b", away: "c", hg: 1, ag: 1 },
  { home: "c", away: "a", hg: 0, ag: 2 },
  { home: "a", away: "d", hg: 2, ag: 2 },
  { home: "d", away: "b", hg: 4, ag: 1 },
  { home: "c", away: "d", hg: 0, ag: 3 },
];
const keys = ["a", "b", "c", "d"];
const cm: ModelConfig = { pseudoGames: 4, iters: 40, homeAdvFallback: 1.15, maxGoals: 8 };

type P1x2 = { pH: number; pD: number; pA: number };

/** Führt die extrahierten Shipped-Funktionen mit denselben Daten aus und gibt 1X2 zurück. */
function frontendPredict(table: TableRow[], home: string, away: string): P1x2 {
  const DATA = {
    table,
    results: games.map((g) => ({ home: g.home, away: g.away, hs: g.hg, as: g.ag })),
    matches: [] as unknown[],
  };
  const T: Record<string, object> = {};
  for (const t of keys) T[t] = {};
  const factory = new Function("DATA", "T", "CFG", `let RAT=null;\n${frontendSrc}\nreturn predict;`);
  return factory(DATA, T, cm)(home, away) as P1x2;
}

describe("frontend ⇄ TS model parity (adj-poisson)", () => {
  const table = buildTable(games, keys);
  const ctx: FitContext = { cm, games, teamKeys: keys, table };

  test("extracts every shipped model function", () => {
    for (const n of FRONTEND_FNS) expect(frontendSrc).toContain(`function ${n}(`);
  });

  test("1X2 matches the TS adj-poisson adapter for several pairings", () => {
    for (const [h, a] of [["a", "b"], ["c", "d"], ["b", "a"], ["d", "c"]] as const) {
      const ts = adjPoisson.fit(ctx).predict(h, a);
      const fe = frontendPredict(table, h, a);
      expect(fe.pH).toBeCloseTo(ts.pH, 8);
      expect(fe.pD).toBeCloseTo(ts.pD, 8);
      expect(fe.pA).toBeCloseTo(ts.pA, 8);
    }
  });
});
