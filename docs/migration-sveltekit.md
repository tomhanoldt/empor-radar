# Migration plan — SvelteKit + Tailwind static site on GitHub Pages

Status: **APPROVED — autonomous execution started 2026-10-11.**
Branch: `feat/sveltekit-static`. `main` keeps shipping the current single-file Claude artifact
until cutover (E-phase).

**Execution mode:** autonomous, no manual gates (user reviews afterwards). Packages run as a
**sequential subagent chain** (shared config files `package.json`/`bun.lock`/`Makefile` make true
parallelism unsafe unattended); each package is a fresh subagent on the best-fit model and builds on
the previous one's working tree. Model assignment: **Opus** = A (schema/scraper), C (view port);
**Sonnet** = B (scaffold/toolchain), D (gates/e2e), E1 (deploy workflow); **Haiku** = F (docs).

**Commits:** one commit per package (English, conventional-commits, **no `Co-Authored-By`** per
CLAUDE.md, **never pushed**). The orchestrator commits after each package's verification passes; the
user reviews locally and pushes. Pre-existing uncommitted files (`TODO.md`, `docs/TODO.md`) are the
user's and are never staged.

**Testing is mandatory (user: "mega wichtig").** Every package ships tests that pass as part of its
acceptance: scraper/schema via `bun:test` (`make test`); the SvelteKit app via Vitest +
`@testing-library/svelte`; plus the ported Playwright e2e against the built `dist/`. No package is
done until its tests are green.

Dispatch order: A → B → C1 → C2…C7 → D → E1 → F1. Phase 5 user actions (E2 repo-public/Pages
settings, E3 DNS/domain) are left for the user; everything mechanical is attempted.

This is the controlling document. Each step has a checkbox and an owning **agent role**. Phase
gates require explicit user approval. Steps in the same **parallel group** may run concurrently;
everything else is sequential.

---

## 1. Goals

1. Move from the CSP-locked single `dist/index.html` (Claude artifact) to a **static site on
   GitHub Pages** at `sv-empor-fans.tomhanoldt.info`.
2. **Self-host the fonts** (Inter, Space Grotesk). No request ever leaves the visitor's browser to
   Google. **DSGVO requirement — hard gate for go-live.**
3. **Images as files, not embedded.** Club crests served from `logos/<clubSlug>.png`; drop the
   base64 `AUTO:logos` block.
4. **Split the page**: HTML shell + external JS + external CSS + static assets, instead of one
   inlined file.
5. **Runtime data via `data.json`.** The client fetches data at runtime, so the **hourly refresh
   only rewrites `data.json`** — no HTML/JS regeneration, tiny diffs.
6. Rebuild the SPA in **SvelteKit + Tailwind** (`@sveltejs/adapter-static`), the stack we move to
   anyway.
7. **Hourly auto-update** via GitHub Actions; commit `data.json` to `main` only on change, then
   deploy.

## 2. Constraints

- **Runtime data fetch, not build-time import.** The prerendered shell must stay byte-identical
  across data refreshes. `data.json` and `districts.json` are fetched client-side (SPA mode:
  `ssr = false`, prerendered shell) via **TanStack Svelte Query** (`@tanstack/svelte-query`) —
  caching, loading/error states, and a periodic `refetchInterval` so an open page picks up the new
  `data.json` after an hourly deploy without a manual reload. Importing the data at build time is
  **forbidden** — it would force a rebuild on every scrape.
- **Maximal validation.** ESLint 9 flat config with **type-aware `typescript-eslint`** (strict +
  stylistic) and **`eslint-plugin-svelte`**, **Prettier** (`prettier-plugin-svelte` +
  `prettier-plugin-tailwindcss`), **`svelte-check`**, and a strict `tsconfig`
  (`strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`). All run in `make check` and CI and
  must pass clean (zero warnings).
- **DSGVO:** zero external requests from the deployed page. Fonts self-hosted; no Google Fonts
  `<link>`, no gstatic preconnect; no third-party CDN, analytics, or map tiles. Verified in review
  ER by inspecting the network panel of the built site.
- **Minimize visible data-source hints.** No visible "fussball.de"/"fupa" text on the page
  (neutralize link labels; `href`s may remain — decision in C7). Repo will be public.
