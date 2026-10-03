# Prediction model

The shipped model runs **client-side** in `src/client/app.ts` (`computeRatings` / `predict`),
transpiled to vanilla JS and inlined at build — the artifact CSP forbids external scripts, so any
heavy fitting must happen offline and only its results may be embedded. The same model lives as a
TypeScript adapter in
`src/scraper/models/`, and a **parity test** keeps the two byte-identical.

## What it computes

- **Negative-Binomial** score model with **opponent-adjusted** attack/defense. From all known
  individual results (`results[]` + played `matches[]`) it iteratively solves *against whom* goals
  were scored, so a 3:0 vs the top side counts more than 3:0 vs the bottom side.
- Goals are **overdispersed** (Var/Mean ≈ 2.9 — many close games *and* blowouts); NegBinom models
  that better than Poisson. The dispersion `r` is estimated from the goals by the method of moments;
  with no overdispersion it falls back to Poisson.
- Per team, the adjusted strength is blended with pure table strength by **coverage** (how many
  individual games are known). **Shrinkage** toward the league average (`pseudoGames`) keeps early
  estimates calm and sharpens as more data arrives.
- **Home advantage** is estimated from the data (fallback `homeAdvFallback`).
- `predict(home, away)` is **general** — it works for any pairing, not just Empor's games (this is
  what powers the opponent-vs-opponent forecasts in the Ligaspiele browser). "Expected result" is
  shown in home:away order.

Model knobs come from the global `modelConfig` (`pseudoGames`, `iters`, `homeAdvFallback`,
`maxGoals`), embedded per league as `config`.

## Two implementations, kept in sync

- **Shipped** (`src/client/app.ts`) — the `computeRatings` / `predict` that transpile to the vanilla
  JS the artifact runs.
- **Adapters** (`src/scraper/models/`) — each `PredictionModel` is `key` / `label` / `fit`,
  registered in `MODELS`: `adjNegBinom` (the shipped one, `SHIPPED_MODEL_KEY = "adj-negbinom"`),
  `adjPoisson`, `adjPoissonDC` (Dixon-Coles), `adjPoissonTW` (time-weighting), plus `avgPoisson` and
  `homeAlways` baselines. Each adapter carries a `blurb` (the UI's "how is the chance computed?"
  text), enforced against `src/client/app.ts` by a test.

### Parity test

`src/scraper/frontend-parity.test.ts` extracts the shipped `computeRatings` / `predict` from
`src/client/app.ts` (transpiled to JS, then brace-matched in `frontend-extract.ts`) and asserts they match the
`adj-negbinom` adapter **numerically**, so "analysed" and "shipped" can't silently drift. When you
deliberately change the shipped model, update this test to compare against the new model. A second
parity test does the same for `computeStandings` vs the TS `buildTable` (see
[frontend.md](frontend.md)).

## Backtesting

    make backtest                       # all models
    make backtest ARGS=adj-negbinom     # a subset

`src/scraper/cli/backtest.ts` walk-forward evaluates each model and reports **RPS / Brier / LogLoss**
against the baselines. NegBinom is the current winner (2026-09-28, n=32: RPS 0.231 / LogLoss 0.891,
clearly ahead of adj-Poisson 0.238 / 0.926, Dixon-Coles 0.239 / 0.935 and time-weighting 0.237 /
0.919). Dixon-Coles with the fixed ρ actually **hurts**, and a ρ-sweep showed only overfitting on
this small sample (see [TODO.md](TODO.md)). **Only port a model into `src/client/app.ts` once the
backtest confirms it over more matches**, and update the parity test in the same change.

Open model ideas (Dixon-Coles with a fitted ρ once there is more data, longer-season time-weighting,
bivariate/hierarchical) are tracked in [TODO.md](TODO.md).
