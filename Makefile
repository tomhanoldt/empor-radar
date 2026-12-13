#!make
SHELL=/bin/bash
TOPDIR=$(PWD)

# Pinned images (tag + digest) - kept in sync with docker-compose.yml. No Python.
BUN_IMAGE := oven/bun@sha256:d888c0ae6c86d7866ff10c5aafdd9077b36aee6455b33dd270fb93c0dd5cef6f
PW_IMAGE := mcr.microsoft.com/playwright:v1.49.1-noble@sha256:70e367e0cbf60340a5b5fd562f6247a34eb3196efab9f88a3dd56482d9fe09d2
BIOME_VERSION := 1.9.4
ARTIFACT := https://claude.ai/artifact/RPGqwngFbJAqTEdjqN5Qvc
PREVIEW_PORT ?= 8137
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

# TS/Bun scraper: fussball.de (fresh results) + fupa -> patch src/template.html
scrape-ts:
	docker compose run --rm scrape-ts

# Fetch club crests from fupa into the store (public/logos) once - only the missing ones.
# New club / changed crest: run once (ARGS=--force refetches all), then commit.
import-logos:
	docker compose run --rm import-logos bun run src/scraper/cli/import-logos.ts $(ARGS)

# Build dist/index.html from src/template.html + districts.json (no network)
build:
	docker compose run --rm build

# Validate public/data.json against the shared zod contract + cross-checks (deploy gate, no network)
validate-data:
	docker compose run --rm validate-data

# Typecheck TypeScript: the Bun scraper (tsconfig.json) + the browser client (tsconfig.client.json)
typecheck:
	$(BUN) bunx tsc --noEmit
	$(BUN) bunx tsc --noEmit -p tsconfig.client.json

# Unit tests (built-in bun test runner, no dependency, no network)
test:
	$(BUN) bun test src/scraper

# Linter (Biome) - ephemeral via pinned bunx, no committed dependency
lint:
	$(BUN) bunx @biomejs/biome@$(BIOME_VERSION) lint src

# Full check before publishing: scraper lint/types/tests/build + SvelteKit app lint/svelte-check/tests/build.
# NOTE: app-build and the legacy build both write dist/ (the SvelteKit build runs last and wins).
check: lint typecheck test build app-lint app-test app-build

# Backtest the prediction models. All models, or a selection: make backtest ARGS=adj-negbinom
backtest:
	$(BUN) bun run src/scraper/cli/backtest.ts $(ARGS)

# E2E tests (Playwright) against dist/index.html - browsers in the image, nothing on the host.
e2e: build
	docker run --rm --ipc=host -v "$(TOPDIR)":/work -w /work $(PW_IMAGE) npx playwright test $(ARGS)

# Weekly maintenance: scrape (TS) and then build
update: scrape-ts build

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
	docker run --rm --ipc=host -v "$(TOPDIR)":/work -w /work $(PW_IMAGE) npx playwright test -c playwright.app.config.ts $(ARGS)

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

##@ Preview & publish

# Serve dist/index.html locally (Bun server via compose, port 8137, Ctrl+C to stop)
preview:
	@echo "Preview: http://127.0.0.1:8137/index.html  (Ctrl+C to stop)"
	docker compose run --rm --service-ports preview

# Note: publishing goes through the claude.ai UI, not through make
publish:
	@echo "Publish: republish dist/index.html to the same URL via the claude.ai artifact UI."
	@echo "Artifact: $(ARTIFACT)"

##@ Maintenance

# Pre-pull the pinned images
pull:
	docker pull $(BUN_IMAGE)
	docker pull $(PW_IMAGE)

# Stop and remove running compose containers (e.g. the preview)
clean:
	-@docker compose rm -sf 2>/dev/null || true
