# SV Empor Berlin · D-Juniorinnen – match schedule site

Shareable web app (schedule, self-drawn map, table, opponent-adjusted predictions) for the girls'
D-youth teams of SV Empor Berlin. Holds **both** teams — **D I** (Landesliga St. 1) and **D II**
(Bezirksliga St. 1), switchable in the title. Season 2026/27. Audience: players, coaches, parents.
**UI language is German** (keep all user-facing strings German).

**Migration in progress (branch `feat/sveltekit-static`).** The app is moving from the single-file
Claude artifact to a **static SvelteKit site on GitHub Pages** at **sv-empor-fans.tomhanoldt.info**.
Both flows coexist on this branch until cutover; the legacy single-file flow (`src/template.html` +
`src/client/app.ts` → `dist/index.html` → artifact) still works and is retired at cutover.
Plan: [docs/migration-sveltekit.md](docs/migration-sveltekit.md). Legacy artifact:
https://claude.ai/artifact/RPGqwngFbJAqTEdjqN5Qvc

## Golden rules (do not violate)
- **Code and docs are always English; user-facing UI strings stay German.** Comments, identifiers,
  logs, commit messages and everything in `docs/` are English; the strings the audience sees in the
  app (`app/src/**`, legacy `src/template.html`) stay German. See [AGENTS.md](AGENTS.md).
- **Docker-first, all TypeScript/Bun — no Python.** A **Bun workspace**: one root `package.json` +
  `app/package.json`, a single root `bun.lock`. The SvelteKit app uses Vite (a bundler — this is the
  authorized exception to the old "no bundler" rule). One pinned Bun image (+ pinned Playwright
  image). **Never install anything without asking.** Pin images by **tag + digest**.
- **Single source of truth for data is the zod contract** `schema/data-contract.ts`; the scraper
  emits `public/data.json` against it and the app parses it against it. Change the contract there,
  not in two places.
- **What you edit:** the app lives in **`app/src/**`** (SvelteKit/Svelte 5). The scraper lives in
  **`src/scraper/**`**. Data is **`public/data.json`** (scraper output). **Never hand-edit `dist/`**
  — it is build output (gitignored).
- **No external requests from the deployed page (DSGVO).** Fonts are self-hosted (`@fontsource`); no
  Google Fonts, no third-party CDN/analytics/tiles. Keep it that way.
- **Do not commit until asked; never push without asking. No `Co-Authored-By` trailer.**
- **Minimize visible data-source hints:** no visible "fussball.de"/"fupa" text on the page (hrefs
  may point there; labels stay neutral German).

## How it works (the short version)

    fupa + fussball.de ──scrape──▶ public/data.json ──(zod-validated)──┐
                                                                       │ fetched at runtime
    app/src/** ──vite/adapter-static build──▶ dist/ (shell + assets) ──┴──▶ GitHub Pages
                                                                              (sv-empor-fans.tomhanoldt.info)

- **Scrape** writes `public/data.json` (`{ generatedAt, leagues[] }`), validated by the zod contract.
  Runs in Docker, no Claude. Club crests are files in `public/logos/<clubSlug>.png`.
- **Build** (`make app-build`) compiles the SvelteKit SPA to `dist/` (prerendered shell, `ssr=false`,
  `404.html` fallback), self-hosted fonts bundled, `public/` assets copied in. No network.
- **Runtime:** the app fetches `/data.json` (+ `/districts.json`) via TanStack svelte-query and parses
  it through the zod schema; a data refresh therefore only rewrites `data.json` — no code regen.
- **Deploy** (`.github/workflows/deploy.yml`): push/dispatch builds + deploys; hourly it scrapes →
  `make validate-data` (gate) → commits `data.json` on change → builds → Pages deploy.

Legacy (until cutover): `make build` transpiles `src/client/app.ts`, inlines it + embeds data/crests/
map into the self-contained `dist/index.html`, published to the artifact URL.

## Commands (all containerised — `make help` lists them)

    make app-dev      # SvelteKit dev server
    make app-build    # build the static site to dist/
    make app-preview  # serve the built dist/ locally
    make app-test     # Vitest unit + component tests (app)
    make app-lint     # prettier --check + eslint + svelte-check (app)
    make validate-data# zod + referential checks on public/data.json (deploy gate)
    make update       # scrape fresh data into public/data.json
    make import-logos # fetch MISSING club crests into public/logos (occasional, then commit)
    make check        # scraper gates + app gates + builds (run before shipping)
    make e2e          # Playwright e2e (see docs for the app vs legacy target)

**Maintenance:** `make update` → `make validate-data` → `make check` → review the diff → push (Pages
deploys). Hand-editing is usually just a new `leagues[]` entry, a `venueNames`/`nameToKey` fix, or a
`manualGames` entry in `scraper.config.json`; run `make import-logos` once when a new club appears.

## Documentation (`docs/`)

- **[migration-sveltekit.md](docs/migration-sveltekit.md)** — the SvelteKit/Pages migration plan,
  phases, per-package status.
- **[data-contract.md](docs/data-contract.md)** — the `data.json` zod contract (single source of truth).
- **[architecture.md](docs/architecture.md)** — pipeline, repo layout, Docker/Bun workspace, commands,
  quality gates.
- **[scraper.md](docs/scraper.md)** — data sources (fupa + fussball.de), adapters, per-match venues,
  geocoding, the club-crest store + `import-logos`, config-driven leagues, data-integrity guards,
  the `public/data.json` output + `make validate-data`, Rückrunde.
- **[data-model.md](docs/data-model.md)** — the `data.json` shape (leagues/teams/venues/…), logos as
  files, zod as source of truth.
- **[frontend.md](docs/frontend.md)** — the SvelteKit app (`app/src/`): the svelte-query data layer,
  `lib/model/` computation, the four views (Spielplan, Karte, Tabelle, Ligaspiele), the detail sheets,
  the map, Tailwind + self-hosted fonts, the build to `dist/`.
- **[prediction-model.md](docs/prediction-model.md)** — the NegBinom model, the parity test, the
  adapters and the backtest.
- **[TODO.md](docs/TODO.md)** — open work.

## Layout at a glance

`app/` (SvelteKit SPA — `src/lib/{data,model,components,styles}`, `src/routes/`) · `schema/`
(`data-contract.ts`, the zod contract) · `src/scraper/` (scraper — `cli/` `pipeline/` `adapters/`
`io/` `models/`) · `src/e2e/` (Playwright) · `public/` (`data.json`, `districts.json`, `logos/`
crest store) · `scraper.config.json` · `geocache.json` (persistent venue address→coords cache;
additive, never hand-edit/prune) · Bun workspace: root `package.json` + `app/package.json`, one
`bun.lock`; `tsconfig.json` (+ `biome.json` for the scraper, `app/eslint.config.js` for the app) ·
`Makefile` / `docker-compose.yml` · `.github/workflows/` (`ci.yml`, `deploy.yml`) · `docs/`.
**Legacy (retired at cutover):** `src/template.html`, `src/client/` (`app.ts` + `types.ts` +
`globals.d.ts`), `src/build.ts`, `src/serve.ts`, `dist/index.html`. Details in
[architecture.md](docs/architecture.md).
