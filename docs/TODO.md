# TODO — open work

Only what's still **open**. How things already work lives in the other `docs/` files and `CLAUDE.md`.

## Prediction model
NegBinom is shipped (best backtest candidate). Open: measure over more matchdays and try better
models (`make backtest [ARGS=key,…]`, adapters in `src/scraper/models/`). See
[prediction-model.md](prediction-model.md).
- Dixon-Coles with a **fitted ρ** (a fixed default adds nothing).
- **Time-weighting** re-measured over a longer season.
- Bivariate Poisson (goal correlation) and hierarchical/Bayes (fit offline, embed only the ratings).

## Data integrity
- **Cross-source check:** diff the computed table against the fussball.de table as a second source;
  on a discrepancy **soft-flag** (`meta.dataWarning` + date) with a discreet UI hint, rather than
  failing the build. See [scraper.md](scraper.md#data-integrity--why-the-guards-exist).
- **Rückrunde:** re-enable in the scraper once fupa's second-half data is usable (logic is dormant).

## Infrastructure
- **Static deployment** (GitHub Pages): serve `dist/` + `public/` as a static site, so refreshing
  the data no longer needs a manual artifact re-publish (blocked today only by the artifact CSP).
- Optional: generate a typed client from `src/scraper/adapters/openapi.yaml`.
