# SV Empor Berlin II · D-Juniorinnen – Spielplan-Artefakt

Einseitige, teilbare Web-App (Spielplan, Karte, Tabelle, Prognosen) für die
D-Juniorinnen von SV Empor Berlin II (Bezirksliga Berlin, Staffel 1, Saison 2026/27).
Zielgruppe: Spielerinnen, Trainer, Eltern. Sprache der Oberfläche: Deutsch.

Veröffentlicht als Claude-Artefakt:
https://claude.ai/artifact/RPGqwngFbJAqTEdjqN5Qvc

## Dateien
- `build.py`      – Build-Skript (nur Python-Standardbibliothek). Ersetzt `__DISTRICTS__`
                    im HTML-Template durch `districts.json` und schreibt `index.html`.
- `districts.json`– Vereinfachte Berlin-Bezirks-Polygone (für die selbstgezeichnete SVG-Karte).
- `index.html`    – Fertiges, in sich geschlossenes Artefakt (Build-Ergebnis, nicht direkt editieren).
- `bezirke.geojson` – Rohdaten der Bezirke (Quelle für districts.json; nur bei Neuaufbau nötig).
- `Makefile`       – Tasks: `make update` (scrape+build), `make preview`, `make build`, `make help` …
- `scraper/`       – fupa-Scraper (nur Python-stdlib): `scrape.py` (D2-Patch + D1-Generierung),
                    `config.json` (Team-Mapping D2 + D1-Slug), `openapi.yaml` (genutzte fupa-Endpoints).
- `public/logos/`  – Vereinswappen als PNG (aus fupa; auch als data:-URI in build.py eingebettet).
                    `public/logos/d1/` = Wappen der Landesliga-Gegner.

## Scrape + Build (Docker-first, kein Python lokal nötig)
    make update      # = scrape + build   (wöchentliche Pflege)
    make preview     # index.html lokal unter http://127.0.0.1:8137 ansehen
    make help        # alle Tasks
Darunter:
    docker compose run --rm scrape    # fupa -> patcht build.py (D2: results/table/scores/logos/links; + kompletter D1-Block)
    docker compose run --rm build     # erzeugt index.html aus build.py + districts.json
Beide Images sind per Tag **und Digest** gepinnt; `build` läuft ohne Netz.
(Alternativ, falls Python vorhanden: `python3 scraper/scrape.py` bzw. `python3 build.py`.)

## Zwei Mannschaften (Switcher im Titel)
Das Artefakt enthält **beide** Empor-Teams: **D2** (Bezirksliga St.1) und **D1** (Landesliga St.1).
Umschalten über die „D II / D I"-Kennung im Titel (Zustand in localStorage). In build.py:
`LEAGUE_D2` (semi-handgepflegt) und `LEAGUE_D1` (komplett vom Scraper generiert, Marker `// >>> AUTO:d1`).
`loadLeague(key)` setzt die aktive Liga (DATA/T/V/CFG/MATCHES/RAT) und rendert neu.
D1-Spielorte/Koordinaten kommen aus dem fupa-Match-Detail (`/v1/matches/{id}` → `venue.lat/long/street…`),
also **kein** Geocoding nötig. D1-Logos liegen unter `public/logos/d1/`.

## Veröffentlichen / Aktualisieren
Das Live-Artefakt wird über die claude.ai-Oberfläche (Artifact-Tool) auf dieselbe
URL neu veröffentlicht – das geht nicht aus Claude Code heraus. Workflow: hier
`index.html` bauen, dann in einem claude.ai-Chat neu veröffentlichen lassen
(gleiche URL beibehalten, damit der Team-Link stabil bleibt).

