# scraper-ts

Typsicherer Scraper (TypeScript/Bun) für das Empor-Radar-Artefakt. Zieht Struktur, Ergebnisse,
Spielorte, Logos und Metadaten und schreibt alle Ligen als ein JSON-Array in den `AUTO:leagues`-
Marker von `../template.html`. Läuft containerisiert (kein lokales Node/Bun nötig).

## Befehle (aus dem Repo-Root)

    make update      # scrape-ts + build  (wöchentliche Pflege)
    make scrape-ts   # nur scrapen -> patcht template.html
    make typecheck   # tsc --noEmit (strict)
    make test        # bun test (netzfrei)
    make backtest    # Modelle walk-forward vergleichen  [ARGS=adj-negbinom]
    make check       # typecheck + test + build

## Architektur

Datenquellen liegen hinter **Adaptern**, damit sie austauschbar/testbar sind:

- `adapters/fupa.ts` — `StructureAdapter`: Teams, Ergebnisse/Ansetzungen, Spielorte (Koordinaten
  aus dem Match-Detail), Logos (data:-URI), Wettbewerbs-Meta. Saubere JSON-API, Tore unobfuskiert.
- `adapters/fussball.ts` — `ScheduleAdapter`: vollständiger, frischer Empor-Spielplan. Scores sind
  per response-eigener WOFF verschleiert → `fontdecode.ts` (fontkit liest die benannten Ziffern-
  Glyphen). Reine Parser: `parseMatchplan` / `parseScore`.

`generate.ts` komponiert daraus je Liga ein `LeagueData` (fupa-Struktur + fussball-Spielplan,
Dedup je Leg `|H`/`|A`, Zukunfts-Guards). `main.ts` läuft über alle Ligen, `inject.ts` ersetzt den
Marker-Block (`markers.ts`), ein JSON-Guard (`assertInjectedValid`) verhindert kaputte Ausgaben.

### Prognosemodelle (`models/`)

Jedes Modell ist ein austauschbarer **Adapter** (`PredictionModel` = `key`/`label`/`fit`):

- `models/ratings.ts` — verteilungsunabhängige Stärken (`computeRatings`, gegner-adjustiert +
  Shrinkage; optional zeitgewichtet über `decayWeights`), `buildTable`, `flatRatings`.
- `models/dists.ts` — Verteilungen (`poisPmf`, `nbPmf`) + `scoreMatrix`/`scoreMatrixDC` (Dixon-Coles).
- `models/adapters.ts` — Registry `MODELS`: `adj-poisson` (ausgeliefert), `adj-negbinom`,
  `adj-poisson-dc`, `adj-poisson-tw` + Baselines. `SHIPPED_MODEL_KEY` markiert das im Artefakt aktive.

`backtest.ts` läuft generisch über die Registry (RPS/Brier/LogLoss/Tor-MAE vs. Baselines).
Ein neues Modell = ein Adapter + Registry-Eintrag.

## Tests (`*.test.ts`, `bun:test`)

Netzfreie Unit-Tests über die reinen Funktionen (Modell, Verteilungen, Metriken, Parser, Marker,
Config-Validierung). Der **Parity-Test** (`frontend-parity.test.ts`) extrahiert das ausgelieferte
Vanilla-JS-Modell aus `template.html` und vergleicht es mit dem TS-`adj-poisson` — so driften
„analysiert" und „ausgeliefert" nicht auseinander.

## Konventionen

- Config: `../scraper/config.json` (geteilt mit dem alten Python-Scraper), beim Laden validiert.
- Nichts installieren ohne Rückfrage; Bun-Image per Digest gepinnt.
- Das ausgelieferte Modell läuft client-seitig in Vanilla-JS (CSP): schwere Mathematik offline
  rechnen, nur Ergebnisse einbetten.
