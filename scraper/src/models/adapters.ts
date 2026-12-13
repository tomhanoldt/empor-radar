// The concrete prediction models as swappable adapters + registry.
// A new model = a PredictionModel object here + an entry in MODELS. The backtest runs generically
// over the registry; the model currently shipped in the artifact (template.html) is marked by
// SHIPPED_MODEL_KEY.
//
// Extension point (TODO.md): Dixon-Coles (low-score tau + rho) and time-weighting are each another
// adapter - Dixon-Coles builds its own (non-separable) score matrix in fit(), the rest of the
// pipeline stays unchanged.
//
// NOTE: each `blurb` is a German UI string (shown in "Wie wird die Gewinnchance berechnet?"); the
// shipped model's blurb is enforced to match template.html by a test - do not translate it.

import type { PredictionModel } from "./types.ts";
import { computeRatings, decayWeights, flatRatings } from "./ratings.ts";
import { estimateR, nbPmf, poisPmf, scoreMatrix, scoreMatrixDC } from "./dists.ts";

/** Dixon-Coles low-score coupling rho - literature default, not yet fitted to our data. */
export const DC_RHO = -0.1;
/** Time-weighting: half-life of old games in days. */
export const HALF_LIFE_DAYS = 90;

/** Opponent-adjusted ratings + Poisson distribution - the base variant. */
export const adjPoisson: PredictionModel = {
  key: "adj-poisson",
  label: "Opponent-adj. Poisson",
  blurb: "Grundlage ist ein <b>Poisson-Modell</b>, wie es auch bei Sport- und Wettanalysen genutzt wird.",
  fit(ctx) {
    const R = computeRatings(ctx.cm, ctx.games, ctx.teamKeys, ctx.table);
    return { predict: (h, a) => scoreMatrix(ctx.cm, R, h, a, poisPmf) };
  },
};

/** Like adjPoisson, but Negative-Binomial (captures overdispersion; dispersion estimated from known). */
export const adjNegBinom: PredictionModel = {
  key: "adj-negbinom",
  label: "Opponent-adj. NegBinom",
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

/** Like adjPoisson, plus the Dixon-Coles low-score correction (couples 0/1-goal results). */
export const adjPoissonDC: PredictionModel = {
  key: "adj-poisson-dc",
  label: "Opponent-adj. Poisson + Dixon-Coles",
  blurb: "Grundlage ist ein <b>Poisson-Modell mit Dixon-Coles-Korrektur</b> für knappe Ergebnisse.",
  fit(ctx) {
    const R = computeRatings(ctx.cm, ctx.games, ctx.teamKeys, ctx.table);
    return { predict: (h, a) => scoreMatrixDC(ctx.cm, R, h, a, poisPmf, DC_RHO) };
  },
};

/** Like adjPoisson, but more recent games count more (exponential time-weighting). */
export const adjPoissonTW: PredictionModel = {
  key: "adj-poisson-tw",
  label: "Opponent-adj. Poisson + time-weighting",
  blurb: "Grundlage ist ein <b>zeitgewichtetes Poisson-Modell</b> – jüngere Spiele zählen mehr.",
  fit(ctx) {
    const w = ctx.asOf ? decayWeights(ctx.games, ctx.asOf, HALF_LIFE_DAYS) : undefined;
    const R = computeRatings(ctx.cm, ctx.games, ctx.teamKeys, ctx.table, w);
    return { predict: (h, a) => scoreMatrix(ctx.cm, R, h, a, poisPmf) };
  },
};

/** Baseline: flat strengths (league average) + Poisson - "does the model beat the average?" */
export const avgPoisson: PredictionModel = {
  key: "avg-poisson",
  label: "League-avg Poisson",
  baseline: true,
  blurb: "Baseline: Liga-Durchschnitt (Poisson), ohne Gegner-Adjustierung.",
  fit(ctx) {
    const R = flatRatings(ctx.cm, ctx.teamKeys, ctx.table);
    return { predict: (h, a) => scoreMatrix(ctx.cm, R, h, a, poisPmf) };
  },
};

/** Baseline: home always wins (trivial lower bound). */
export const homeAlways: PredictionModel = {
  key: "home",
  label: "Home-always",
  baseline: true,
  blurb: "Baseline: die Heimmannschaft gewinnt immer.",
  fit() {
    return { predict: () => ({ lh: 0, la: 0, pH: 1, pD: 0, pA: 0 }) };
  },
};

/** All known models (real ones first, then baselines). */
export const MODELS: PredictionModel[] = [
  adjPoisson,
  adjNegBinom,
  adjPoissonDC,
  adjPoissonTW,
  avgPoisson,
  homeAlways,
];

export const modelByKey = new Map<string, PredictionModel>(MODELS.map((m) => [m.key, m]));

/** The variant currently shipped in the artifact (template.html, vanilla JS). */
export const SHIPPED_MODEL_KEY = "adj-negbinom";