- **Docs are English; user-facing UI strings stay German** (unchanged golden rule).
- **Docker-first / Bun.** The new Vite/SvelteKit toolchain runs inside the pinned Bun image; no
  host installs. This migration intentionally overrides the previous "no bundler / never install
  without asking / minimal deps" rule — the user authorized the SvelteKit+Tailwind stack. All new
  deps go through one `package.json` / `bun.lock`, images pinned by tag+digest.
- **No commits until the user asks. No `Co-Authored-By` trailer** in commits.

## 3. Target architecture

### 3.1 Published file layout (GitHub Pages root = custom domain)

```
/                      index.html         prerendered SPA shell (changes only on code change)
/_app/…                                   SvelteKit/Vite JS + CSS bundles (hashed)
/fonts/*.woff2                            self-hosted Inter + Space Grotesk (DSGVO)
/logos/<clubSlug>.png                     club crests as files
/districts.json                           static Berlin map geometry
/data.json             ← the ONLY file the hourly job rewrites
/CNAME                 sv-empor-fans.tomhanoldt.info
```

### 3.2 Runtime data flow

```
build (code change only) ─▶ prerender shell + bundle JS/CSS + copy fonts/logos/districts
                                               │
browser ─▶ GET /  (shell) ─▶ fetch /data.json + /districts.json ─▶ render views
                                               ▲
hourly job ─▶ scrape ─▶ write public/data.json ─▶ commit on change ─▶ deploy (replaces data.json)
```

Svelte Query owns the client fetch: `createQuery(['data'], …)` with a `refetchInterval` and
`refetchOnWindowFocus`, so a page left open refreshes itself when the hourly deploy swaps
`data.json`.

### 3.3 Repo source layout (new, on the branch)

```
app/                    SvelteKit project (svelte.config.js, vite.config.ts, src/routes, src/lib)
app/src/lib/data/       data.json loader + shared types (the data contract)
app/src/lib/components/ view components + overlays + the SVG map
public/data.json        scraper output (source of truth, committed)
public/logos/*.png      crest store (unchanged)
public/districts.json   unchanged
src/scraper/            unchanged except the OUTPUT step (writes data.json, not template patch)
```
Old `src/template.html` + `src/build.ts` + `src/client/` stay on `main` and remain on the branch
(parked) until cutover F2, so the old way keeps working.

## 4. Agent roles & how you control progress

| Role        | Agent type (dispatch)            | Does |
|-------------|----------------------------------|------|
| **Planner** | `Plan` (read-only architect)     | Designs a step's approach before code (schema, component tree, toolchain) |
| **Coder**   | `general-purpose` (worktree for parallel steps) | Implements the step on the branch |
| **Reviewer**| `/code-review` skill (+ `security-review` on deploy) | Reviews a coded step against its acceptance criteria before it is marked done |

**Status legend:** ⬜ todo · 🟡 in progress · 🔵 in review · ✅ done · ⛔ blocked

**Control model:** the user approves each **phase gate** before the next phase starts. Within a
phase, parallel-group steps may run concurrently (parallel Coder steps use isolated git worktrees
to avoid collisions). A step is ✅ only after its Reviewer step passes. Nothing is committed or
deployed without explicit user go-ahead.

---

## 5. Phases, steps & parallelization

### Parallelization at a glance

```
Phase 0  setup ................................. (sync)
Phase 1  ┌─ Track A: data + scraper ─┐  ........ A ∥ B  (two tracks in parallel)
         └─ Track B: scaffold + tools ┘
Phase 2  C0 component/data-flow design ......... (sync gate: needs A + B)
Phase 3  C1 shell ─▶ then C2∥C3∥C4∥C5∥C6 ∥C7 ... (views in parallel after shell)
Phase 4  D1→D2→D3 build + gates + e2e .......... (mostly sync)
Phase 5  E1→E2→E3→E4 go-live .................... (sync; E2/E3 are user actions)
Phase 6  F1 ∥ F2 docs + cleanup ................ (parallel, late)
```

---

### Phase 0 — Setup · (sync)

