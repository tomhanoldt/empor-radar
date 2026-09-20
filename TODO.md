# TODO – Empor-Radar: Daten-Integrität & Prognose-Modell

Lebendes Plan- und Fortschrittsdokument. Beim Abarbeiten Häkchen setzen und kurze
Notizen/Datum ergänzen, damit immer klar ist, wo wir stehen.

**Status-Legende:** ☐ offen · ◐ in Arbeit · ☑ erledigt · ✗ verworfen

---

## Kontext / Warum
Anlass: Die fupa-„Rückrunde"-Competition lieferte **Fake-Ergebnisse** (z. B. Tabellenletzter
Buchholz mit 7:2/3:8), die kurz in Tabelle & Prognose landeten (Prognose kippte 3:2 → 2:1).
Behoben durch Revert des Rückrunden-Merges. Daraus die drei Arbeitsstränge unten:
Daten **nie** verfälscht anzeigen (WP1), Prognose **messbar** gut machen (WP2), prüfen ob ein
**besseres Modell** existiert (WP3).

---

## Bereits erledigt (Daten-Integrität, Basis)
- ☑ Rückrunden-Merge revertiert – nur die konfigurierte Hinrunde wird geladen (Fake-Quelle raus).
- ☑ Unbekannte Teams (fremde clubSlugs) werden ignoriert (kein KeyError, keine Fremd-Teams).
- ☑ Guard: „gespielte" Spiele mit Anpfiff **in der Zukunft** werden verworfen (unmöglich → Fehldaten).
- ☑ Shrinkage im Modell dämpft einzelne Ausreißer.
- ☐ **Offen bleibt:** ein *plausibel aussehendes, aber falsches* fupa-Ergebnis würde durchgehen
  → dagegen hilft nur eine unabhängige Zweitquelle (**WP1**).

---

## WP1 · Cross-Source-Check (fussball.de-Tabelle als Zweitquelle) — *zuletzt*
**Ziel:** Diskrepanzen erkennen, **ohne den Build zu brechen**. Grundsatz (Nutzer):
*„Ab dem Moment einer Diskrepanz können wir der Zukunft nicht mehr trauen."* → nicht abbrechen,
sondern **markieren** und die Warnung **sichtbar** machen; bereits gebaute/bekannte Daten bleiben.

- ☐ **1.1 Machbarkeit:** Ist die fussball.de-**Tabelle** (Staffel-Ranking) im Klartext lesbar
  oder per Zufalls-WOFF verschleiert? (1 Probe; Endpoint vmtl. `ajax.staffel.ranking/-/staffel/{id}`.)
- ☐ **1.2 Config:** `staffelId` pro Liga in `config.json` (Validierungs-Anker).
- ☐ **1.3a (falls lesbar):** Vergleich in `scrape.py` – berechnete Tabelle je Team
  (Sp/G/U/V/GF/GA/Pkt) gegen fussball.de.
- ☐ **1.3b (falls verschleiert):** WOFF/Glyph-Dekodierung der Tabellen-/Score-Ziffern
  (mehr Aufwand) – nur falls 1.1 verschleiert ergibt.
- ☐ **1.4 Soft-Flag statt Abbruch:** bei Diskrepanz **kein `die()`**. Stattdessen ein
  „Vertrauens-Flag" pro Liga setzen (z. B. `meta.dataWarning` + Datum/Spieltag der Abweichung),
  Build läuft normal weiter.
