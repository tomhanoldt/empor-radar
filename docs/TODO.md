# TODO — open work

Only what's still **open**. How things already work lives in the other `docs/` files and `CLAUDE.md`.

## Prediction model
NegBinom is shipped and is still the best on the current data (backtest 2026-09-28, n=32:
RPS 0.231 / LogLoss 0.891, clearly ahead of the rest). Re-measure over more matchdays and revisit:
- Dixon-Coles: fixed ρ=-0.1 is **worse** than plain Poisson. A ρ-sweep on the NegBinom base showed
  only a monotonic, tiny gain toward the edge of the range (best at ρ=+0.1, wrong sign vs theory) —
  **overfitting on n=32, not a real signal.** Refit once there are clearly more games.
- **Time-weighting** was marginally worse than NegBinom; re-measure over a longer season.
- Bivariate Poisson (goal correlation) and hierarchical/Bayes (fit offline, embed only the ratings).
- (`make backtest [ARGS=key,…]`, adapters in `src/scraper/models/`; see [prediction-model.md](prediction-model.md).)

## Data integrity
- **Rückrunde:** re-enable in the scraper once fupa's second-half data is usable (logic is dormant).
- (Done) Cross-source table check against the fussball.de standings — see
  [scraper.md](scraper.md#data-integrity--why-the-guards-exist).

## Infrastructure
- **Static deployment** (GitHub Pages): serve `dist/` + `public/` as a static site, so refreshing
  the data no longer needs a manual artifact re-publish (blocked today only by the artifact CSP).
- Optional: generate a typed client from `src/scraper/adapters/openapi.yaml`.
