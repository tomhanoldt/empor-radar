// Modell-Adapter: eine austauschbare Prognose-„Engine". Analog zu den Datenquellen-Adaptern
// (StructureAdapter/ScheduleAdapter) kapselt jede Variante (Poisson, NegBinom, Baselines, später
// Dixon-Coles/Zeitgewichtung) hinter EINER Schnittstelle → im Backtest vergleichbar, per Key
// umschaltbar, ohne dass das Wissen über die Alternativen verloren geht.

import type { ModelConfig, TableRow, TeamKey } from "../types.ts";

/** Ein gespieltes Spiel (Tore bekannt) – Trainingsinput fürs Modell.
 *  `date` optional, nur für die Zeitgewichtung nötig. */
export interface PlayedGame {
  home: TeamKey;
  away: TeamKey;
  hg: number;
  ag: number;
  date?: string; // YYYY-MM-DD
}

/** Gegner-adjustierte Stärken + Heimvorteil + Ligaschnitt (λ-Basis). */
export interface Ratings {
  att: Map<TeamKey, number>;
  def: Map<TeamKey, number>;
  H: number;
  mu: number;
}

/** 1X2-Prognose inkl. erwarteter Tore (home:away). */
export interface Outcome1x2 {
  lh: number;
  la: number;
  pH: number;
  pD: number;
  pA: number;
}

/** Zähl-Verteilung P(k Tore | Erwartung lam). Poisson, NegBinom, … */
export type ScoreDist = (k: number, lam: number) => number;

/** Alles, was ein Modell zum „Fitten" (auf bekannten Spielen) braucht. */
export interface FitContext {
  cm: ModelConfig;
  games: PlayedGame[]; // bekannte Spiele (Backtest: nur frühere Spieltage)
  teamKeys: TeamKey[];
  table: TableRow[]; // Tabelle aus genau diesen Spielen
  asOf?: string; // Stichtag (YYYY-MM-DD) für die Zeitgewichtung; sonst ungewichtet
}

/** Auf konkrete Daten trainiertes Modell → sagt einzelne Paarungen vorher. */
export interface FittedModel {
  predict(home: TeamKey, away: TeamKey): Outcome1x2;
}

/** Austauschbares Prognosemodell (der „Adapter"). */
export interface PredictionModel {
  key: string; // stabile ID, z.B. "adj-negbinom"
  label: string; // menschenlesbar, z.B. "Gegner-adj. NegBinom"
  baseline?: boolean; // true = triviale Messlatte, kein echtes Modell
  /** Ein-Satz-Beschreibung fürs UI ("Wie wird die Gewinnchance berechnet?"). Quelle der Wahrheit:
   *  das ausgelieferte Modell liefert den Text; ein Test erzwingt, dass template.html ihn trägt. */
  blurb: string;
  fit(ctx: FitContext): FittedModel;
}
