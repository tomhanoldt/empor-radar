# Prediction model

The shipped model runs **in the browser** as a normal TypeScript module in the SvelteKit app —
`app/src/lib/model/prediction.ts` (`predict`) + `ratings.ts` (`computeRatings`), bundled by Vite. The
fitting is light enough to run on the client against the data in `data.json`. The same model also
lives as a TypeScript adapter in `scraper/src/models/` (used for the backtest); the two share the
same formulas (`nbPmf` / `estimateR`) and are kept in sync by hand.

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

- **Shipped** (`app/src/lib/model/prediction.ts` + `ratings.ts`) — the `predict` / `computeRatings`
  the app runs in the browser, unit-tested with Vitest (`*.test.ts` alongside).
- **Adapters** (`scraper/src/models/`) — each `PredictionModel` is `key` / `label` / `fit`,
  registered in `MODELS`: `adjNegBinom` (the shipped one, `SHIPPED_MODEL_KEY = "adj-negbinom"`),
  `adjPoisson`, `adjPoissonDC` (Dixon-Coles), `adjPoissonTW` (time-weighting), plus `avgPoisson` and
  `homeAlways` baselines. Each adapter carries a `blurb` (the UI's "wie wird die Chance berechnet?"
  text); the shipped adapter's blurb travels in `data.json` to the app.

### Keeping the two in sync

There is no longer an automated extraction-based parity test (that one belonged to the retired
single-file client). Instead, the app's model (`prediction.ts` / `ratings.ts` / `standings.ts`) has
its own Vitest unit tests, and the scraper's adapters have `scraper/src/models/adapters.test.ts`. The
`adj-negbinom` adapter and the shipped model share the same formulas, so when you change one, change
the other and run both `make app-test` and `make test`.

## Backtesting

    make backtest                       # all models
    make backtest ARGS=adj-negbinom     # a subset

`scraper/src/cli/backtest.ts` walk-forward evaluates each model and reports **RPS / Brier / LogLoss**
against the baselines. NegBinom is the current winner (2026-09-28, n=32: RPS 0.231 / LogLoss 0.891,
clearly ahead of adj-Poisson 0.238 / 0.926, Dixon-Coles 0.239 / 0.935 and time-weighting 0.237 /
0.919). Dixon-Coles with the fixed ρ actually **hurts**, and a ρ-sweep showed only overfitting on
this small sample (see [TODO.md](TODO.md)). **Only promote a model into the shipped
`app/src/lib/model/prediction.ts` once the backtest confirms it over more matches**, and mirror the
change in the `adj-negbinom` adapter in the same change.

Open model ideas (Dixon-Coles with a fitted ρ once there is more data, longer-season time-weighting,
bivariate/hierarchical) are tracked in [TODO.md](TODO.md).
