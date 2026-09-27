# SV Empor Berlin · D-Juniorinnen – match schedule artifact

Single-page shareable web app (schedule, self-drawn map, table, opponent-adjusted predictions) for
the girls' D-youth teams of SV Empor Berlin. Holds **both** teams — **D I** (Landesliga St. 1) and
**D II** (Bezirksliga St. 1), switchable in the title. Season 2026/27. Audience: players, coaches,
parents. **UI language is German** (keep all user-facing strings German).

Published as a Claude artifact: https://claude.ai/artifact/RPGqwngFbJAqTEdjqN5Qvc

## Golden rules (do not violate)
- **Code and docs are always English; user-facing UI strings stay German.** Comments, identifiers,
  logs, commit messages and everything in `docs/` are English; the strings the audience sees in
  `src/template.html` stay German. See [AGENTS.md](AGENTS.md).
- **Docker-first, all TypeScript/Bun — no Python.** One `package.json` for the whole repo (deps via
  the root `bun.lock`); one pinned Bun image. **Never install anything without asking.**
- Pin images by **tag + digest**.
- **`src/template.html` is the source** you edit. **Never hand-edit `dist/index.html`** — it is the
  build output (`dist/` is gitignored).
- The shipped **prediction runs client-side in vanilla JS** (strict CSP: no external scripts/images).
  Any heavy math must be computed offline and only its results embedded.
- **Do not commit** until explicitly asked. **No `Co-Authored-By` trailer.**
- Publishing goes to the **same artifact URL** (keeps the team link stable).

## How it works (the short version)

    fupa + fussball.de ──scrape──▶ src/template.html ──build──▶ dist/index.html ──publish──▶ artifact

- **Scrape** patches `src/template.html` (leagues + shared crest pool) — runs in Docker, no Claude.
- **Build** turns it into the self-contained `dist/index.html` (embeds the map; no network).
- **Publish** is the only manual step: upload `dist/index.html` to the same artifact URL.

Everything ships in one file because the artifact runs under a strict CSP (no external
scripts/images/fetch) — data, crests and the map are embedded, the model is vanilla JS.

## Commands (all containerised — `make help` lists them)

    make update       # scrape + build (the weekly refresh)
    make import-logos # fetch MISSING club crests into public/logos (occasional, then commit)
    make preview      # serve dist/index.html at http://127.0.0.1:8137
    make check        # lint + typecheck + test + build (run before publishing)
    make e2e          # Playwright browser tests against the built dist/index.html

**Weekly maintenance:** `make update` → `make check` (optionally `make e2e`) → review the diff →
publish `dist/index.html` to the same artifact URL. Hand-editing is normally unnecessary — usually
just a new `leagues[]` entry, a `venueNames` fix, or a `nameToKey` for an unmatched opponent (watch
the log); run `make import-logos` once when a new club appears.

## Documentation (`docs/`)

- **[architecture.md](docs/architecture.md)** — the pipeline, repo layout, Docker/Bun toolchain,
  commands, quality gates.
- **[scraper.md](docs/scraper.md)** — data sources (fupa + fussball.de), adapters, per-match venues,
  geocoding, the **club-crest store** + `import-logos`, config-driven leagues, data-integrity guards,
  Rückrunde.
- **[data-model.md](docs/data-model.md)** — the injected league object + shared crest pool, and the
  `AUTO:leagues` / `AUTO:logos` / `__DISTRICTS__` markers.
- **[frontend.md](docs/frontend.md)** — `src/template.html`: the four views (Spielplan, Karte,
  Tabelle, **Ligaspiele**), the client-side standings, the general match detail, the map, the design.
- **[prediction-model.md](docs/prediction-model.md)** — the NegBinom model, the two implementations
  kept in sync by the parity test, the adapters and the backtest.
- **[TODO.md](docs/TODO.md)** — open work (model research, Rückrunde, static deployment).

## Layout at a glance

`src/template.html` (editable source) · `src/build.ts` + `src/serve.ts` · `src/scraper/` (scraper —
`cli/` `pipeline/` `adapters/` `io/` `models/`) · `src/e2e/` (Playwright) · `dist/index.html` (build
output, gitignored) · `public/` (`districts.json`, `logos/` crest store) · `scraper.config.json` ·
one `package.json` / `bun.lock` / `tsconfig.json` / `biome.json` · `Makefile` / `docker-compose.yml` ·
`docs/`. Details in
[architecture.md](docs/architecture.md).
