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

## WP2 · Prognose-Algorithmus validieren (Backtest)  ◐ IN ARBEIT
**Ziel:** Messen, ob das Modell wirklich gut vorhersagt (Messlatte für WP3).
Lauf: `docker compose run --rm scrape python3 scraper/backtest.py`

- ☑ **2.1 `scraper/backtest.py`** (stdlib, Docker): Walk-forward, Prognose-Logik
  (computeRatings/predict/build_table) 1:1 aus `template.html` nach Python gespiegelt.
  Nutzt nur Spiele *früherer Spieltage* (`date < g.date`) → keine Leakage.
- ◐ **2.2 Metriken:** RPS · Log-Loss · Brier · Tor-MAE/RMSE **erledigt**;
  **Kalibrierungs-Buckets fehlen noch** (bei n=12 eh nicht sinnvoll – nachziehen bei mehr Daten).
- ☑ **2.3 Baselines:** Heim-immer · Liga-Ø-Poisson. (Tabellenplatz-Regel optional später.)
- ◐ **2.4 Report:** Konsolen-Report da; optional Markdown/CSV-Export.
- ☐ **2.5 Laufend:** über die Saison wiederholen.

**Deliverable:** reproduzierbarer Backtest mit Metriken + Baseline-Vergleich. ✓ (erste Version)

### Befund (Stand 18.09., n=12 – SEHR wenig, stark verrauscht)
| | RPS ↓ | LogLoss ↓ | Top1-Acc |
|---|---|---|---|
| Modell | 0.306 | 1.021 | 42 % |
| Heim-immer | 0.714 | 19.7 | 33 % |
| Liga-Ø-Poisson | 0.314 | 1.070 | 35 % |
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
- ☐ **3.2 Schriftlicher Vergleich** der Kandidaten:
  - Aktuell: gegner-adj. Poisson + Shrinkage
  - **Dixon-Coles** (Low-Score-Korrektur + **Zeitgewichtung**)
  - **Bayes-hierarchisch** (Baio-Blangiardo) – bester Fit bei wenig Daten (Shrinkage prinzipiell)
  - Bivariate Poisson (Tor-Korrelation)
  - **Negative Binomial** (Überdispersion)
  - Elo/Glicko (robust, aber schwächer für Score)
- ☐ **3.3 Constraint-Entscheidung:** Prognose läuft **client-seitig in Vanilla-JS** (keine Libs).
  → schwere Fits (MCMC) **offline im Scraper** rechnen, nur fertige Ratings einbetten; im Browser
  bleibt die simple Formel. (Architektur-Entscheidung dokumentieren.)
- ◐ **3.4 Prototyp:** **NegBinom im Backtest umgesetzt** (`predict_dist` + `nb_pmf` + `estimate_r`,
  Dispersion walk-forward aus `known`). Zeitgewichtung/hierarchischer Fit noch offen.
- ◐ **3.5 Head-to-head** (Stand 18.09., n=5–7 je Liga — Signal, kein Beweis):
  | Liga | Poisson RPS/LogLoss | **NegBinom** RPS/LogLoss |
  |---|---|---|
  | D1 | 0.291 / 1.011 | 0.291 / 1.011 (gleich – früh zu wenig Daten → Poisson-Fallback) |
  | D2 | 0.327 / 1.036 | **0.267 / 0.862** (deutlich besser) |
  → NegBinom verbessert die Kalibrierung dort, wo Überdispersion sichtbar ist. **Führender Kandidat.**
- ☐ **3.6 Ship-Entscheidung:** NegBinom in `template.html` (nur PMF tauschen, Dispersion aus der
  Tabelle/den Spielen schätzen) — **erst wenn über mehr Spiele bestätigt.**

**Deliverable:** begründete Modell-Empfehlung, durch Backtest gestützt. (Vorläufig: **NegBinom**.)

---

## Reihenfolge / Abhängigkeiten  *(Priorität lt. Nutzer)*
1. **WP2 – Prognose validieren (Backtest)** = die Messlatte. **Jetzt zuerst.**
2. **WP3 – bessere Modelle suchen** – baut auf WP2 auf, direkt danach.
3. **WP1 – Cross-Source-Check** – zuletzt (soft, bricht nichts).

## Tooling-Entscheidung (offline-Analyse vs. ausgeliefertes Modell)
**Ist-Zustand:**
- Die **ausgelieferte Prognose** (`computeRatings`/`predict`) läuft **client-seitig in Vanilla-JS**
  im Artefakt – **keine Libraries** (CSP), muss so bleiben.
- **Scraper/Build**: nur **Python-stdlib**, Docker, Images per Digest gepinnt.
- **Node ist NICHT installiert** (der Code-Review konnte deshalb keinen JS-Syntaxcheck machen).

**Plan (Vorschlag, Bestätigung offen):**
- **Offline-Analyse (WP2/WP3)** in **Python**: der Backtest (WP2) geht **pur stdlib** (keine Installs).
  Für schwerere Modell-Fits (WP3: NegBin-MLE, Dixon-Coles, ggf. hierarchisch) ein **separates,
  per Digest gepinntes Image mit numpy/scipy/pandas** (nur für Analyse, nicht im Build-/Scrape-Pfad).
- **Wenn ein Modell gewinnt:** Fit **offline in Python**, nur die fertigen **Ratings/Parameter**
  ins Datenmodell einbetten → im Browser bleibt die simple JS-Formel (kein Lib-Zwang, CSP-safe).
- Warum nicht JS/Node für die Analyse: Node fehlt, und der Wissenschafts-Stack (scipy) ist in
  Python deutlich produktiver für Verteilungen/Optimierung.
- **Zu klären:** OK, ein gepinntes numpy/scipy/pandas-Image zu ziehen? (Backtest läuft auch ohne.)

## Randbedingungen (immer einhalten)
- Docker-first, nur Python-stdlib, keine globalen Installs ohne Rückfrage; Images per Digest gepinnt.
- Nicht committen ohne Aufforderung; kein `Co-Authored-By`-Trailer.
- `template.html` ist die Quelle; `index.html` nur per `build.py` erzeugen.
- Veröffentlichen über die claude.ai-Oberfläche auf die bestehende Artefakt-URL.
