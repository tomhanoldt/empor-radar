// Backtest/validation of the prediction models (TODO.md), TS port.
// Walk-forward: predict each game using only games from EARLIER matchdays, then score against the
// real result. Runs GENERICALLY over the model registry (models/adapters.ts) - new models are
// compared automatically. Usage:
//   make backtest            (all models)
//   make backtest ARGS=...   -> backtest.ts <configPath> <modelKey,modelKey,...>
// Uses the dated fupa games (full history of all teams).

import { loadConfig } from "../config.ts";
import { FupaAdapter } from "../adapters/fupa.ts";
import { MODELS, modelByKey, SHIPPED_MODEL_KEY, buildTable } from "../models/index.ts";
import type { FitContext, PredictionModel } from "../models/index.ts";
import { outcome, rps, brier, logloss } from "../models/metrics.ts";
import type { ScraperConfig, LeagueConfig, TeamKey } from "../types.ts";

interface DatedGame {
  date: string;
  home: TeamKey;
  away: TeamKey;
  hg: number;
  ag: number;
}
type Pred = { p: [number, number, number]; y: number; lh: number; la: number; hg: number; ag: number };

function summarize(m: PredictionModel, preds: Pred[]): void {
  const tag = `${m.label}${m.key === SHIPPED_MODEL_KEY ? " *" : ""}${m.baseline ? " (baseline)" : ""}`;
  if (preds.length === 0) {
    console.log(`  ${tag.padEnd(28)} (no predictions)`);
    return;
  }
  const n = preds.length;
  const avg = (f: (x: Pred) => number): number => preds.reduce((s, x) => s + f(x), 0) / n;
  const acc = preds.filter((x) => x.p.indexOf(Math.max(...x.p)) === x.y).length / n;
  const mae = avg((x) => 0.5 * (Math.abs(x.lh - x.hg) + Math.abs(x.la - x.ag)));
  console.log(
    `  ${tag.padEnd(28)} n=${String(n).padEnd(3)} RPS=${avg((x) => rps(x.p, x.y)).toFixed(3)}  ` +
      `Brier=${avg((x) => brier(x.p, x.y)).toFixed(3)}  LogLoss=${avg((x) => logloss(x.p, x.y)).toFixed(3)}  ` +
      `Top1=${(100 * acc).toFixed(0)}%  Goal-MAE=${mae.toFixed(2)}`,
  );
}

async function backtestLeague(
  cfg: ScraperConfig,
  lg: LeagueConfig,
  fupa: FupaAdapter,
  models: PredictionModel[],
): Promise<Map<string, Pred[]>> {
  const today = new Date().toISOString().slice(0, 10);
  const [teams, games] = await Promise.all([fupa.fetchTeams(lg.competitionSlug), fupa.fetchGames(lg.competitionSlug)]);
  const teamKeys: TeamKey[] = teams.map((t) => t.key);

  const played: DatedGame[] = games
    .filter((g) => g.played && g.homeGoals != null && g.awayGoals != null && (!g.date || g.date <= today))
    .map((g) => ({ date: g.date, home: g.home, away: g.away, hg: g.homeGoals as number, ag: g.awayGoals as number }))
    .sort((a, b) => a.date.localeCompare(b.date));

  console.log(`\n=== ${lg.key.toUpperCase()}: ${played.length} played games, ${teamKeys.length} teams ===`);
  const out = new Map<string, Pred[]>(models.map((m) => [m.key, []]));

  for (const g of played) {
    const known = played.filter((x) => x.date < g.date); // only earlier matchdays
    if (known.length === 0) continue;
    const ctx: FitContext = {
      cm: cfg.modelConfig,
      games: known,
      teamKeys,
      table: buildTable(known, teamKeys),
      asOf: g.date, // cutoff for the time-weighting
    };
    const y = outcome(g.hg, g.ag);
    for (const m of models) {
      const pr = m.fit(ctx).predict(g.home, g.away);
      out.get(m.key)!.push({ p: [pr.pH, pr.pD, pr.pA], y, lh: pr.lh, la: pr.la, hg: g.hg, ag: g.ag });
    }
  }

  console.log("  -- result forecast (1/X/2), * = shipped --");
  for (const m of models) summarize(m, out.get(m.key)!);
  return out;
}

// Args are position-independent: the *.json arg is the config, the rest are the model-key list.
const args = Bun.argv.slice(2);
const cfgPath = args.find((a) => a.endsWith(".json")) ?? "scraper.config.json";
const cfg = await loadConfig(cfgPath);
const keys = args.filter((a) => a !== cfgPath).flatMap((a) => a.split(",")).map((s) => s.trim()).filter(Boolean);
const models: PredictionModel[] = keys.length
  ? keys.map((k) => modelByKey.get(k) ?? (() => { throw new Error(`Unknown model: ${k} (known: ${[...modelByKey.keys()].join(", ")})`); })())
  : MODELS;

const fupa = new FupaAdapter(cfg);
const total = new Map<string, Pred[]>(models.map((m) => [m.key, []]));
for (const lg of cfg.leagues) {
  try {
    const res = await backtestLeague(cfg, lg, fupa, models);
    for (const m of models) total.get(m.key)!.push(...res.get(m.key)!);
  } catch (e) {
    console.error(`  ! ${lg.key} failed: ${(e as Error).message}`);
  }
}

console.log("\n=== TOTAL ===");
for (const m of models) summarize(m, total.get(m.key)!);
const n = total.get(models[0]?.key ?? "")?.length ?? 0;
if (n < 15) console.log(`\nNote: only ${n} predictions - very noisy, significance grows over the season.`);