## Datenmodell (Block `DATA` in build.py)
- `meta`    – season, updated (Stand-Datum, vom Scraper auf „heute" gesetzt), fupa (Header-Link).
- `config`  – Modell-Stellschrauben: pseudoGames (Shrinkage), iters (Iterationen),
              homeAdvFallback (Heimvorteil-Fallback), maxGoals.
- `venues`  – Spielorte: name, address (exakt, für Google-Maps-Route), lat/lng (nur Marker).
- `teams`   – je Team: name, short, color, `us:true` (nur Empor); optional
              `logo:"data:image/...;base64,..."` (nur eingebettete data-URIs funktionieren
              im veröffentlichten Artefakt – externe Bild-Links sind per CSP blockiert;
              ohne logo -> farbiges Monogramm-Badge). Der Kurz-Text im Team-Fenster wird
              dynamisch aus der Tabelle erzeugt (`teamNote()`), nicht hinterlegt.
- `table`   – Tabelle. VOM SCRAPER berechnet aus allen fupa-Ergebnissen (zwischen den
              Markern `// >>> AUTO:table` … `// <<< AUTO:table`). Dient der Tabellen-Ansicht
              UND als Fallback fürs Modell.
- `matches` – Empors eigene Spiele (Termin, Ort, url – handgepflegt). `score:[heim,gast]`
              wird vom Scraper in-place gesetzt. Steuert Spielplan, Karte, Countdown.
- `results` – Ergebnisse der ÜBRIGEN Liga-Spiele (ohne Empor): `{home,away,hs,as}`.
              VOM SCRAPER generiert (Marker `// >>> AUTO:results` … `// <<< AUTO:results`).
- `fixtures`– Künftige Ansetzungen der übrigen Teams (ohne Empor): `{home,away,date}`.
              VOM SCRAPER generiert (fupa `section:"PRE"`, Marker `// >>> AUTO:fixtures` …).
              Nur für die Team-Details (kommende Gegner im Popover); fließt NICHT ins Modell.
- `SCRAPED_LOGOS` – Vereinswappen als data:-URI (vom Scraper), werden zur Laufzeit in
              `DATA.teams[key].logo` gemischt (Marker `// >>> AUTO:logos` …).
Quelle für results/table/scores/logos ist EINE: die fupa-API (Selbstcheck im Scraper stellt
sicher, dass Torsummen je Team zur Tabelle passen). fussball.de-Ergebnisse dieser Staffel sind
„vorläufig, noch nicht freigegeben" und wichen ab – daher fupa als Wahrheitsquelle.

## Prognosemodell (function computeRatings / predict)
- Poisson-Modell mit GEGNER-ADJUSTIERTER Angriffs-/Abwehrstärke: aus allen bekannten
  Einzelergebnissen (results[] + gespielte matches[]) wird iterativ gelöst, GEGEN WEN
  die Tore fielen (Stärke des Spielplans).
- Pro Team wird die adjustierte Stärke mit der reinen Tabellen-Stärke gemischt, je nach
  "Coverage" (wie viele Einzelspiele des Teams bekannt sind). Shrinkage Richtung
  Ligaschnitt (pseudoGames) hält frühe Schätzungen ruhig; schärft sich mit mehr Daten.
- Heimvorteil wird aus den Daten geschätzt (Fallback homeAdvFallback).
- Der frühere Jugend-Malus für Empor II wurde ENTFERNT (auf Wunsch).

## Karte
Selbstgezeichnetes Inline-SVG (Bezirks-Polygone + projizierte Marker). Grund: veröffentlichte
Claude-Artefakte laufen unter einer CSP, die externe Bilder blockiert -> keine Leaflet/OSM-Tiles,
keine Remote-Logos. Google-Maps-Routen laufen über die exakte `address` (Marker-lat/lng nur
für die Platzierung). Marker-Größe/Farbe kodiert Zeitpunkt: nächstes Spiel (orange, groß),
kommende (blau, je näher desto größer), gespielte (grau, klein).

## Design
Empor-Blau als Akzent. Header = blaues Banner mit eigenem SVG-Wappen (original, KEIN echtes
Vereinslogo). Live-Countdown im Header erscheint automatisch < 24 h vor Anpfiff (Std/Min/Sek,
Gegner, Ort + Route). Einfarbige SVG-Icons (currentColor). Hell/Dunkel-Umschalter.
Fonts: Space Grotesk + Inter via Google Fonts (per CSP erlaubt).

## Wöchentliche Pflege
1. `docker compose run --rm scrape`  – zieht fupa, aktualisiert results/table/scores/logos.
2. `docker compose run --rm build`   – baut `index.html` neu.
3. Diff prüfen, dann auf dieselbe Artefakt-URL veröffentlichen (claude.ai-Oberfläche).
Handpflege nur noch für neue Fixtures (Termin/Ort/url in `matches[]`) und einmal pro Saison
das Team-Mapping in `scraper/config.json` (falls fupa-Vereins-Slugs sich ändern).

## Offene TODOs
- Erledigt: `results[]`/`table[]`/Empor-Scores/Logos kommen automatisch aus fupa (`scraper/`).
  Die früher genannte iste2-.NET-REST-API wird NICHT gebraucht – fupa liefert sauberes JSON
  (die fussball.de-Obfuskation der Tore per Zufalls-Webfont entfällt damit ganz).
- Optional/später: aus `scraper/openapi.yaml` einen typisierten Client generieren.
- Beobachten: fupa-API ist inoffiziell/undokumentiert; bei Strukturänderung Scraper anpassen.

## Coding-Präferenzen des Nutzers (bitte einhalten)
- Docker/Docker-Compose-first; nichts global auf der Maschine installieren.
- Nichts installieren ohne vorher zu fragen; Security-first entscheiden.
- Versionen/Images so exakt wie möglich pinnen, wenn möglich mit Hash/Digest.
- Nicht committen, bis ausdrücklich darum gebeten.
- Keinen `Co-Authored-By`-Trailer setzen (Git-Default lassen).
