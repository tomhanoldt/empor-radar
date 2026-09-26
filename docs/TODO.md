# TODO – offene Arbeit

Nur was noch **offen** ist. Was schon existiert und wie es funktioniert, steht in `CLAUDE.md`.

## Prognosemodell
NegBinom ist ausgeliefert (bester Backtest-Kandidat). Offen: über mehr Spieltage nachmessen und
ggf. bessere Modelle prüfen (`make backtest [ARGS=key,…]`, Adapter in `src/scraper/models/`):
- Dixon-Coles mit **gefittetem ρ** (fester Default bringt nichts).
- **Zeitgewichtung** über eine längere Saison neu messen.
- Bivariate Poisson (Tor-Korrelation) und hierarchisch/Bayes (offline fitten, nur Ratings einbetten).

## Daten-Integrität (Cross-Source-Check)
- fussball.de-Tabelle als Zweitquelle gegen die berechnete Tabelle prüfen; bei Diskrepanz
  **soft-flaggen** (`meta.dataWarning` + Datum) statt Build-Abbruch, dazu ein dezenter UI-Hinweis.
- **Rückrunde** wieder aktivieren, sobald fupa dort brauchbare Daten liefert (Logik liegt dormant).

## Infrastruktur
- **Logos deduplizieren**: Clubs in beiden Ligen doppeln die base64-Logos je Liga → geteilter
  Pool pro Verein.
- **Statisches Deployment** (GitHub Page): `dist/` + `public/` als Static-Site ausliefern; dann nur
  noch Daten aktualisieren statt das Artefakt neu zu publishen.
