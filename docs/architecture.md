# Architecture

How the whole thing fits together, from a fussball.de/fupa page to the published static site.

## The pipeline

```
fupa API + fussball.de ──scrape──▶ public/data.json ────┐
   (structure, results,          (zod-validated,        │
    venues, crests)               public/logos/)         ├─build──▶ dist/ ──deploy──▶ GitHub Pages
                                  app/ (SvelteKit) ──────┘        (static shell +     (empor-fans
                                  (Svelte components,             runtime fetch)       .tomhanoldt.info)
                                   model, Tailwind)
```

1. **Scrape** (`scraper/src/cli/main.ts`, needs network): generate every league from the two data
   sources and write validated `public/data.json` and `public/logos/` (crest files). See [scraper.md](scraper.md).
2. **Validate** (`make validate-data`): verify `public/data.json` against the zod schema in
   `schema/data-contract.ts` and cross-check references (venues, teams, logos). Required as the E1
   deploy gate; aborts if validation fails, keeping the last-good site live.
3. **Build** (`make app-build`, no network): SvelteKit + Vite transpile `app/` (Svelte components,
   TypeScript model, Tailwind CSS), prerender the static shell, bundle JS/CSS, copy assets (`data.json`,
   `logos/`, fonts, `districts.json`) → `dist/`.
4. **Deploy**: GitHub Actions (`deploy.yml`) on push to `main` or on the schedule: commit validated
   `data.json` (if changed) → run `make app-build` → GitHub Pages auto-deploys `dist/` to
   `empor-fans.tomhanoldt.info`. Fully automated.

**Runtime data fetch:** The prerendered HTML shell stays byte-identical. The SvelteKit app fetches
`/data.json` and `/districts.json` at runtime via **TanStack Svelte Query** with `refetchInterval`
and `refetchOnWindowFocus`, so an open page picks up new data from the scheduled scrape without a manual
reload.

**Editable sources:** `app/` (Svelte app), `scraper/src/` (data pipeline), `schema/data-contract.ts` 
(zod schema), `public/` (data.json, logos, districts). The built `dist/` is gitignored; never edit it.

## Repo layout

| Path | What |
| --- | --- |
| **`app/`** | **SvelteKit 2 / Svelte 5 static site** (the primary app). `src/lib/components/` (views, overlays), `src/lib/model/` (pure-TS computation), `src/lib/data/` (svelte-query loaders + zod parsing), `src/lib/state.svelte.ts` (runes store). Prerendered to `dist/` by `@sveltejs/adapter-static` (SPA: `ssr=false`, `404.html` fallback for client routing). See [frontend.md](frontend.md). |
| **`schema/`** | **`data-contract.ts`** — the zod schema that defines `data.json` (single source of truth, used by scraper + app for parsing/validation). See [data-contract.md](data-contract.md). |
| **`public/`** | **Static assets** served from the site root: `data.json` (scraper output, the ONLY file that changes on data refresh), `logos/<clubSlug>.png` (crest files), `districts.json` (Berlin map geometry). |
| `scraper/src/` | **Data pipeline** (TypeScript/Bun), in thematic folders: `cli/`, `pipeline/`, `adapters/`, `io/`, `models/`. Output: validated `public/data.json`. See [scraper.md](scraper.md). |
| `scraper/src/models/` | Switchable prediction-model adapters + backtest. See [prediction-model.md](prediction-model.md). |
| `scraper/scraper.config.json` | The scraper's config (league list + globals) — configuration, not code. |
| `scraper/geocache.json` | Persistent venue address→coords cache (committed, additive). |
| `scraper/package.json` · `scraper/tsconfig.json` · `scraper/biome.json` | The scraper workspace's own deps + TS/lint configs. |
| **`app/src/**/*.test.ts`** | Vitest + @testing-library/svelte unit/component tests (co-located). |
| **`.github/workflows/deploy.yml`** | GitHub Actions: schedule (Friday + Monday night) → scrape → `make validate-data` → commit `data.json` on change → build → Pages deploy. Also `push: main` trigger. |
| `dist/` | SvelteKit build output — static HTML + hashed JS/CSS bundles + assets (**gitignored**). Deployed to GitHub Pages. |
| `e2e/` | Self-contained Playwright suite (specs + `playwright.config.ts` + `serve.mjs`) against the built `dist/`. |
| `package.json` · `bun.lock` | Workspace root (`workspaces: ["app", "scraper"]`); each workspace carries its own deps + configs. |
| `Makefile` · `docker-compose.yml` | Task runners, all containerised via pinned Bun image. |
| `docs/` | This documentation. `AGENTS.md` (root) is the entry point. |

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

    make lint             # Biome on the scraper + e2e (the app has its own ESLint in app-lint)
    make typecheck        # tsc --noEmit: scraper (scraper/tsconfig.json); app runs its own in app-lint
    make test             # bun test (scraper) + Vitest (app) — no network
    make app-e2e          # Playwright browser tests against built dist/

### Utilities

    make import-logos     # fetch MISSING club crests from fupa into public/logos (then commit)
    make backtest         # compare prediction models (see prediction-model.md)
    make update           # scrape fresh data into public/data.json

Under the hood every target is a `docker compose run` in the pinned Bun image; `make help` lists them all.
The deploy gate (`deploy.yml`) runs `make scrape-ts` → `make validate-data` → commit on change → `make app-build` → Pages.

## Automated deployment

The schedule in `deploy.yml` (Friday and Monday night) handles the refresh: scrapes, validates, commits `data.json` on
change, and redeploys the site. **No manual steps needed for routine data updates.**

For code changes, push to `main` and the workflow auto-builds + deploys `dist/`.

Hand-editing is normally unnecessary — only a new `leagues[]` entry for a new team in 
`scraper.config.json`, a `venueNames` entry for an ugly fupa venue, or a `nameToKey` entry for 
an unmatched opponent (watch the scrape log). When a new club appears, run `make import-logos` once 
and commit the new PNGs.
