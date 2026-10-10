# Architecture

How the whole thing fits together, from a fussball.de/fupa page to the published static site.

## The pipeline

```
fupa API + fussball.de ──scrape──▶ public/data.json ────┐
   (structure, results,          (zod-validated,        │
    venues, crests)               public/logos/)         ├─build──▶ dist/ ──deploy──▶ GitHub Pages
                                  app/ (SvelteKit) ──────┘        (static shell +     (sv-empor-fans
                                  (Svelte components,             runtime fetch)       .tomhanoldt.info)
                                   model, Tailwind)
```

1. **Scrape** (`src/scraper/cli/main.ts`, needs network): generate every league from the two data
   sources and write validated `public/data.json` and `public/logos/` (crest files). See [scraper.md](scraper.md).
2. **Validate** (`make validate-data`): verify `public/data.json` against the zod schema in
   `schema/data-contract.ts` and cross-check references (venues, teams, logos). Required as the E1
   deploy gate; aborts if validation fails, keeping the last-good site live.
3. **Build** (`make app-build`, no network): SvelteKit + Vite transpile `app/` (Svelte components,
   TypeScript model, Tailwind CSS), prerender the static shell, bundle JS/CSS, copy assets (`data.json`,
   `logos/`, fonts, `districts.json`) → `dist/`.
4. **Deploy**: GitHub Actions (`deploy.yml`) on push to `main` or hourly: commit validated
   `data.json` (if changed) → run `make app-build` → GitHub Pages auto-deploys `dist/` to
   `sv-empor-fans.tomhanoldt.info`. Fully automated.

**Runtime data fetch:** The prerendered HTML shell stays byte-identical. The SvelteKit app fetches
`/data.json` and `/districts.json` at runtime via **TanStack Svelte Query** with `refetchInterval`
and `refetchOnWindowFocus`, so an open page picks up new data from the hourly cron without a manual
reload.

**Editable sources:** `app/` (Svelte app), `src/scraper/` (data pipeline), `schema/data-contract.ts` 
(zod schema), `public/` (data.json, logos, districts). The built `dist/` is gitignored; never edit it.

## Repo layout

| Path | What |
| --- | --- |
| **`app/`** | **SvelteKit 2 / Svelte 5 static site** (the primary app). `src/lib/components/` (views, overlays), `src/lib/model/` (pure-TS computation ported from old client), `src/lib/data/` (svelte-query loaders + zod parsing), `src/lib/state.svelte.ts` (runes store). Prerendered to `dist/` by `@sveltejs/adapter-static` (SPA: `ssr=false`, `404.html` fallback for client routing). See [frontend.md](frontend.md). |
| **`schema/`** | **`data-contract.ts`** — the zod schema that defines `data.json` (single source of truth, used by scraper + app for parsing/validation). See [data-contract.md](data-contract.md). |
| **`public/`** | **Static assets** served from the site root: `data.json` (hourly scraper output, the ONLY file that changes on data refresh), `logos/<clubSlug>.png` (crest files), `districts.json` (Berlin map geometry). |
| `src/scraper/` | **Data pipeline** (TypeScript/Bun), in thematic folders: `cli/`, `pipeline/`, `adapters/`, `io/`, `models/`. Output: validated `public/data.json`. See [scraper.md](scraper.md). |
| `src/scraper/models/` | Switchable prediction-model adapters + backtest. See [prediction-model.md](prediction-model.md). |
| `scraper.config.json` | The scraper's config (league list + globals) — repo root, configuration not code. |
| **`app/tests/`** | Vitest + @testing-library/svelte unit/component tests. |
| **`.github/workflows/deploy.yml`** | GitHub Actions: hourly cron → scrape → `make validate-data` → commit `data.json` on change → build → Pages deploy. Also `push: main` trigger. |
| `dist/` | SvelteKit build output — static HTML + hashed JS/CSS bundles + assets (**gitignored**). Deployed to GitHub Pages. |
| `playwright.app.config.ts` · `app/tests/e2e/` | Playwright e2e tests against the built `dist/`. |
| `package.json` · `bun.lock` | One workspace for scraper + app (includes Vite, ESLint, Prettier, Tailwind, testing deps). |
| `tsconfig.json` (scraper) · `app/tsconfig.json` (app) | TypeScript configs per workspace. |
| `biome.json` | Scraper linting (ESLint owns `app/`). |
| `Makefile` · `docker-compose.yml` | Task runners, all containerised via pinned Bun image. |
| `docs/` | This documentation. `CLAUDE.md` (root) is the entry point. |
| **Legacy (retired at cutover):** `src/template.html`, `src/build.ts`, `src/client/**`, `src/e2e/` | Old single-file Claude-artifact flow (will be removed after Pages cutover). |

## Toolchain — Docker-first, TypeScript/Bun workspace

Nothing is installed on the host. Every task runs in a **pinned** Bun image (tag + digest, kept in
sync between `Makefile` and `docker-compose.yml`); the e2e tests run in the pinned Playwright image.
There is **no Python** and **one** `package.json` (workspace) for the whole repo. The workspace 
contains both the scraper and the SvelteKit app: dependencies are resolved once via `bun.lock`, 
Vite/SvelteKit run inside the container. Never install anything without asking.

## Commands

### Data & build

    make scrape-ts        # scrape fupa/fussball.de → write public/data.json + public/logos
    make validate-data    # zod-validate public/data.json; abort if invalid (deploy gate)
    make app-build        # SvelteKit Vite → prerender + bundle + copy assets → dist/
    make app-dev          # SvelteKit dev server (HMR) at http://127.0.0.1:5173
    make app-preview      # serve the built dist/ at http://127.0.0.1:4173

### Quality gates (all run in `make check`)

    make lint             # ESLint (app + scraper), Prettier, svelte-check
    make typecheck        # tsc --noEmit: scraper (tsconfig.json) + app (app/tsconfig.json)
    make test             # bun test (scraper) + Vitest (app) — no network
    make e2e              # Playwright browser tests against built dist/

### Utilities

    make import-logos     # fetch MISSING club crests from fupa into public/logos (then commit)
    make backtest         # compare prediction models (see prediction-model.md)
    make update           # Legacy: scrape-ts + build (was the weekly refresh)
    make build            # Legacy: old single-file build (src/client → dist/index.html)

Under the hood every target is a `docker compose run` in the pinned Bun image; `make help` lists them all.
The deploy gate (`deploy.yml`) runs `make scrape-ts` → `make validate-data` → commit on change → `make app-build` → Pages.

## Automated deployment

The hourly cron in `deploy.yml` handles the refresh: scrapes, validates, commits `data.json` on change,
and redeploys the site. **No manual steps needed for routine data updates.**

For code changes, push to `main` and the workflow auto-builds + deploys `dist/`.

Hand-editing is normally unnecessary — only a new `leagues[]` entry for a new team in 
`scraper.config.json`, a `venueNames` entry for an ugly fupa venue, or a `nameToKey` entry for 
an unmatched opponent (watch the scrape log). When a new club appears, run `make import-logos` once 
and commit the new PNGs.

## Legacy: Single-file artifact (retired at cutover)

The old flow (src/template.html + src/build.ts + src/client/ → dist/index.html) still works on the
`feat/sveltekit-static` branch but will be removed after the Pages cutover. Weekly maintenance was:
`make update` + `make check` + manual publish to Claude artifact. Now fully automated on Pages.
