#!make
SHELL=/bin/bash
TOPDIR=$(PWD)

# Gepinntes Image (Tag + Digest) – deckungsgleich mit docker-compose.yml.
PY_IMAGE := python:3.12.7-slim-bookworm@sha256:60d9996b6a8a3689d36db740b49f4327be3be09a21122bd02fb8895abb38b50d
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

# fupa scrapen -> results/table/scores/logos + D1-Block in build.py patchen
scrape:
	docker compose run --rm scrape

# index.html aus build.py + districts.json bauen (ohne Netz)
build:
	docker compose run --rm build

# Wöchentliche Pflege: scrapen und danach bauen
update: scrape build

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

# Gepinntes Python-Image vorab ziehen
pull:
	docker pull $(PY_IMAGE)

# Laufenden Vorschau-Container stoppen (falls vorhanden)
clean:
	-@docker rm -f empor-preview 2>/dev/null || true
