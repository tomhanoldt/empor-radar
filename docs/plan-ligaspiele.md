# Plan: Menüpunkt „Ligaspiele" + client-seitige Berechnung

## Context
Prognosen werden aktuell nur für **Empors** nächstes/eigene Spiele angezeigt. Dabei läuft das
Modell (`predict(home,away)` in `template.html`) **bereits client-seitig und für JEDE Paarung** –
Prognosen für Gegner-vs-Gegner sind praktisch gratis, nur nirgends sichtbar.

Ziel: ein **neuer Menüpunkt „Ligaspiele"** – alle Liga-Spiele (nach Datum/Spieltag), jedes mit
Prognose + Statistik, auch zwischen zwei Gegnern. Nebenziel: **weniger vorgenerieren** (Tabelle
client-seitig aus den Rohdaten statt vorgeneriertem `table[]`).

**Klarstellung „Token sparen":** Ein Update kostet Claude schon heute fast nichts – `make update`
(Scrape+Build) läuft komplett in Docker (0 Claude-Token), danach nur **ein** `Artifact publish`.
Mehr client-seitig zu rechnen macht die Daten kleiner/die Pipeline sauberer, senkt aber die Token
pro Update nicht nennenswert. Ganz ohne Publish ginge nur mit server-gehosteter `data.json` +
`fetch` – von der Artefakt-CSP blockiert (bekannt, vertagt).

## Was gebaut wird

### 1. Datenmodell: Datum an `results[]`, `table[]` nicht mehr vorgenerieren
- `results[]` bekommt `date` (kommt schon aus `fetchLeagueResults`, in `generate.ts` nur durchreichen).
- `table[]` entfällt aus den generierten Daten – client-seitig berechnet.
- `scraper-ts/src/types.ts`: `ResultGame.date` ergänzen, `LeagueData.table` entfernen; `generate.ts`:
  `buildTable`/`table` nicht mehr ausgeben.

### 2. Tabelle client-seitig
- `computeStandings()` in `template.html` – spiegelt `scraper-ts/src/models/ratings.ts` `buildTable`.
- Umstellen (statt `DATA.table`): `tableRow`, `renderTable`, `teamRank`, `openTeam`, Tabellen-Fallback
  in `computeRatings`.
- Regressionsschutz: `computeStandings` in `frontend-extract.ts`-Harness; Test „computeStandings ==
  TS buildTable" (byte-genau).

### 3. Allgemeines, Gegner-neutrales Match-Detail
- Neu `matchDetailHtml(home, away, opts)`: 1X2-Balken neutral, erwartetes Ergebnis (`predict.exp`),
  Verlässlichkeit, bei gespielten Spielen das echte Ergebnis.
- `compareBlock(m)` → `compareBlock(a,b)` verallgemeinern.
- `openMatchDetail(m)` für jede Paarung (Empor behält Empor-Sicht, Fremdspiele neutral).

### 4. Menüpunkt „Ligaspiele"
- Nav-Button in `#seg` (`data-go="ligaspiele"`) **rechts neben „Tabelle"** + `<section data-sec="ligaspiele">`.
- Platzierung: mobil über die seg-Nav; **Desktop unter der Tabelle** (volle Breite).
- `renderLeagueGames()`: alle Spiele aus `matches[]` + `results[]` (datiert) + `fixtures[]`, nach
  Datum/Spieltag gruppiert. Kein Dedup nötig.
- Je Zeile **inline**: Datum, Heim–Gast, dann bei kommenden Spielen ein **kompakter 1X2-Balken +
  erwartetes Ergebnis** (`predict(home,away)`), bei gespielten das Ergebnis. Klick → `openMatchDetail`.
- Optional: Filter (alle / gespielt / kommend).

### 5. Verlinkung
- `gamesBlock` (Team-Details): Zeilen zusätzlich → Match-Detail (Name/Logo → Team, Rest → Detail).

## Verifikation
- `make check` + `make e2e` grün; neue E2E (Ligaspiele öffnet Liste, Fremdspiel → Match-Detail mit 1X2).
- Neuer Parity-Test `computeStandings() == TS buildTable`; Modell-Parity bleibt grün.
- `make scrape-ts` + Browser (D I & D II): Liste vollständig, Prognosen plausibel, Tabelle unverändert.
- **Nicht veröffentlichen ohne Freigabe.**
