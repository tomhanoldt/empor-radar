#!make
SHELL=/bin/bash
TOPDIR=$(PWD)

# Pinned images (tag + digest) - kept in sync with docker-compose.yml. No Python.
BUN_IMAGE := oven/bun@sha256:d888c0ae6c86d7866ff10c5aafdd9077b36aee6455b33dd270fb93c0dd5cef6f
PW_IMAGE := mcr.microsoft.com/playwright:v1.49.1-noble@sha256:70e367e0cbf60340a5b5fd562f6247a34eb3196efab9f88a3dd56482d9fe09d2
BIOME_VERSION := 1.9.4
BUN := docker run --rm -v "$(TOPDIR)":/repo -w /repo $(BUN_IMAGE)

CYAN   := $(shell tput -Txterm setaf 6 2>/dev/null)
YELLOW := $(shell tput -Txterm setaf 3 2>/dev/null)
BOLD   := $(shell tput -Txterm bold 2>/dev/null)
RESET  := $(shell tput -Txterm sgr0 2>/dev/null)

.DEFAULT_GOAL := help

.PHONY: help
help:
	@echo -e "$(BOLD)Empor D1/D2 Radar - command overview$(RESET)"
	@awk ' \
		/^##@/ { printf "\n$(BOLD)$(YELLOW)%s$(RESET)\n", substr($$0, 5); next } \
		/^#/ { line = $$0; sub(/^# ?/, "", line); desc = (desc=="") ? line : desc " " line; next } \
		/^[a-zA-Z0-9_-]+:/ { \
			target = $$0; sub(/:.*/, "", target); \
			if (target !~ /^\./ && target != "help") printf "  $(CYAN)%-12s$(RESET) %s\n", target, desc; \
			desc = ""; next \
		} \
		{ desc = "" } \
	' Makefile

##@ Data & build (all containerised, TS/Bun - no Python)

# TS/Bun scraper: fussball.de (fresh results) + fupa -> write public/data.json
scrape-ts:
	docker compose run --rm scrape-ts

# Fetch club crests from fupa into the store (public/logos) once - only the missing ones.
# New club / changed crest: run once (ARGS=--force refetches all), then commit.
import-logos:
	docker compose run --rm import-logos bun run scraper/src/cli/import-logos.ts $(ARGS)

# Validate public/data.json against the shared zod contract + cross-checks (deploy gate, no network)
validate-data:
	docker compose run --rm validate-data

# Typecheck the Bun scraper (scraper/tsconfig.json)
typecheck:
	$(BUN) bunx tsc --noEmit -p scraper/tsconfig.json

# Unit tests (built-in bun test runner, no dependency, no network)
test:
	$(BUN) bun test scraper/src

# Linter (Biome) - ephemeral via pinned bunx, no committed dependency
lint:
	$(BUN) bunx @biomejs/biome@$(BIOME_VERSION) lint --config-path=scraper scraper e2e

# Full check before shipping: scraper lint/types/tests + SvelteKit app lint/svelte-check/tests/build.
check: lint typecheck test app-lint app-test app-build

# Backtest the prediction models. All models, or a selection: make backtest ARGS=adj-negbinom
backtest:
	$(BUN) bun run scraper/src/cli/backtest.ts $(ARGS)

# Weekly maintenance: scrape fresh data into public/data.json
update: scrape-ts

# Install dependencies (one package.json for the whole repo)
install:
	$(BUN) bun install

##@ SvelteKit app (app/ -> static SPA in dist/, all containerised, vite inside the pinned Bun image)

# Dev server with HMR at http://127.0.0.1:5173 (Ctrl+C to stop)
app-dev:
	docker compose run --rm --service-ports app-dev

# Production build of the static SPA -> dist/ (+ public/ data.json, districts.json, logos/). No network.
app-build:
	docker compose run --rm app-build

# E2E (Playwright, pinned image) against the built SvelteKit site in dist/ (served over HTTP by Node).
# Builds the app first (network-free); the browser run needs no external network either.
app-e2e: app-build
	docker run --rm --ipc=host -v "$(TOPDIR)":/work -w /work $(PW_IMAGE) npx playwright test -c e2e/playwright.config.ts $(ARGS)

# Serve the built dist/ at http://127.0.0.1:4173 (Ctrl+C to stop)
app-preview:
	docker compose run --rm --service-ports app-preview

# Vitest unit + component tests (jsdom + @testing-library/svelte, no network)
app-test:
	docker compose run --rm app-test

# Prettier --check + ESLint (type-aware, zero warnings) + svelte-check on app/ (no network)
app-lint:
	docker compose run --rm app-lint

# Prettier --write on app/
app-format:
	docker compose run --rm app-format

##@ Security

# Audit workspace dependencies (app + scraper) against Bun's advisory DB. Advisory only
# (mirrors the bun-audit job in .github/workflows/security.yml); does not gate `make check`.
audit:
	$(BUN) bun audit

##@ Maintenance

# Pre-pull the pinned images
pull:
	docker pull $(BUN_IMAGE)
	docker pull $(PW_IMAGE)

# Stop and remove running compose containers (e.g. the preview)
clean:
	-@docker compose rm -sf 2>/dev/null || true
