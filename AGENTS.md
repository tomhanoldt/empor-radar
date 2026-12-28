# AGENTS.md

Canonical guide for any coding agent or contributor in this repository. `CLAUDE.md` is a short
pointer to this file; keep the content here.

## What this is

A shareable web app (schedule, self-drawn map, table, opponent-adjusted predictions) for the girls'
**D-Juniorinnen** of SV Empor Berlin. It holds **both** teams — **D I** (Landesliga St. 1) and **D II**
(Bezirksliga St. 1), switchable in the title, plus **Heimspiele**: all club teams' matches at the home
ground (next 14 days, plus last week's results). Season 2026/27. Audience: players, coaches, parents.
It is an **unofficial fan site**, not run by the club. **UI language is German** — keep all
user-facing strings German.

It ships as a **static SvelteKit site on GitHub Pages** at **empor-fans.tomhanoldt.info**. (It began
as a single-file Claude artifact; that legacy flow was removed at cutover.)

## Golden rules (do not violate)

- **Code and docs are always English; user-facing UI strings stay German.** Comments, identifiers,
  logs, commit messages and everything in `docs/` are English; the strings the audience sees in the
  app (`app/src/**`) stay German. See the language policy below.
- **Docker-first, all TypeScript/Bun — no Python.** A **Bun workspace** (`workspaces: ["app",
  "scraper"]`): a thin root `package.json` + `app/package.json` + `scraper/package.json`, one root
  `bun.lock`. Each workspace carries its own deps and configs. The SvelteKit app uses Vite (a bundler — the
  authorized exception to the old "no bundler" rule). One pinned Bun image (+ pinned Playwright
  image). **Never install anything without asking.** Pin images by **tag + digest**.
- **Single source of truth for data is the zod contract** `schema/data-contract.ts`; the scraper
  emits `public/data.json` against it and the app parses it against it. Change the contract there,
  not in two places.
- **What you edit:** the app lives in **`app/src/**`** (SvelteKit/Svelte 5). The scraper lives in
  **`scraper/src/**`**. Data is **`public/data.json`** (scraper output). **Never hand-edit `dist/`**
  — it is build output (gitignored).
- **No external requests from the deployed page (DSGVO).** Fonts are self-hosted (`@fontsource`); no
  Google Fonts, no third-party CDN/analytics/tiles. Keep it that way.
- **Do not commit until asked; never push without asking. No `Co-Authored-By` trailer.**
- **`main` is protected — all changes land via a pull request with green CI; never push to `main`
  directly** (see [GitHub workflow](#github-workflow) below).
- **Minimize visible data-source hints:** no visible "fussball.de"/"fupa" text on the page (hrefs
  may point there; labels stay neutral German).

## Language policy (always)

- **Code and documentation are always in English** — comments, identifiers, commit messages,
  log/console output, config comments, Makefile/CI comments, and everything under `docs/`,
  `README.md`, this file and `CLAUDE.md`.
- **User-facing UI strings stay German.** Every string the end user sees in `app/src/**` (section
  titles, labels, buttons, tooltips, notes) must remain German. Do **not** translate the UI.
- In short: developers read English, the audience reads German. When you touch a German comment,
  translate it to English; when you touch a German UI string, keep it German.

## GitHub workflow

- **`main` is protected: every change lands via a pull request with green CI.** Never push to `main`
  directly. Branch off `main` → push the branch → open a PR → wait for CI → merge once it is green.
  **Only green commits reach `main`.** (Solo repo: no second approver is required, but the green-CI
  gate is.)
- **Required checks (the merge gate):** `.github/workflows/ci.yml` — `make check` (scraper
  lint/typecheck/test + app lint/svelte-check/test/build) and `make app-e2e` (Playwright). A PR
  cannot merge until both are green.
- **Security scanning (advisory, not a merge gate):** `.github/workflows/security.yml` runs
  `bun audit` + Trivy config/secret scans (SARIF → the repo's Security tab) on push/PR and weekly;
  Dependabot (`.github/dependabot.yml`) watches the Bun workspace + GitHub Actions. Run the
  dependency audit locally with `make audit`. **Patch/minor Dependabot PRs auto-merge** once CI is
  green (`.github/workflows/dependabot-auto-merge.yml`); **major bumps stay manual** (they tend to
  need code changes).
- **The scheduled data refresh goes through a PR too:** on the schedule (Friday and Monday night)
  `.github/workflows/deploy.yml` scrapes + schema-validates fresh data, then opens an **auto-merged
  PR** with `public/data.json` + `scraper/geocache.json`. It authenticates with the `BOT_TOKEN`
  secret (a fine-grained PAT) so the PR triggers the required CI checks — the default `GITHUB_TOKEN`
  would not — and the PR merges itself once green. The merge to `main` then fires the normal
  push-triggered build + deploy. So nothing bypasses `main`'s protection, not even the bot.

## How it works (the short version)

    fupa + fussball.de ──scrape──▶ public/data.json ──(zod-validated)──┐
                                                                       │ fetched at runtime
    app/src/** ──vite/adapter-static build──▶ dist/ (shell + assets) ──┴──▶ GitHub Pages
                                                                              (empor-fans.tomhanoldt.info)

- **Scrape** writes `public/data.json` (`{ generatedAt, leagues[], homeGames? }`), validated by the zod contract.
  Runs in Docker, no Claude. Club crests are files in `public/logos/<clubSlug>.png`.
- **Build** (`make app-build`) compiles the SvelteKit SPA to `dist/` (prerendered shell, `ssr=false`,
  `404.html` fallback), self-hosted fonts bundled, `public/` assets copied in. No network.
- **Runtime:** the app fetches `/data.json` (+ `/districts.json`) via TanStack svelte-query and parses
  it through the zod schema; a data refresh therefore only rewrites `data.json` — no code regen.
- **Deploy** (`.github/workflows/deploy.yml`): push/dispatch builds + deploys; on the schedule it
  scrapes → `make validate-data` (gate) → commits `data.json` on change → builds → Pages deploy.

## Commands (all containerised — `make help` lists them)

    make app-dev      # SvelteKit dev server
    make app-build    # build the static site to dist/
    make app-preview  # serve the built dist/ locally
    make app-test     # Vitest unit + component tests (app)
    make app-lint     # prettier --check + eslint + svelte-check (app)
    make app-e2e      # Playwright e2e against the built site
    make validate-data# zod + referential checks on public/data.json (deploy gate)
    make update       # scrape fresh data into public/data.json
    make import-logos # fetch MISSING club crests into public/logos (occasional, then commit)
    make backtest     # evaluate the prediction models (ARGS=key,… for a subset)
    make check        # scraper gates (lint/typecheck/test) + app gates + app build (run before shipping)

**Maintenance:** `make update` → `make validate-data` → `make check` → review the diff → push (Pages
deploys). Hand-editing is usually just a new `leagues[]` entry, a `venueNames`/`nameToKey` fix, or a
`manualGames` entry in `scraper.config.json`; run `make import-logos` once when a new club appears.

## Documentation (`docs/`)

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
- **[prediction-model.md](docs/prediction-model.md)** — the NegBinom model, the adapters and the
  backtest.
- **[TODO.md](docs/TODO.md)** — open work.

## Layout at a glance

Two workspaces, each self-contained, mirroring each other:

- **`app/`** — SvelteKit SPA: `src/lib/{data,model,components,styles}`, `src/routes/`, plus its own
  `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, …
- **`scraper/`** — the scraper: `src/` (`cli/` `pipeline/` `adapters/` `io/` `models/`), plus its own
  `package.json`, `tsconfig.json`, `biome.json`, `scraper.config.json` (league list + globals) and
  `geocache.json` (persistent venue address→coords cache; additive, never hand-edit/prune). The
  scraper runs with the **repo root as cwd**, so it reads `scraper/scraper.config.json` and writes
  the shared `public/`.

Shared / root: `schema/` (`data-contract.ts`, the zod contract, imported by both) · `public/`
(`data.json`, `districts.json`, `logos/` crest store — scraper output + app assets) · `e2e/`
(self-contained Playwright suite: specs + `playwright.config.ts` + a tiny static server) · Bun
workspace root `package.json` + one `bun.lock`
(`workspaces: ["app", "scraper"]`) · `Makefile` / `docker-compose.yml` · `.github/workflows/`
(`ci.yml`, `deploy.yml`) · `docs/`.
