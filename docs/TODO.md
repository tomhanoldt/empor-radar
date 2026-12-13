# TODO – offene Arbeit

Nur was noch **offen** ist. Was schon existiert und wie es funktioniert, steht in `AGENTS.md`
und unter `docs/`. (Erledigt seit dem Cutover: SvelteKit-Umstellung, Tailwind, statisches Hosting
auf GitHub Pages, TypeScript/Bun-Toolchain, Rückrunde via fussball.de.)

## Mehr Ligen / Self-Service

Aktuell sind D I und D II fest in `scraper.config.json` konfiguriert. Ausbau-Idee
(contribution welcome):

- Neue Vereine/Ligen als weiterer `leagues[]`-Eintrag (ist schon config-getrieben).
- Katalog-Ansicht: „diese Ligen gibt es – welche möchtest du in deinem Switch sehen?" – jede:r
  stellt sich die eigene Auswahl zusammen.

## Prognosemodell

NegBinom ist ausgeliefert (bester Backtest-Kandidat). Offen: über mehr Spieltage nachmessen und
ggf. bessere Modelle prüfen (`make backtest [ARGS=key,…]`, Adapter in `scraper/src/models/`):

- Dixon-Coles mit **gefittetem ρ** (fester Default bringt nichts).
- **Zeitgewichtung** über eine längere Saison neu messen.
- Bivariate Poisson (Tor-Korrelation) und hierarchisch/Bayes (offline fitten, nur Ratings einbetten).
- Kalibrierungs-Buckets ergänzen (erst bei mehr Spielen aussagekräftig).

## Daten-Integrität (Cross-Source-Check)

- fussball.de-Tabelle als Zweitquelle gegen die berechnete Tabelle prüfen; bei Diskrepanz
  **soft-flaggen** (`meta.dataWarning` + Datum) statt Build-Abbruch, dazu ein dezenter UI-Hinweis.
- fupa-„rueckrunde" bleibt ausgeschlossen (unbrauchbare Daten); die echte Rückrunde kommt über
  fussball.de und wird bereits angezeigt. Fallback nur reaktivieren, falls fupa dort je brauchbare
  Daten liefert.

## Code / Tests

- Mehr Integrationstests; ggf. Parser-Helfer aus `adapters/fupa.ts` extrahieren.

## Ideen / vielleicht

- Datenhaltung in SQLite statt einer einzelnen `data.json` – nur falls die Daten je zu
  groß/komplex werden; aktuell nicht nötig.
