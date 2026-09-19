#!make
SHELL=/bin/bash
TOPDIR=$(PWD)

# Gepinnte Images (Tag + Digest) – deckungsgleich mit docker-compose.yml.
PY_IMAGE := python:3.12.7-slim-bookworm@sha256:60d9996b6a8a3689d36db740b49f4327be3be09a21122bd02fb8895abb38b50d
BUN_IMAGE := oven/bun@sha256:d888c0ae6c86d7866ff10c5aafdd9077b36aee6455b33dd270fb93c0dd5cef6f
PW_IMAGE := mcr.microsoft.com/playwright:v1.49.1-noble@sha256:70e367e0cbf60340a5b5fd562f6247a34eb3196efab9f88a3dd56482d9fe09d2
ARTIFACT := https://claude.ai/artifact/RPGqwngFbJAqTEdjqN5Qvc
PREVIEW_PORT ?= 8137

CYAN   := $(shell tput -Txterm setaf 6 2>/dev/null)
YELLOW := $(shell tput -Txterm setaf 3 2>/dev/null)
BOLD   := $(shell tput -Txterm bold 2>/dev/null)
RESET  := $(shell tput -Txterm sgr0 2>/dev/null)

.DEFAULT_GOAL := help

.PHONY: help
help:
	@echo -e "$(BOLD)Empor D2/D1 Radar - Befehlsübersicht$(RESET)"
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

##@ Daten & Build (alles containerisiert – kein lokales Python nötig)

# TS/Bun-Scraper: fussball.de (frische Ergebnisse) + fupa -> template.html patchen
scrape-ts:
	docker compose run --rm scrape-ts

# Alter Python-Scraper (Fallback/Referenz)
scrape:
	docker compose run --rm scrape

# index.html aus template.html + districts.json bauen (ohne Netz)
build:
	docker compose run --rm build

# TypeScript typechecken
typecheck:
	docker run --rm -v "$(TOPDIR)/scraper-ts":/app -w /app $(BUN_IMAGE) bunx tsc --noEmit

# Unit-Tests (eingebauter bun-Test-Runner, keine Dependency, kein Netz).
# Repo-Root gemountet, damit der Parity-Test template.html lesen kann.
test:
	docker run --rm -v "$(TOPDIR)":/repo -w /repo/scraper-ts $(BUN_IMAGE) bun test

# Linter (Biome) – ephemer per gepinntem bunx im Bun-Image, keine committete Dependency
BIOME_VERSION := 1.9.4
lint:
	docker run --rm -v "$(TOPDIR)":/repo -w /repo $(BUN_IMAGE) bunx @biomejs/biome@$(BIOME_VERSION) lint scraper-ts/src e2e playwright.config.ts

# Voll-Check vor dem Veröffentlichen: Lint + Typen + Tests + Build
check: lint typecheck test build

# Backtest der Prognosemodelle (TS). Alle Modelle, oder eine Auswahl: make backtest ARGS=adj-negbinom
backtest:
	docker run --rm -v "$(TOPDIR)":/repo -w /repo/scraper-ts $(BUN_IMAGE) bun run src/backtest.ts $(ARGS)

# E2E-Tests (Playwright) gegen das gebaute index.html – Browser im Image, nichts auf dem Host.
e2e: build
	docker run --rm --ipc=host -v "$(TOPDIR)":/work -w /work $(PW_IMAGE) npx playwright test $(ARGS)

# Wöchentliche Pflege: scrapen (TS) und danach bauen
update: scrape-ts build

##@ Vorschau & Veröffentlichen

# index.html lokal servieren (Standard-Port 8137, Strg+C beendet)
preview:
	@echo "Vorschau: http://127.0.0.1:$(PREVIEW_PORT)/index.html  (Strg+C beendet)"
	docker run --rm --name empor-preview -p $(PREVIEW_PORT):8000 -v "$(TOPDIR)":/app:ro -w /app $(PY_IMAGE) python3 -m http.server 8000

# Hinweis: Veröffentlichen läuft über die claude.ai-Oberfläche, nicht über make
publish:
	@echo "Veröffentlichen: index.html über die claude.ai-Artifact-Oberfläche auf dieselbe URL neu publizieren."
	@echo "Artefakt: $(ARTIFACT)"

##@ Wartung

# Gepinnte Images vorab ziehen
pull:
	docker pull $(PY_IMAGE)
	docker pull $(BUN_IMAGE)

# Laufenden Vorschau-Container stoppen (falls vorhanden)
clean:
	-@docker rm -f empor-preview 2>/dev/null || true