- ☐ **1.5 UI-Hinweis:** wenn `meta.dataWarning` gesetzt ist, dezenter Banner/Hinweis in der App
  („Daten ab TT.MM. evtl. unstimmig – bitte prüfen"). Prognosen bleiben, aber sichtbar mit Vorbehalt.
- ☐ **1.6 Doku:** Verhalten in CLAUDE.md ergänzen.

**Deliverable:** Diskrepanz wird erkannt und **sichtbar markiert**, nichts bricht.
**Offene Frage:** fussball.de-Tabelle lesbar? (blockiert 1.3a vs 1.3b)

---

## WP2 · Prognose-Algorithmus validieren (Backtest)  ☑ (erste Version)
**Ziel:** Messen, ob das Modell wirklich gut vorhersagt (Messlatte für WP3).
Lauf: `make backtest` (TS/Bun, Docker) — Python-Version `scraper/backtest.py` bleibt als Referenz.

- ☑ **2.1 Backtest** Walk-forward, Prognose-Logik (computeRatings/predict/buildTable)
  aus `template.html` gespiegelt — jetzt **nach TypeScript portiert** (`scraper-ts/src/model.ts`
  + `scraper-ts/src/backtest.ts`, typsicher, geteilt mit dem Scraper via `model.ts`).
  Nutzt nur Spiele *früherer Spieltage* (`date < g.date`) → keine Leakage.
- ◐ **2.2 Metriken:** RPS · Log-Loss · Brier · Tor-MAE **erledigt**;
  **Kalibrierungs-Buckets fehlen noch** (bei n=12 eh nicht sinnvoll – nachziehen bei mehr Daten).
- ☑ **2.3 Baselines:** Heim-immer · Liga-Ø-Poisson. (Tabellenplatz-Regel optional später.)
- ◐ **2.4 Report:** Konsolen-Report da; optional Markdown/CSV-Export.
- ☐ **2.5 Laufend:** über die Saison wiederholen.

**Deliverable:** reproduzierbarer Backtest mit Metriken + Baseline-Vergleich. ✓ (TS-Version, `make backtest`)

### Befund (TS-Port, Stand 19.09., n=12 – SEHR wenig, stark verrauscht)
| | RPS ↓ | LogLoss ↓ | Top1-Acc |
|---|---|---|---|
| Modell (Poisson) | 0.306 | 1.021 | 42 % |
| Modell (NegBinom) | **0.281** | **0.949** | 42 % |
| Heim-immer | 0.714 | 19.7 | 29 % |
| Liga-Ø-Poisson | 0.314 | 1.070 | 29 % |
- Modell schlägt „Heim-immer" klar, liegt aber nur **hauchdünn** vor dem Liga-Ø-Poisson
  → mit ~2 Spieltagen zieht Shrinkage fast alles zum Schnitt; Gegner-Adjustierung noch wenig wirksam.
- Tor-λ ~2,2 Tore/Team daneben (torreiche Blowout-Liga → evtl. Überdispersion, siehe WP3.1).
- **Fazit:** Harness funktioniert; belastbare Modell-Bewertung erst mit mehr Spielen. Baseline zum Schlagen steht.

---

## WP3 · Recherche: besseres mathematisches Modell
**Ziel:** Prüfen, ob ein anderes Modell für unseren Fall (Jugend, sehr wenige Spiele, torreich,
gegner-adjustiert) **messbar** besser ist. Nur übernehmen, was WP2 als besser bestätigt.

- ☑ **3.1 Datencheck:** Tore sind **stark überdispersed** — Var/Mittel = **2,93** (n=36 Tor-Werte;
  Poisson erwartet ≈1). Verteilung zweigipflig (viele knappe Spiele + Blowouts 10/11). → Poisson
  **unterschätzt die Streuung**; **Negative Binomial** ist begründet und JS-tauglich (nur andere
  PMF, Dispersion per Momentenmethode `r = μ²/(σ²−μ)`).
- ◐ **3.2 Vergleich** der Kandidaten (☑ = als Adapter implementiert & gebacktestet):
  - ☑ Aktuell: gegner-adj. Poisson + Shrinkage (`adj-poisson`, ausgeliefert)
  - ☑ **Negative Binomial** (Überdispersion) – `adj-negbinom` → **bester Kandidat**
  - ☑ **Dixon-Coles** Low-Score-Korrektur – `adj-poisson-dc` (festes ρ=−0.1) → **hilft nicht**
  - ☑ **Zeitgewichtung** – `adj-poisson-tw` (90-Tage-Halbwertszeit) → **bei kurzer Saison neutral**
  - ☐ Bivariate Poisson (Tor-Korrelation); Bayes-hierarchisch (Baio-Blangiardo, MCMC offline);
    Elo/Glicko (robust, schwächer für Score) – noch offen
- ☐ **3.3 Constraint-Entscheidung:** Prognose läuft **client-seitig in Vanilla-JS** (keine Libs).
  → schwere Fits (MCMC) **offline im Scraper** rechnen, nur fertige Ratings einbetten; im Browser
  bleibt die simple Formel. (Architektur-Entscheidung dokumentieren.)
- ☑ **3.4 Prototypen als Adapter:** `scraper-ts/src/models/` — `PredictionModel` (`key`/`label`/`fit`),
  Registry `MODELS`, generischer Backtest (`make backtest [ARGS=key,…]`). Neues Modell = ein Adapter +
  Registry-Eintrag; ausgeliefertes per `SHIPPED_MODEL_KEY`. Umgesetzt: NegBinom (`nbPmf`/`estimateR`,
  Lanczos-`lgamma`), Dixon-Coles (`scoreMatrixDC`), Zeitgewichtung (`decayWeights`, gewichtetes
  `computeRatings`). Alle mit Unit-Tests.
- ◐ **3.5 Head-to-head** (Stand 19.09., n=18 gesamt — Signal, kein Beweis):
  | Modell | RPS ↓ | LogLoss ↓ | Befund |
  |---|---|---|---|
  | **NegBinom** | **0.258** | **0.963** | **bester Kandidat** |
  | Poisson (ausgeliefert) | 0.284 | 1.084 | Referenz |
  | Poisson + Zeitgewichtung | 0.284 | 1.077 | neutral (Saison zu kurz, Gewichte ≈1) |
  | Poisson + Dixon-Coles | 0.285 | 1.097 | hilft nicht (festes ρ; torreiche Liga) |
  | Liga-Ø-Poisson (Baseline) | 0.287 | 1.034 | — |
  → **NegBinom** verbessert die Kalibrierung (Überdispersion Var/Mittel≈2.9). DC bräuchte einen
  gefitteten ρ; Zeitgewichtung wird erst über eine längere Saison relevant (dann neu messen).
- ☑ **3.6 Ausgeliefert:** **NegBinom in `template.html` eingebaut** (`nbin`/`lgammaf`/`estimateDisp`,
  Dispersion `r` aus den bekannten Toren; ohne Überdispersion Fallback Poisson). `SHIPPED_MODEL_KEY`
  = `adj-negbinom`; der **Parity-Test** prüft Frontend == TS-`adj-negbinom` (mit überdispersem
  Datensatz, damit der NegBinom-Pfad wirklich getestet wird). **Lokal verifiziert, noch NICHT
  veröffentlicht** (wartet auf Publish nach dem Review).

**Deliverable:** ✓ NegBinom als bestes Modell begründet, gebacktestet und ausgeliefert (unpubliziert).
Nächste Kandidaten (Dixon-Coles mit gefittetem ρ, Zeitgewichtung über längere Saison) bleiben als
Adapter erhalten und werden neu gemessen, sobald mehr Spiele vorliegen.

---

## Reihenfolge / Abhängigkeiten  *(Priorität lt. Nutzer)*
1. **WP2 – Prognose validieren (Backtest)** = die Messlatte. **Jetzt zuerst.**
2. **WP3 – bessere Modelle suchen** – baut auf WP2 auf, direkt danach.
3. **WP1 – Cross-Source-Check** – zuletzt (soft, bricht nichts).

## Code-Qualität & Tests (Stand 19.09.)  ☑ laufend
- ☑ **Unit-Tests** mit dem eingebauten `bun test` (keine Dependency, netzfrei): Modell (Ratings,
  Verteilungen, Metriken, Adapter-Registry), Injektion/Marker + JSON-Guard, Font-Decode,
  fussball-Parser, fupa-Helfer, generate-Helfer, Config-Validierung. `make test` / `make check`.
- ☑ **Parity-Test**: ausgeliefertes Vanilla-JS-Modell (aus `template.html` extrahiert) == TS
  `adj-poisson` (schützt WP3.6-Portierung vor stiller Divergenz).
- ☑ **Reine Funktionen extrahiert** (testbar ohne Netz): `applyDigitMap` (fontdecode),
  `parseMatchplan`/`parseScore` (fussball), `deriveLabels`/`matchKeyByName` (generate),
  Marker-Regexe (`markers.ts`).
- ☑ **DRY**: AUTO:leagues-Marker zentral (`markers.ts`), gemeinsame `request()` in `http.ts`,
  eine `venueLink()`-Methode im Frontend für alle Orts-Links.
- ☐ **Offen**: Dixon-Coles/Zeitgewichtung als weitere Modell-Adapter (WP3.2/3.4); mehr
  Integrationstests; ggf. `fupa.ts`-Parser-Helfer extrahieren.

## Tooling-Entscheidung (offline-Analyse vs. ausgeliefertes Modell)
**Ist-Zustand:**
- Die **ausgelieferte Prognose** (`computeRatings`/`predict`) läuft **client-seitig in Vanilla-JS**
  im Artefakt – **keine Libraries** (CSP), muss so bleiben.
- **Scraper/Analyse**: auf **TypeScript/Bun umgestellt** (`scraper-ts/`, adapterbasiert: fussball.de
  frische Scores via Font-Decode + fupa Struktur/Orte/Logos/Meta). Bun-Image per Digest gepinnt.
  Python-`scraper/` bleibt als Fallback/Referenz.
- **Offline-Analyse (WP2/WP3) jetzt in TS**: `model.ts` (Modell + PMFs + Metriken) wird vom
  **Scraper und Backtest geteilt** — eine Quelle, typsicher. `make backtest` / `make typecheck`.

**Plan:**
- **Leichte Modelle (NegBinom, Dixon-Coles, Zeitgewichtung)** brauchen keine Libs → direkt in
  `model.ts`, im Backtest gemessen, dann als PMF/Formel ins `template.html` übernehmen.
- **Nur falls ein schwerer Fit (hierarchisch/MCMC) nötig wird:** offline rechnen (separates,
  per Digest gepinntes Image — dann **vorher fragen**), nur fertige **Ratings/Parameter** einbetten;
  im Browser bleibt die simple JS-Formel (CSP-safe).
- **lgamma:** JS/stdlib hat keine → Lanczos-Approximation in `model.ts` (für NegBinom-PMF).

## Randbedingungen (immer einhalten)
- Docker-first, nur Python-stdlib, keine globalen Installs ohne Rückfrage; Images per Digest gepinnt.
- Nicht committen ohne Aufforderung; kein `Co-Authored-By`-Trailer.
- `template.html` ist die Quelle; `index.html` nur per `build.py` erzeugen.
- Veröffentlichen über die claude.ai-Oberfläche auf die bestehende Artefakt-URL.
