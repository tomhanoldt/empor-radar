# Empor Radar — SV Empor Berlin · D-Juniorinnen

[![CI](https://github.com/tomhanoldt/empor-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/tomhanoldt/empor-radar/actions/workflows/ci.yml)

A single-page, shareable web app for the girls' D-youth teams of **SV Empor Berlin** — schedule,
a self-drawn map of the venues, the table, and opponent-adjusted match predictions. Holds **both**
teams, **D I** (Landesliga St. 1) and **D II** (Bezirksliga St. 1), switchable in the title.
Season 2026/27. UI language: German.

**Live:** published as a Claude artifact →
<https://claude.ai/artifact/RPGqwngFbJAqTEdjqN5Qvc>

## What it does

- **Spielplan** — Empor's full schedule with a live countdown and the per-match venue.
- **Karte** — a self-drawn inline-SVG map of all venues (no external tiles; CSP-safe).
- **Tabelle** — the standings, computed in the browser, with a discreet warning if they don't
  match the official fussball.de table.
- **Ligaspiele** — every league game with a forecast for any pairing (also opponent-vs-opponent),
  a live marker, kickoff times in the viewer's timezone, and a fuzzy team search.

Everything ships in one self-contained file: the artifact runs under a strict CSP (no external
scripts/images/fetch), so data, club crests and the map are embedded and the prediction model runs
as vanilla JS in the browser.

## Develop (Docker-first — nothing installed on the host)

    make update       # scrape (fussball.de + fupa) + build dist/index.html
    make preview      # serve dist/index.html at http://127.0.0.1:8137
    make check        # lint + typecheck + test + build (run before publishing)
    make e2e          # Playwright browser tests against the built dist/index.html
    make import-logos # fetch missing club crests into public/logos (occasional)
    make help         # all targets

Every task runs in a **pinned** Bun image (tag + digest); there is **no Python** and one
`package.json` for the whole repo. Publishing goes to the same Claude artifact URL by hand
(the only manual step — the CSP blocks a server-hosted `data.json`).

## Layout

`src/template.html` (page shell + data block) and `src/client/` (the TypeScript client, transpiled +
inlined at build) are the **editable sources** (never hand-edit the build output `dist/index.html`).
The scraper lives under `src/scraper/` (`cli/`, `pipeline/`, `adapters/`, `io/`, `models/`);
its config is `scraper.config.json` at the repo root.

## Documentation (`docs/`)

- [architecture.md](docs/architecture.md) — pipeline, repo layout, toolchain, commands, quality gates
- [scraper.md](docs/scraper.md) — data sources, crest store, config, data-integrity guards
- [data-model.md](docs/data-model.md) — the injected league object + markers
- [frontend.md](docs/frontend.md) — the TypeScript client (`src/client/`), transpile+inline, views, standings, map, design
- [prediction-model.md](docs/prediction-model.md) — the NegBinom model, parity test, backtest
- [TODO.md](docs/TODO.md) — open work

The full contributor guide is [CLAUDE.md](CLAUDE.md).
