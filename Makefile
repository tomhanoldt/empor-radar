#!make
SHELL=/bin/bash
TOPDIR=$(PWD)

# Gepinnte Images (Tag + Digest) – deckungsgleich mit docker-compose.yml. Kein Python mehr.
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
	@echo -e "$(BOLD)Empor D1/D2 Radar - Befehlsübersicht$(RESET)"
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

##@ Daten & Build (alles containerisiert, TS/Bun – kein Python)

# TS/Bun-Scraper: fussball.de (frische Ergebnisse) + fupa -> src/template.html patchen
scrape-ts:
	docker compose run --rm scrape-ts

# Vereinswappen einmalig von fupa in den Store (public/logos) holen – nur fehlende.
# Neuen Verein/geändertes Wappen: einmal ausführen (ARGS=--force lädt alle neu), dann committen.
import-logos:
	docker compose run --rm import-logos bun run src/scraper/cli/import-logos.ts $(ARGS)

# dist/index.html aus src/template.html + districts.json bauen (ohne Netz)
build:
	docker compose run --rm build

# TypeScript typechecken (tsconfig am Root, include src)
typecheck:
	$(BUN) bunx tsc --noEmit

# Unit-Tests (eingebauter bun-Test-Runner, keine Dependency, kein Netz)
test:
	$(BUN) bun test src/scraper

# Linter (Biome) – ephemer per gepinntem bunx, keine committete Dependency
lint:
	$(BUN) bunx @biomejs/biome@$(BIOME_VERSION) lint src

# Voll-Check vor dem Veröffentlichen: Lint + Typen + Tests + Build
check: lint typecheck test build

# Backtest der Prognosemodelle. Alle Modelle, oder eine Auswahl: make backtest ARGS=adj-negbinom
backtest:
	$(BUN) bun run src/scraper/cli/backtest.ts $(ARGS)

# E2E-Tests (Playwright) gegen dist/index.html – Browser im Image, nichts auf dem Host.
e2e: build
	docker run --rm --ipc=host -v "$(TOPDIR)":/work -w /work $(PW_IMAGE) npx playwright test $(ARGS)

# Wöchentliche Pflege: scrapen (TS) und danach bauen
update: scrape-ts build

# Dependencies installieren (eine package.json fürs ganze Repo)
install:
	$(BUN) bun install

##@ Vorschau & Veröffentlichen

# dist/index.html lokal servieren (Bun-Server via compose, Port 8137, Strg+C beendet)
preview:
	@echo "Vorschau: http://127.0.0.1:8137/index.html  (Strg+C beendet)"
	docker compose run --rm --service-ports preview

# Hinweis: Veröffentlichen läuft über die claude.ai-Oberfläche, nicht über make
publish:
	@echo "Veröffentlichen: dist/index.html über die claude.ai-Artifact-Oberfläche auf dieselbe URL neu publizieren."
	@echo "Artefakt: $(ARTIFACT)"

##@ Wartung

# Gepinnte Images vorab ziehen
pull:
	docker pull $(BUN_IMAGE)
	docker pull $(PW_IMAGE)

# Laufende compose-Container (z. B. Vorschau) stoppen und entfernen
clean:
	-@docker compose rm -sf 2>/dev/null || true
