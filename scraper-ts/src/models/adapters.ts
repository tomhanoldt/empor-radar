// Die konkreten Prognosemodelle als austauschbare Adapter + Registry.
// Ein neues Modell = ein PredictionModel-Objekt hier + Eintrag in MODELS. Der Backtest läuft
// generisch über die Registry; das aktuell im Artefakt (template.html) ausgelieferte Modell ist
// per SHIPPED_MODEL_KEY markiert.
//
// Erweiterungspunkt (TODO.md WP3.2): Dixon-Coles (Low-Score-τ + rho) und Zeitgewichtung sind je
// ein weiterer Adapter – Dixon-Coles baut in fit() seine eigene (nicht separable) Score-Matrix,
// die restliche Pipeline bleibt unverändert.

import type { PredictionModel } from "./types.ts";
import { computeRatings, decayWeights, flatRatings } from "./ratings.ts";
import { estimateR, nbPmf, poisPmf, scoreMatrix, scoreMatrixDC } from "./dists.ts";

/** Dixon-Coles Low-Score-Kopplung ρ – Literatur-Default, noch nicht auf unsere Daten gefittet. */
export const DC_RHO = -0.1;
/** Zeitgewichtung: Halbwertszeit alter Spiele in Tagen. */
export const HALF_LIFE_DAYS = 90;

/** Gegner-adjustierte Ratings + Poisson-Verteilung – das aktuell ausgelieferte Modell. */
export const adjPoisson: PredictionModel = {
  key: "adj-poisson",
  label: "Gegner-adj. Poisson",
  blurb: "Grundlage ist ein <b>Poisson-Modell</b>, wie es auch bei Sport- und Wettanalysen genutzt wird.",
  fit(ctx) {
    const R = computeRatings(ctx.cm, ctx.games, ctx.teamKeys, ctx.table);
    return { predict: (h, a) => scoreMatrix(ctx.cm, R, h, a, poisPmf) };
  },
};

/** Wie adjPoisson, aber Negative-Binomial (fängt Überdispersion; Dispersion aus known geschätzt). */
export const adjNegBinom: PredictionModel = {
  key: "adj-negbinom",
  label: "Gegner-adj. NegBinom",
  blurb:
    "Grundlage ist ein <b>Negative-Binomial-Modell</b> – eine robustere Variante des Poisson-Modells, " +
    "die die starke Tor-Streuung dieser Liga (viele knappe Spiele und einzelne Kantersiege) berücksichtigt " +
    "und dadurch weniger überheblich schätzt.",
  fit(ctx) {
    const R = computeRatings(ctx.cm, ctx.games, ctx.teamKeys, ctx.table);
    const r = estimateR(ctx.games);
    const pmf = r != null ? (k: number, l: number) => nbPmf(k, l, r) : poisPmf;
    return { predict: (h, a) => scoreMatrix(ctx.cm, R, h, a, pmf) };
  },
};

/** Wie adjPoisson, plus Dixon-Coles Low-Score-Korrektur (koppelt 0/1-Tor-Ergebnisse). */
export const adjPoissonDC: PredictionModel = {
  key: "adj-poisson-dc",
  label: "Gegner-adj. Poisson + Dixon-Coles",
  blurb: "Grundlage ist ein <b>Poisson-Modell mit Dixon-Coles-Korrektur</b> für knappe Ergebnisse.",
  fit(ctx) {
    const R = computeRatings(ctx.cm, ctx.games, ctx.teamKeys, ctx.table);
    return { predict: (h, a) => scoreMatrixDC(ctx.cm, R, h, a, poisPmf, DC_RHO) };
  },
};

/** Wie adjPoisson, aber jüngere Spiele zählen mehr (exponentielle Zeitgewichtung). */
export const adjPoissonTW: PredictionModel = {
  key: "adj-poisson-tw",
  label: "Gegner-adj. Poisson + Zeitgewichtung",
  blurb: "Grundlage ist ein <b>zeitgewichtetes Poisson-Modell</b> – jüngere Spiele zählen mehr.",
  fit(ctx) {
    const w = ctx.asOf ? decayWeights(ctx.games, ctx.asOf, HALF_LIFE_DAYS) : undefined;
    const R = computeRatings(ctx.cm, ctx.games, ctx.teamKeys, ctx.table, w);
    return { predict: (h, a) => scoreMatrix(ctx.cm, R, h, a, poisPmf) };
  },
};

/** Baseline: flache Stärken (Ligaschnitt) + Poisson – „schlägt das Modell den Durchschnitt?" */
export const avgPoisson: PredictionModel = {
  key: "avg-poisson",
  label: "Liga-Ø-Poisson",
  baseline: true,
  blurb: "Baseline: Liga-Durchschnitt (Poisson), ohne Gegner-Adjustierung.",
  fit(ctx) {
    const R = flatRatings(ctx.cm, ctx.teamKeys, ctx.table);
    return { predict: (h, a) => scoreMatrix(ctx.cm, R, h, a, poisPmf) };
  },
};

/** Baseline: Heim gewinnt immer (triviale Untergrenze). */
export const homeAlways: PredictionModel = {
  key: "home",
  label: "Heim-immer",
  baseline: true,
  blurb: "Baseline: die Heimmannschaft gewinnt immer.",
  fit() {
    return { predict: () => ({ lh: 0, la: 0, pH: 1, pD: 0, pA: 0 }) };
  },
};

/** Alle bekannten Modelle (echte zuerst, dann Baselines). */
export const MODELS: PredictionModel[] = [
  adjPoisson,
  adjNegBinom,
  adjPoissonDC,
  adjPoissonTW,
  avgPoisson,
  homeAlways,
];

export const modelByKey = new Map<string, PredictionModel>(MODELS.map((m) => [m.key, m]));

/** Im Artefakt (template.html, Vanilla-JS) aktuell ausgelieferte Variante. */
export const SHIPPED_MODEL_KEY = "adj-negbinom";
