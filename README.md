# Empor Radar — SV Empor Berlin · D-Juniorinnen

[![CI](https://github.com/tomhanoldt/empor-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/tomhanoldt/empor-radar/actions/workflows/ci.yml)

A shareable web app for the girls' D-youth teams of **SV Empor Berlin** — schedule, a self-drawn map
of the venues, the table, and opponent-adjusted match predictions. Holds **both** teams, **D I**
(Landesliga St. 1) and **D II** (Bezirksliga St. 1), switchable in the title. Season 2026/27.
UI language: German. It is an **unofficial fan site**, not run by the club.

**Live:** a static site on GitHub Pages → <https://empor-fans.tomhanoldt.info>

## What it does

- **Spielplan** — Empor's full schedule with a live countdown and the per-match venue.
- **Karte** — a self-drawn inline-SVG map of all venues (no external tiles; zero external requests).
- **Tabelle** — the standings, computed in the browser from the results.
- **Ligaspiele** — every league game with a forecast for any pairing (also opponent-vs-opponent),
  a live marker, kickoff times in the viewer's timezone, and a fuzzy team search.

The scraper writes one `public/data.json` (validated against the zod contract in
`schema/data-contract.ts`); the SvelteKit app is prerendered to a static shell that fetches and
re-validates that file at runtime. So refreshing the data rewrites one file — no code regen — and the
deployed page makes **no external requests** (self-hosted fonts, no CDN/analytics/tiles).

## Develop (Docker-first — nothing installed on the host)

    make app-dev      # SvelteKit dev server (http://127.0.0.1:5173)
    make update       # scrape fresh data into public/data.json
    make validate-data# zod + referential checks on public/data.json (deploy gate)
    make check        # scraper gates + app lint/svelte-check/tests/build (run before shipping)
    make app-e2e      # Playwright browser tests against the built static site
    make import-logos # fetch missing club crests into public/logos (occasional)
    make help         # all targets

Every task runs in a **pinned** Bun image (tag + digest); there is **no Python**, and it is a Bun
workspace (`app/` + `scraper/`, each with its own `package.json`) with a single root `bun.lock`.

## Layout

The app lives in **`app/src/`** (SvelteKit / Svelte 5); the scraper in **`scraper/src/`** (`cli/`,
`pipeline/`, `adapters/`, `io/`, `models/`), with its config in `scraper/scraper.config.json`. The
zod data contract is `schema/data-contract.ts`. `dist/` is build output (gitignored) — never
hand-edit it.

## Documentation (`docs/`)

- [architecture.md](docs/architecture.md) — pipeline, repo layout, toolchain, commands, quality gates
- [data-contract.md](docs/data-contract.md) — the `data.json` zod contract (single source of truth)
- [scraper.md](docs/scraper.md) — data sources, crest store, config, data-integrity guards
- [data-model.md](docs/data-model.md) — the `data.json` shape (leagues/teams/venues)
- [frontend.md](docs/frontend.md) — the SvelteKit app (`app/src/`): data layer, views, standings, map
- [prediction-model.md](docs/prediction-model.md) — the NegBinom model, parity test, backtest
- [TODO.md](docs/TODO.md) — open work

The full contributor guide is [AGENTS.md](AGENTS.md).
