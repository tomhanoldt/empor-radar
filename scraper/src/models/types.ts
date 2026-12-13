// Model adapter: a swappable prediction "engine". Like the data-source adapters
// (StructureAdapter/ScheduleAdapter), each variant (Poisson, NegBinom, baselines, later
// Dixon-Coles/time-weighting) is wrapped behind ONE interface -> comparable in the backtest,
// switchable by key, without losing the knowledge about the alternatives.

import type { ModelConfig, TableRow, TeamKey } from "../types.ts";

/** A played game (goals known) - training input for the model.
 *  `date` optional, only needed for the time-weighting. */
export interface PlayedGame {
  home: TeamKey;
  away: TeamKey;
  hg: number;
  ag: number;
  date?: string; // YYYY-MM-DD
}

/** Opponent-adjusted strengths + home advantage + league average (lambda base). */
export interface Ratings {
  att: Map<TeamKey, number>;
  def: Map<TeamKey, number>;
  H: number;
  mu: number;
}

/** 1X2 prediction incl. expected goals (home:away). */
export interface Outcome1x2 {
  lh: number;
  la: number;
  pH: number;
  pD: number;
  pA: number;
}

/** Count distribution P(k goals | expectation lam). Poisson, NegBinom, … */
export type ScoreDist = (k: number, lam: number) => number;

/** Everything a model needs to "fit" (on known games). */
export interface FitContext {
  cm: ModelConfig;
  games: PlayedGame[]; // known games (backtest: only earlier matchdays)
  teamKeys: TeamKey[];
  table: TableRow[]; // table built from exactly these games
  asOf?: string; // cutoff (YYYY-MM-DD) for the time-weighting; otherwise unweighted
}

/** A model trained on concrete data -> predicts individual pairings. */
export interface FittedModel {
  predict(home: TeamKey, away: TeamKey): Outcome1x2;
}

/** A swappable prediction model (the "adapter"). */
export interface PredictionModel {
  key: string; // stable id, e.g. "adj-negbinom"
  label: string; // human-readable, e.g. "Gegner-adj. NegBinom"
  baseline?: boolean; // true = trivial benchmark, not a real model
  /** One-sentence description for the UI ("Wie wird die Gewinnchance berechnet?"). Source of truth:
   *  the shipped model provides the text; a test enforces that template.html carries it.
   *  The blurb itself is a German UI string (see the adapters). */
  blurb: string;
  fit(ctx: FitContext): FittedModel;
}