- [x] **S0.1** `Coder` — Create branch `feat/sveltekit-static` off `main`. ✅
- [x] **S0.2** `Planner` — This plan approved by user (2026-10-11). ✅ **← gate to Phase 1 open**

---

### Phase 1 — Data contract & toolchain · **Track A ∥ Track B (parallel)**

**Track A — Data + scraper** (A1→A2→A3 sequential within the track)

- [x] **A1** `Planner` — ✅ Done → `docs/data-contract.md` (zod single source of truth, types via
      `z.infer`; `data.json` = `{ generatedAt, leagues: League[] }`; logos become filenames, not
      base64; `make validate-data` spec). User-confirmed 2026-10-11.
- [x] **A2** `Coder` (Opus subagent, 2026-10-11) — ✅ Done. `schema/data-contract.ts` (zod, types
      via `z.infer`) is the single source of truth; the scraper now writes a schema-validated
      `public/data.json` (`src/scraper/pipeline/datafile.ts`) instead of patching `template.html`
      (`AUTO:leagues`/`AUTO:logos`); crests are filenames, model/geocode/adapters untouched; the
      no-partial guards fail the run; `make validate-data` + compose service added; initial
      `public/data.json` (d1, d2, 22 teams) produced offline from the committed data.
- [x] **A3** `Reviewer` — ✅ Verified: `make validate-data`, `make test` (168 pass incl. new
      schema/cross-check/real-data tests), `make typecheck` and `make lint` all green; guards covered
      by tests (empty-teams, bad shape); one shared schema (`z.infer`); no model/geocode regression.

**Track B — SvelteKit scaffold + toolchain** (B1→B2→B3 sequential within the track)

- [x] **B1** `Planner` — Toolchain design: SvelteKit + `adapter-static` (SPA: `ssr=false`,
      prerendered shell, runtime fetch), Tailwind, `@tanstack/svelte-query`, `@fontsource/inter` +
      `@fontsource/space-grotesk` (self-hosted), TypeScript, plus the validation stack: ESLint 9
      flat config + type-aware `typescript-eslint` + `eslint-plugin-svelte`, Prettier
      (`prettier-plugin-svelte`, `prettier-plugin-tailwindcss`), `svelte-check`, strict `tsconfig`.
      Decide how Biome and ESLint coexist (recommended: ESLint owns the SvelteKit app; Biome stays
      on `src/scraper/`). Define how Vite runs **inside the pinned Bun image** and the
      Makefile/compose targets (`app-dev`, `app-build`, `app-preview`, `lint`, `format`). Pick output
      dir and how `public/*` assets are served.
- [x] **B2** `Coder` — Scaffold the app, wire Tailwind + CSS-variable theming (port the light/dark
      token set), set up Svelte Query provider, self-host fonts via `@fontsource` (no external
      `<link>`), configure `adapter-static`, wire ESLint + Prettier + svelte-check, dockerize
      build+preview, add deps to the single `package.json`/`bun.lock`, pin any new image by
      tag+digest.
- [x] **B3** `Reviewer` — Review: builds reproducibly in Docker, **no external font/CDN requests**
      (DSGVO), static output is a self-contained shell, theming tokens match, lint/format/svelte-check
      pass clean (zero warnings).
      ✅ Done (Track B, 2026-10-11): SvelteKit 2/Svelte 5 + adapter-static SPA (`fallback: 404.html`) -> `dist/`; repo-root `public/` is `kit.files.assets` (served in dev, copied on build); Bun workspace `app` with one root `bun.lock`.
      ✅ Done: `app/` scaffold, Tailwind v4 + ported theme tokens, self-hosted fontsource fonts, `@tanstack/svelte-query` v6 (function-options API) + zod-validated `/data.json` + `/districts.json`, ESLint9/Prettier/svelte-check, Vitest + testing-library, compose services + `make app-*` wired into `make check`.
      ✅ Verified: `make app-build` network-free, no googleapis/gstatic in `dist/`, `make app-lint` (ESLint zero warnings + Prettier + svelte-check) and `make app-test` (8 tests) green; scraper `make test`/`typecheck`/`lint`/`build` unaffected.

**← gate to Phase 2:** A3 and B3 both ✅.

---

### Phase 2 — Component & data-flow design · (sync)

