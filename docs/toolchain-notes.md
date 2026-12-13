# Track B toolchain notes (researched 2026-10-11)

Guidance for the Track B subagent. Treat version numbers as "resolve the current stable from the
registry" — do NOT hardcode guessed versions. Prefer the official scaffolder, which pulls correct
current versions and wires most of this automatically.

## Scaffold

- Use the official Svelte CLI **`sv create`** (run via Docker/Bun: `bunx sv create`), non-interactive
  where possible, into `app/`. Select: **TypeScript**, **ESLint**, **Prettier**, **Tailwind CSS**.
  This yields Svelte 5 + SvelteKit 2 with correct current versions.
- Stack target: **Svelte 5 (runes)** + **SvelteKit 2** (not "3"; SvelteKit 2.x + Svelte 5 is the
  known-good pair).

## Static / SPA output

- `@sveltejs/adapter-static`. Configure SPA mode: `export const prerender = true;` and
  `export const ssr = false;` in the root layout; set a `fallback` (e.g. `index.html`) in the
  adapter so client-side data fetching works. Output dir = **`dist/`** (per decision B1).
- Data (`data.json`, `districts.json`) and assets (`logos/`, fonts) are **fetched at runtime**, never
  imported at build time — the prerendered shell must stay byte-identical across data refreshes.

## Tailwind v4

- Install `tailwindcss` + `@tailwindcss/vite`; add the `tailwindcss()` plugin to `vite.config.ts`
  alongside `sveltekit()`. **No PostCSS config, no `tailwind.config.js`.** Put `@import "tailwindcss";`
  in `src/app.css`. Port the existing light/dark CSS-variable theme tokens (from `src/template.html`
  `:root` / `prefers-color-scheme` / `[data-theme]`) into `app.css`.

## Svelte Query

- `@tanstack/svelte-query` v5. Put `<QueryClientProvider>` near the root (in `+layout.svelte`).
- **Wrap options in a function** for Svelte 5 reactivity:
  `createQuery(() => ({ queryKey: ['data'], queryFn, refetchInterval: 15*60_000, refetchOnWindowFocus: true }))`.
- `queryFn` fetches `/data.json` and **parses it through the zod `DataFile` schema** from
  `schema/data-contract.ts` (Track A). A parse error becomes a query error; the last-good cache stays
  shown.

## Self-hosted fonts (DSGVO — hard requirement)

- `@fontsource/inter` (weights 400/500/600/700) + `@fontsource/space-grotesk` (500/600/700), imported
  in code so Vite bundles the woff2 locally. **No `fonts.googleapis.com` / `fonts.gstatic.com` link,
  no preconnect.** Verify the built `dist/` makes zero external font requests.

## Validation stack (maximal, zero warnings)

- ESLint **flat config** (`eslint.config.js`): `typescript-eslint` type-aware
  (`parserOptions.projectService: true`) + `eslint-plugin-svelte` (`flat/recommended` + `flat/prettier`).
- **Prettier** with `prettier-plugin-svelte` + `prettier-plugin-tailwindcss`.
- **`svelte-check`** for Svelte/TS diagnostics.
- Strict `tsconfig` (`strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`).
- Biome stays on `src/scraper/` only; ESLint owns `app/`.

## Docker / Makefile

- Everything runs through the pinned Bun image (reuse the digest already in `docker-compose.yml` /
  `Makefile`); no host installs. Add compose services + Makefile targets: `app-dev`, `app-build`
  (→ `dist/`), `app-preview`, plus wiring into `lint` / `format` / `check`. `app-build` needs no
  network; `sv create` / `bun install` need network (use the networked service like `scrape-ts`).

## Proof-of-pipeline (B's acceptance)

- A minimal shell that: loads `public/data.json` via Svelte Query (zod-parsed), reads
  `public/districts.json`, renders *something real* (e.g. the league switcher + a bare standings or
  schedule list) to prove the end-to-end data path. Full views are Track C.
- `make app-build` produces a self-contained `dist/` with **no external requests**; lint/format/
  svelte-check pass clean.
