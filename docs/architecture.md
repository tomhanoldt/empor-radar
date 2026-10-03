# Architecture

How the whole thing fits together, from a fussball.de/fupa page to the published artifact.

## The pipeline

```
fupa API + fussball.de ──scrape──▶ src/template.html ─┐
   (structure, results,          (AUTO:leagues +        │
    venues, crests)               AUTO:logos injected)   ├─build──▶ dist/index.html ──publish──▶ Claude artifact
                                  src/client/app.ts ─────┘        (self-contained,          (same URL,
                                  (TypeScript client)              __DISTRICTS__ + __CLIENT__) team link stable)
```

1. **Scrape** (`src/scraper/cli/main.ts`, needs network): generate every league from the two data
   sources and inject them into `src/template.html` — the leagues as a JSON array in the
   `AUTO:leagues` marker, the shared crest pool in `AUTO:logos`. See [scraper.md](scraper.md).
2. **Build** (`src/build.ts`, no network): read `src/template.html`, transpile `src/client/app.ts`
   (types stripped via `Bun.Transpiler`, no bundling) into the `__CLIENT__` marker, replace
   `__DISTRICTS__` with `public/districts.json`, write the self-contained `dist/index.html`.
3. **Publish**: upload `dist/index.html` to the **same** Claude artifact URL by hand (keeps the
   team link stable). This is the only step that isn't automated.

`src/template.html` (shell + data) and `src/client/` (the TypeScript client) are the **editable
sources**; `dist/index.html` is a build output (gitignored).
Never hand-edit the built file.

## Why a single self-contained file

The app ships as a Claude artifact under a strict CSP: **no external scripts, images, or fetches**.
So everything is embedded — data as inline JSON, club crests and the map as `data:`/inline SVG,
the prediction model as vanilla JS that runs in the browser. Nothing is loaded at runtime except
the two CSP-allowed Google Fonts. This is also why a server-hosted `data.json` + `fetch` (which
would remove the manual publish step) is deferred — the artifact CSP blocks it.

## Repo layout (all code under `src/`)

| Path | What |
| --- | --- |
| `src/template.html` | **Editable source** — page shell (HTML + CSS) + the injected data block + the `__CLIENT__` marker. See [frontend.md](frontend.md). |
| `src/client/` | **Editable source** — the TypeScript client: `app.ts` (logic), `types.ts` (data shapes), `globals.d.ts` (ambient globals). Transpiled + inlined at build. See [frontend.md](frontend.md). |
| `src/build.ts` | Tiny Bun build: template + transpiled `client/app.ts` + `districts.json` → `dist/index.html`. |
| `src/serve.ts` | Bun static server for `make preview`. |
| `src/scraper/` | The scraper (TypeScript/Bun), in thematic folders: `cli/`, `pipeline/`, `adapters/`, `io/`, `models/`. See [scraper.md](scraper.md). |
| `src/scraper/models/` | Switchable prediction-model adapters + backtest. See [prediction-model.md](prediction-model.md). |
| `scraper.config.json` | The scraper's config (league list + globals) — repo root, configuration not code. |
| `src/e2e/` | Playwright browser tests against the built `dist/index.html`. |
| `dist/index.html` | Build output — the published artifact (**gitignored**). |
| `public/districts.json` | SVG-map polygons (injected at build). |
| `public/logos/` | Club-crest store, one `<clubSlug>.png` per club (committed). See [scraper.md](scraper.md#club-crests). |
| `package.json` · `bun.lock` · `tsconfig.json` (Bun scraper) · `tsconfig.client.json` (browser client) · `biome.json` | One toolchain for the whole repo. |
| `Makefile` · `docker-compose.yml` | Task runners, all containerised. |
| `docs/` | This documentation. `CLAUDE.md` (root) is the entry point. |

## Toolchain — Docker-first, all TypeScript/Bun

Nothing is installed on the host. Every task runs in a **pinned** Bun image (tag + digest, kept in
sync between `Makefile` and `docker-compose.yml`); the e2e tests run in the pinned Playwright image.
There is **no Python** and **one** `package.json` for the whole repo. Never install anything
without asking.

## Commands

    make update       # scrape-ts + build (the weekly refresh)
    make import-logos # fetch MISSING club crests into public/logos (occasional, then commit)
    make preview      # serve dist/index.html at http://127.0.0.1:8137
    make check        # lint + typecheck + test + build (run before publishing)
    make e2e          # Playwright browser tests against the built dist/index.html
    make backtest     # compare prediction models (see prediction-model.md)

Under the hood every target is a `docker compose run` or a `docker run` in the pinned image;
`make help` lists them. The quality gates:

- **`make lint`** — Biome, ephemeral pinned `bunx @biomejs/biome` (no committed dev-dep).
- **`make typecheck`** — `tsc --noEmit` twice: the Bun scraper (`tsconfig.json`) and the browser
  client (`tsconfig.client.json`, DOM lib).
- **`make test`** — built-in `bun test`, no deps, no network; includes the frontend↔TS parity test
  (extracts the model functions from the transpiled `src/client/app.ts`).
- **`make e2e`** — Playwright in the digest-pinned image; drives the built `dist/index.html` over
  `file://` (core views, team sheet, league switcher, venue popover, Ligaspiele).

## Weekly maintenance

1. `make update` — scrape + rebuild `dist/index.html`.
2. `make check` — lint + typecheck + tests + build (optionally `make e2e`).
3. Review the diff, then publish `dist/index.html` to the same artifact URL.

Hand-editing is normally unnecessary — only a new `leagues[]` entry for a new team, a `venueNames`
entry for an ugly fupa venue name, or a `nameToKey` entry for an unmatched opponent (watch the log).
When a new club appears, run `make import-logos` once and commit the new PNGs.