- [ ] **C0** `Planner` — Component tree, Svelte stores, routing, and the **runtime data-loading**
      layer: **Svelte Query** `createQuery` for `/data.json` + `/districts.json` with
      `refetchInterval` + `refetchOnWindowFocus`, loading/error/empty states, league switcher state.
      Maps each old view/overlay to a Svelte component and flags the hardest ports (the self-drawn
      SVG map with pan/zoom/pinch; the prediction rendering). **← gate to Phase 3**

---

### Phase 3 — Port the view layer · shell first, then **views in parallel**

- [x] **C1** `Coder` — ✅ App shell done + tested: `Shell.svelte` (header + club crest with
      monogram fallback, **D I / D II league switcher**, seg tab navigation, theme toggle,
      subline/footer), `AppState` runes store (`state.svelte.ts`) shared via context, Svelte Query
      `useData`/`useDistricts` wiring with loading/error/empty states, 1 s `now` tick for live
      status + countdown. Default league `d2` (as the old app).

Parallel group (done as one coherent slice: pure-TS computation modules in `app/src/lib/model/` +
componentised views; unit + component tested):

- [x] **C2** `Coder` — ✅ **Spielplan** done + tested: `views/Spielplan.svelte` + `Spotlight.svelte`
      (next-match hero with live countdown pill), Alle/Nur-Liga filter, league + non-league rows,
      Rückrunde separator, next marker, result/forecast. Deviation: the desktop JS that matches the
      list height to the map panel and smooth-centres the selected row is not ported (CSS
      `max-height` still applies); auto-advance is driven by the 1 s tick instead of a 60 s timer.
- [x] **C3** `Coder` — ✅ **Karte** done: `views/Karte.svelte` — self-drawn SVG from `districts.json`,
      the near-Mercator projection, venue markers (next/later/past/extra + selection), legend, zoom
      buttons, and the full pan/zoom/pinch gesture set (mouse drag, 1-finger pan, 2-finger pinch,
      iOS `gesture*` events), per-league persisted pan/zoom. Projection/marker logic unit-tested;
      the venue-sheet open path is component-tested (pointer gestures themselves are not simulated).
- [x] **C4** `Coder` — ✅ **Tabelle** done + tested: `views/Tabelle.svelte` — client-side standings,
      sortable columns, points-based rank column, form pills, data-warning note.
- [x] **C5** `Coder` — ✅ **Ligaspiele** done + tested: `views/Ligaspiele.svelte` — all league games,
      day grouping, played→upcoming boundary marker + auto-scroll, fuzzy team search, live/forecast.
- [x] **C6** `Coder` — ✅ Overlays done + tested: `Overlay.svelte` (sheet stack + back/close/esc) with
      `TeamSheet`, `MatchSheet`, `VenueSheet`, `ExtraSheet` + shared blocks (OddsBig, CompareBlock,
      StrengthBlock, GamesBlock, Explain). Open/close of each is component-tested.
- [x] **C7** `Coder` — ✅ Cross-cutting done + tested: `Badge.svelte` renders `<img src="/logos/…">`
      with coloured-monogram fallback; **fussball.de scrub** — hrefs kept (decision §8), every visible
      label neutral German ("Zum Spiel" / "Zur Mannschaft"). Built JS has zero visible "fussball.de"
      text; a test asserts no visible "fussball.de"/"fupa" string in the page.
- [ ] **CR** `Reviewer` — Not run by this agent. Status: all C1–C7 implemented, `make app-lint` +
      `make app-test` (57 tests) + `make app-build` green; legacy `make test` + `make build` still
      pass. Awaiting `/code-review` + visual parity pass.

**← gate to Phase 4:** C1–C7 ✅ and CR passed.

---

### Phase 4 — Build, gates & e2e · (mostly sync)

- [ ] **D1** `Coder` — Build pipeline: Vite → static output; preview server for the built site;
      Makefile/compose targets updated (`make build` builds the SvelteKit shell + copies assets).
- [ ] **D2** `Coder` — Quality gates wired into `make check` (all must pass with zero warnings):
      ESLint (flat, type-aware) + Prettier `--check` + `svelte-check` + unit tests + build; Biome
      still on `src/scraper/`.
