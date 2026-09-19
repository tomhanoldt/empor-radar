// Die konkreten Prognosemodelle als austauschbare Adapter + Registry.
// Ein neues Modell = ein PredictionModel-Objekt hier + Eintrag in MODELS. Der Backtest läuft
// generisch über die Registry; das aktuell im Artefakt (template.html) ausgelieferte Modell ist
// per SHIPPED_MODEL_KEY markiert.
//
// Erweiterungspunkt (TODO.md WP3.2): Dixon-Coles (Low-Score-τ + rho) und Zeitgewichtung sind je
// ein weiterer Adapter – Dixon-Coles baut in fit() seine eigene (nicht separable) Score-Matrix,
// die restliche Pipeline bleibt unverändert.

import type { PredictionModel } from "./types.ts";
import { computeRatings, flatRatings } from "./ratings.ts";
import { estimateR, nbPmf, poisPmf, scoreMatrix } from "./dists.ts";

/** Gegner-adjustierte Ratings + Poisson-Verteilung – das aktuell ausgelieferte Modell. */
export const adjPoisson: PredictionModel = {
  key: "adj-poisson",
  label: "Gegner-adj. Poisson",
  fit(ctx) {
    const R = computeRatings(ctx.cm, ctx.games, ctx.teamKeys, ctx.table);
    return { predict: (h, a) => scoreMatrix(ctx.cm, R, h, a, poisPmf) };
  },
};

/** Wie adjPoisson, aber Negative-Binomial (fängt Überdispersion; Dispersion aus known geschätzt). */
export const adjNegBinom: PredictionModel = {
  key: "adj-negbinom",
  label: "Gegner-adj. NegBinom",
  fit(ctx) {
    const R = computeRatings(ctx.cm, ctx.games, ctx.teamKeys, ctx.table);
    const r = estimateR(ctx.games);
    const pmf = r != null ? (k: number, l: number) => nbPmf(k, l, r) : poisPmf;
    return { predict: (h, a) => scoreMatrix(ctx.cm, R, h, a, pmf) };
  },
};

/** Baseline: flache Stärken (Ligaschnitt) + Poisson – „schlägt das Modell den Durchschnitt?" */
export const avgPoisson: PredictionModel = {
  key: "avg-poisson",
  label: "Liga-Ø-Poisson",
  baseline: true,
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
  fit() {
    return { predict: () => ({ lh: 0, la: 0, pH: 1, pD: 0, pA: 0 }) };
  },
};

/** Alle bekannten Modelle (echte zuerst, dann Baselines). */
export const MODELS: PredictionModel[] = [adjPoisson, adjNegBinom, avgPoisson, homeAlways];

export const modelByKey = new Map<string, PredictionModel>(MODELS.map((m) => [m.key, m]));

/** Im Artefakt (template.html, Vanilla-JS) aktuell ausgelieferte Variante. */
export const SHIPPED_MODEL_KEY = "adj-poisson";
