// Backtest/Validierung des Prognosemodells (TODO.md · WP2/WP3), TS-Port.
// Walk-forward: je Spiel nur mit Spielen FRÜHERER Spieltage vorhersagen, dann gegen das echte
// Ergebnis scoren. Vergleich Poisson vs. NegBinom vs. Baselines. Aufruf:
//   docker run --rm -v "$PWD":/repo -w /repo/scraper-ts <bun> bun run src/backtest.ts
// (oder: make backtest). Nutzt die datierten fupa-Spiele (vollständige Historie aller Teams).

import { loadConfig } from "./config.ts";
import { FupaAdapter } from "./adapters/fupa.ts";
import {
  buildTable,
  computeRatings,
  estimateR,
  nbPmf,
  poisPmf,
  predict,
  predictDist,
  outcome,
  rps,
  brier,
  logloss,
  type PlayedGame,
} from "./model.ts";
import type { ScraperConfig, LeagueConfig, TeamKey } from "./types.ts";

interface DatedGame extends PlayedGame {
  date: string;
}
type Pred = { p: [number, number, number]; y: number };

function summarize(name: string, preds: Pred[]): void {
  if (preds.length === 0) {
    console.log(`  ${name.padEnd(24)} (keine Vorhersagen)`);
    return;
  }
  const n = preds.length;
  const avg = (f: (x: Pred) => number): number => preds.reduce((s, x) => s + f(x), 0) / n;
  const R = avg((x) => rps(x.p, x.y));
  const B = avg((x) => brier(x.p, x.y));
  const LL = avg((x) => logloss(x.p, x.y));
  const acc =
    preds.filter((x) => x.p.indexOf(Math.max(...x.p)) === x.y).length / n;
  console.log(
    `  ${name.padEnd(24)} n=${String(n).padEnd(3)} RPS=${R.toFixed(3)}  Brier=${B.toFixed(3)}  LogLoss=${LL.toFixed(3)}  Top1=${(100 * acc).toFixed(0)}%`,
  );
}

async function backtestLeague(
  cfg: ScraperConfig,
  lg: LeagueConfig,
  fupa: FupaAdapter,
): Promise<{ model: Pred[]; nb: Pred[] }> {
  const today = new Date().toISOString().slice(0, 10);
  const [teams, games] = await Promise.all([fupa.fetchTeams(lg.competitionSlug), fupa.fetchGames(lg.competitionSlug)]);
  const teamKeys: TeamKey[] = teams.map((t) => t.key);

  const played: DatedGame[] = games
    .filter((g) => g.played && g.homeGoals != null && g.awayGoals != null && (!g.date || g.date <= today))
    .map((g) => ({ date: g.date, home: g.home, away: g.away, hg: g.homeGoals as number, ag: g.awayGoals as number }))
    .sort((a, b) => a.date.localeCompare(b.date));

  console.log(`\n=== ${lg.key.toUpperCase()}: ${played.length} gespielte Spiele, ${teamKeys.length} Teams ===`);
  const cm = cfg.modelConfig;
  const model: Pred[] = [];
  const nb: Pred[] = [];
  const baseHome: Pred[] = [];
  const baseAvg: Pred[] = [];
  const goalErr: Array<[number, number, number, number]> = [];

  for (const g of played) {
    const known = played.filter((x) => x.date < g.date); // nur frühere Spieltage
    if (known.length === 0) continue;
    const table = buildTable(known, teamKeys);
    const R = computeRatings(cm, known, teamKeys, table);
    const pr = predict(cm, R, g.home, g.away);
    const y = outcome(g.hg, g.ag);
    model.push({ p: [pr.pH, pr.pD, pr.pA], y });
    goalErr.push([pr.lh, pr.la, g.hg, g.ag]);

    const r = estimateR(known);
    if (r) {
      const prnb = predictDist(cm, R, g.home, g.away, (k, l) => nbPmf(k, l, r));
      nb.push({ p: [prnb.pH, prnb.pD, prnb.pA], y });
    } else {
      nb.push({ p: [pr.pH, pr.pD, pr.pA], y });
    }

    baseHome.push({ p: [1, 0, 0], y });
    let goals = 0;
    let g2 = 0;
    for (const r2 of table) {
      goals += r2.gf;
      g2 += r2.sp;
    }
    const mu = g2 > 0 ? goals / g2 : 3;
    const flat = { att: new Map(teamKeys.map((t) => [t, 1])), def: new Map(teamKeys.map((t) => [t, 1])), H: cm.homeAdvFallback, mu };
    const pf = predictDist(cm, flat, g.home, g.away, poisPmf);
    baseAvg.push({ p: [pf.pH, pf.pD, pf.pA], y });
  }

  console.log("  -- Ergebnis-Prognose (1/X/2) --");
  summarize("Modell (Poisson)", model);
  summarize("Modell (NegBinom)", nb);
  summarize("Baseline Heim-immer", baseHome);
  summarize("Baseline Liga-Ø-Poisson", baseAvg);
  if (goalErr.length) {
    const mae = goalErr.reduce((s, [lh, la, hg, ag]) => s + Math.abs(lh - hg) + Math.abs(la - ag), 0) / (2 * goalErr.length);
    console.log(`  ${"erwartete Tore (λ)".padEnd(24)} MAE=${mae.toFixed(2)} Tore/Team`);
  }
  return { model, nb };
}

const cfg = await loadConfig(Bun.argv[2] ?? "../scraper/config.json");
const fupa = new FupaAdapter(cfg);
const allModel: Pred[] = [];
const allNb: Pred[] = [];
for (const lg of cfg.leagues) {
  try {
    const { model, nb } = await backtestLeague(cfg, lg, fupa);
    allModel.push(...model);
    allNb.push(...nb);
  } catch (e) {
    console.error(`  ! ${lg.key} fehlgeschlagen: ${(e as Error).message}`);
  }
}
console.log("\n=== GESAMT ===");
summarize("Modell (Poisson)", allModel);
summarize("Modell (NegBinom)", allNb);
if (allModel.length < 15) {
  console.log(`\nHinweis: nur ${allModel.length} Vorhersagen – stark verrauscht, Aussagekraft wächst über die Saison.`);
}