- [x] **D3** `Coder` — Port Playwright e2e to the new built site (served statically with runtime
      `data.json`). ✅ `make app-e2e`: `playwright.app.config.ts` + `src/e2e-app/` (12 tests, Node static server in the PW image).
- [ ] **DR** `Reviewer` — Full review; `make check` and `make e2e` green. **← gate to Phase 5**

---

### Phase 5 — Go-live (GitHub Pages + domain) · (sync; E2/E3 are user actions)

- [ ] **E1** `Coder` — `.github/workflows/deploy.yml`:
      - `push: main` and `workflow_dispatch` → `make build` → deploy `dist/` to Pages.
      - `schedule` (hourly) → `make update` (scrape → write `public/data.json`) → **`make
        validate-data`** (schema-validate `data.json`; abort run on failure, keep last-good live) →
        commit `data.json` to `main` **only on change** → build → deploy, all in one run.
      - Permissions `contents:write, pages:write, id-token:write`; concurrency group `pages`.
      - Write `CNAME` into the published output.
      - Remove the old weekly-PR `update.yml` (superseded). `ci.yml` stays.
- [ ] **E2** `User` — Repo settings: **make repo public**; Settings → Pages → Source = "GitHub
      Actions"; Settings → Actions → General → Workflow permissions = "Read and write"; confirm no
      branch protection blocks the bot commit to `main`.
- [ ] **E3** `User` — DNS at `tomhanoldt.info`: CNAME `sv-empor-fans` → `tomhanoldt.github.io.`;
      Settings → Pages → Custom domain = `sv-empor-fans.tomhanoldt.info`; after DNS check, enable
      **Enforce HTTPS**.
- [ ] **E4** `Coder`/`User` — Trigger first deploy (`workflow_dispatch`), verify the site on the
      domain, then verify a real hourly cron run updates `data.json` and redeploys.
- [ ] **ER** `Reviewer` (`security-review` + manual) — Confirm **zero external requests** in prod
      (DSGVO), site parity, no visible fussball.de text, cron works. **← gate to Phase 6 / cutover**

---

### Phase 6 — Docs & cleanup · **F1 ∥ F2 (parallel, late)**

- [ ] **F1** `Coder` — Update `CLAUDE.md`, `docs/architecture.md`, `docs/data-model.md`,
      `docs/frontend.md`, `docs/scraper.md` for the SvelteKit + `data.json` stack.
- [ ] **F2** `Coder` — After cutover: park/remove the old single-file flow (`src/template.html`,
      `src/build.ts`, `src/client/`, artifact `publish` target) and the Claude-artifact references.

---

## 6. Dependency summary

- A ∥ B (Phase 1) → C0 (Phase 2) → C1 → {C2,C3,C4,C5,C6,C7} (Phase 3) → D (Phase 4) → E (Phase 5)
  → F (Phase 6).
- F1 may start during Phase 4/5. F2 only after cutover (ER ✅).

## 7. Risks & watch-items

- **Map port (C3)** is the highest-risk view (custom SVG pan/zoom + iOS pinch). Budget extra review.
- **Prediction rendering (C4):** the NegBinom results must remain precomputed offline and arrive via
  `data.json` — no heavy math in the client.
- **GitHub bot commits** with the default `GITHUB_TOKEN` do not trigger other workflows; the hourly
  run therefore builds+deploys within the same job (no reliance on a push-trigger).
- **Scheduled workflows** are auto-disabled after 60 days of repo inactivity — the hourly
  commit-on-change keeps the repo active during the season.
- **adapter-static + runtime fetch:** ensure the shell is fully prerendered and data is fetched
  client-side, or a data refresh would force a rebuild (defeats goal 5).

## 8. Decisions (resolved 2026-10-11)

- [x] **C7:** keep the fussball.de `href`s, neutral visible label ("Zum Spiel"/"Spielinfo").
- [x] **B1:** output dir = **`dist/`**; `public/data.json` is copied into `dist/` at build and
      served from the site root.
- [x] **E1:** on an hourly data change, run **`make validate-data`** (schema validation) as the gate
      before commit + deploy — a `data.json` that fails validation aborts the run and the last-good
      site stays live, so the app can't break. (Full `ci.yml` is not required on the data commit.)
