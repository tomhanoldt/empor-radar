#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
fupa-Scraper für das Empor-Radar (D-Juniorinnen).

Erzeugt je Liga aus config leagues[] ein vollständiges Liga-Objekt (teams, venues,
table, matches, results, fixtures, logos, links) und injiziert alle als ein JSON-Array
in den Marker AUTO:leagues in template.html. Neue Mannschaft = neuer config-Eintrag.

Quellen (öffentlich, privat genutzt):
  * fupa.net-API : Spielplan/Ergebnisse, Tabelle (berechnet), Spielorte (Match-Detail),
                   Vereinswappen. Die Torzahlen sind hier – anders als bei fussball.de –
                   nicht per Zufalls-Webfont verschleiert.
  * fussball.de  : vollständiger Empor-Spielplan (Matchplan-Widget), da fupa nur die
                   bereits freigegebenen Spieltage kennt.

Logos werden zusätzlich als PNG unter public/logos/<liga-key>/<team>.png abgelegt.

Nur Python-Standardbibliothek. Läuft im gepinnten python:3.12-Docker-Image:
    docker compose run --rm scrape      # patcht template.html (AUTO:leagues)
    docker compose run --rm build       # baut index.html neu

Danach über die claude.ai-Oberfläche auf die bestehende Artefakt-URL veröffentlichen.
"""
import base64
import datetime
import json
import os
import re
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def log(msg):
    print(msg, flush=True)


def die(msg):
    log("FEHLER: " + msg)
    sys.exit(1)


def load_config():
    with open(os.path.join(HERE, "config.json"), encoding="utf-8") as f:
        return json.load(f)


def http_get(url, ua, timeout=30, binary=False, headers=None):
    hd = {"User-Agent": ua, "Accept": "application/json, image/png, text/html, */*"}
    if headers:
        hd.update(headers)
    req = urllib.request.Request(url, headers=hd)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read()
    return data if binary else data.decode("utf-8")


# ------------------------------------------------------------ Ableitungen ------
def build_table(played, teams):
    rows = {k: {"team": k, "sp": 0, "g": 0, "u": 0, "v": 0, "gf": 0, "ga": 0}
            for k in teams}
    for g in played:
        for key, gf, ga in ((g["home"], g["hg"], g["ag"]),
                            (g["away"], g["ag"], g["hg"])):
            r = rows[key]
            r["sp"] += 1
            r["gf"] += gf
            r["ga"] += ga
            if gf > ga:
                r["g"] += 1
            elif gf == ga:
                r["u"] += 1
            else:
                r["v"] += 1
    def sort_key(r):
        pts = r["g"] * 3 + r["u"]
        return (-pts, -(r["gf"] - r["ga"]), -r["gf"], r["team"])
    return sorted(rows.values(), key=sort_key)


# --------------------------------------------------------------- Logos ---------
def fetch_logos(cfg, teams):
    size = cfg["logoSize"]
    out_dir = os.path.join(ROOT, cfg["logoDir"])
    os.makedirs(out_dir, exist_ok=True)
    logos = {}
    for key in sorted(teams):
        base = teams[key]["logo_base"]
        if not base:
            log("  ! kein Logo-Pfad für %s" % key)
            continue
        url = "%s/%s.png" % (base, size)
        try:
            png = http_get(url, cfg["userAgent"], binary=True)
        except Exception as e:  # noqa: BLE001
            log("  ! Logo %s fehlgeschlagen (%s)" % (key, e))
            continue
        with open(os.path.join(out_dir, key + ".png"), "wb") as f:
            f.write(png)
        logos[key] = "data:image/png;base64," + base64.b64encode(png).decode("ascii")
        log("  · Logo %s (%d B)" % (key, len(png)))
        time.sleep(cfg.get("requestDelaySeconds", 0.3))
    return logos


# ------------------------------------------------------- template.html patchen --
def replace_block(text, tag, inner):
    start, end = "// >>> AUTO:%s" % tag, "// <<< AUTO:%s" % tag
    pat = re.compile(re.escape(start) + r".*?" + re.escape(end), re.DOTALL)
    if not pat.search(text):
        die("Marker '%s' nicht in template.html gefunden." % tag)
    repl = start + "\n" + inner + "    " + end
    # Ersetzung als Funktion übergeben: der Ersetzungs-String darf sonst
    # Backslash-/Gruppen-Referenzen (\1, \g<..>, \n …) enthalten, die re.sub
    # interpretieren würde – das würde eingebettete JSON-Strings zerstören.
    return pat.sub(lambda _m: repl, text)


def parse_upcoming(matches, key_of, empor_key):
    """Künftige (noch nicht gespielte) Liga-Ansetzungen OHNE Empor -> fixtures[].
    key_of: Funktion(side_dict) -> team-key oder None. Nur PRE-Spiele mit Datum;
    Empor-Spiele bleiben draußen (die kommen aus matches[] mit Karten-Ort)."""
    out, seen = [], set()
    for m in matches:
        if m.get("section") == "POST":
            continue
        date = (m.get("kickoff") or "")[:10]
        if not date:
            continue
        hk = key_of(m.get("homeTeam") or {})
        ak = key_of(m.get("awayTeam") or {})
        if not hk or not ak or empor_key in (hk, ak):
            continue
        sig = (date, hk, ak)
        if sig in seen:
            continue
        seen.add(sig)
        out.append({"home": hk, "away": ak, "date": date})
    out.sort(key=lambda x: (x["date"], x["home"]))
    return out


# -------------------------------------------------- Liga-Generierung (fupa) ----
def club_key(cfg, club_slug):
    """fupa-clubSlug -> interner Team-Key: unser Verein -> emporKey, sonst der Slug selbst."""
    return cfg["emporKey"] if club_slug == cfg["emporClubSlug"] else (club_slug or "")


def side_key(cfg, side):
    """Team-Key aus einem fupa home/awayTeam-Objekt."""
    return club_key(cfg, (side or {}).get("clubSlug") or "")


def fetch_match_venue(cfg, match_id):
    raw = http_get(cfg["apiBase"] + cfg["matchPath"].format(id=match_id), cfg["userAgent"])
    v = (json.loads(raw) or {}).get("venue") or {}
    if v.get("lat") is None or v.get("long") is None:
        return None
    addr = " ".join(x for x in [v.get("street"), v.get("postcode"), v.get("city")] if x).strip()
    # fupa-Venue-Namen sind teils unsauber (Anführungszeichen, doppelte/randständige Leerzeichen).
    name = re.sub(r"\s+", " ", (v.get("name") or "").strip().strip('"').strip()) or "Sportplatz"
    return {"slug": v.get("slug") or name,
            "name": name, "address": addr,
            "lat": float(v["lat"]), "lng": float(v["long"])}


def _norm(s):
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def match_key_by_name(opp_name, name_to_key, overrides=None):
    """fussball.de-Gegnername -> fupa-Key. Reihenfolge: explizite Tabelle, exakte
    normalisierte Gleichheit, dann eindeutiger Teilstring-Abgleich. Mehrdeutiges wird
    gemeldet (statt still falsch zuzuordnen)."""
    n = _norm(opp_name)
    if not n:
        return None
    if overrides:  # explizite Zuordnung (fussballNameToKey), nach normalisiertem Namen
        valid = set(name_to_key.values())
        for k_name, key in overrides.items():
            if _norm(k_name) == n and key in valid:
                return key
    for full, key in name_to_key.items():  # exakte normalisierte Gleichheit
        if _norm(full) == n:
            return key
    cands = []  # Teilstring in beide Richtungen
    for full, key in name_to_key.items():
        fn = _norm(full)
        if fn and (fn in n or n in fn):
            cands.append((abs(len(fn) - len(n)), key))
    cands.sort()
    if len(cands) == 1 or (len(cands) >= 2 and cands[0][0] != cands[1][0]):
        return cands[0][1]  # eindeutig bzw. klar bester Kandidat
    if len(cands) >= 2:
        log("  ! mehrdeutige Gegner-Zuordnung für '%s' -> %s (bitte im Liga-'nameToKey' der config festlegen)"
            % (opp_name, [c[1] for c in cands]))
    return None


def fetch_fussball_fixtures(cfg, team_id, league_label):
    """Vollständiger Spielplan aus dem fussball.de-Matchplan-Widget (nur die gewünschte Liga)."""
    url = cfg["fussballMatchplan"].format(id=team_id, von=cfg["seasonVon"], bis=cfg["seasonBis"])
    html = http_get(url, cfg["userAgent"], headers={"X-Requested-With": "XMLHttpRequest"})
    h = re.sub(r">\s*<", ">\n<", html)
    out = []
    for chunk in re.split(r"row-headline", h)[1:]:
        m = re.search(r"([A-Za-zä]+, \d{2}\.\d{2}\.\d{4}) - (\d{2}:\d{2}) Uhr \| ([A-Za-zäöü\- ]+?)<", chunk)
        if not m or league_label.lower() not in m.group(3).lower():
            continue
        dd = re.search(r"(\d{2})\.(\d{2})\.(\d{4})", m.group(1))
        iso = "%s-%s-%s" % (dd.group(3), dd.group(2), dd.group(1))
        names = [x.strip() for x in re.findall(r'class="club-name">\s*([^<]+?)\s*<', chunk) if x.strip()][:2]
        if len(names) < 2:
            continue
        # Empor robust erkennen (Schreibweise/Suffix kann variieren)
        emp_home = "empor" in _norm(names[0])
        if not emp_home and "empor" not in _norm(names[1]):
            continue  # kein Empor-Spiel (Sicherheitsnetz)
        out.append({"date": iso, "time": m.group(2), "emp_home": emp_home,
                    "opp": names[1] if emp_home else names[0]})
    return out


def build_team_venue_map(cfg, matches):
    """Je Team ein Heimspiel-Venue (aus fupa-Match-Detail) – liefert Key -> venue-Objekt.
    Sucht weiter, bis ein Heimspiel mit Koordinaten gefunden ist (gibt nicht beim ersten
    venue-losen Heimspiel auf)."""
    vmap = {}
    for m in matches:
        hk = side_key(cfg, m.get("homeTeam"))
        if not hk or hk in vmap:  # erst als "erledigt", wenn wir wirklich ein Venue haben
            continue
        try:
            v = fetch_match_venue(cfg, m.get("id"))
        except Exception:  # noqa: BLE001
            v = None
        time.sleep(cfg.get("requestDelaySeconds", 0.3))
        if v:
            vmap[hk] = v
    return vmap


def fetch_competition_meta(cfg, slug):
    """fupa-Wettbewerbs-Metadaten (Name, Region) – für aus der Quelle abgeleitete Texte."""
    try:
        raw = http_get(cfg["apiBase"] + "/competitions/%s/seasons/current" % slug, cfg["userAgent"])
        return json.loads(raw) or {}
    except Exception:  # noqa: BLE001
        return {}


def derive_labels(meta):
    """Aus den fupa-Metadaten kicker + leagueLabel ableiten, damit sie nicht in die config müssen.
    meta['name'] z.B. 'D-Juniorinnen Landesliga St. 1 Hinrunde', region z.B. 'Berlin'
    -> leagueLabel 'Landesliga', kicker 'D-Juniorinnen · Landesliga Berlin · Staffel 1'."""
    name = (meta.get("name") or "").strip()
    region = (((meta.get("district") or {}).get("region") or {}).get("name") or "").strip()
    m = re.match(r"^(.*?)\s+(\S*(?:liga|klasse))\s+St\.?\s*(\d+)", name, re.I)
    if not m:
        return {}
    jug, liga, staffel = m.group(1).strip(), m.group(2).strip(), m.group(3)
    return {"leagueLabel": liga,
            "kicker": "%s · %s%s · Staffel %s"
                      % (jug, liga, (" " + region) if region else "", staffel)}


def generate_league(cfg, lg):
    """Erzeugt EIN vollständiges Liga-Objekt (teams/venues/table/matches/results/
    fixtures/logos/links) für den Template-Block AUTO:leagues. Alles Liga-Spezifische
    kommt aus `lg` (config leagues[]-Eintrag), alles Gemeinsame aus `cfg`."""
    key = lg["key"]
    tag = key.upper()
    slug = lg["competitionSlug"]
    empor = cfg["emporKey"]
    # Anzeige-Texte möglichst aus fupa ableiten, damit die config minimal bleibt.
    derived = derive_labels(fetch_competition_meta(cfg, slug))
    league_label = lg.get("leagueLabel") or derived.get("leagueLabel")
    kicker = lg.get("kicker") or derived.get("kicker")
    title = lg.get("title") or ("SV Empor Berlin " + lg.get("switchLabel", tag))
    if not league_label:
        raise ValueError("leagueLabel weder in config noch aus fupa ableitbar")
    log("· %s: %s · %s" % (tag, title, kicker or "(kein kicker)"))
    # NUR die Hinrunde. Die fupa-"Rückrunde"-Competition ist früh in der Saison mit
    # unbrauchbaren Daten gefüllt (Fremd-Teams + implausible "gespielte" Ergebnisse) und
    # würde Tabelle/Prognose verfälschen. Rückrunde wird erst wieder gemergt, wenn die
    # Daten dort verlässlich sind (Trenner/rueck-Logik in template.html bleibt dormant).
    url = cfg["apiBase"] + cfg["matchesPath"].format(slug=slug)
    log("· %s: hole Spielplan: %s" % (tag, url))
    matches = json.loads(http_get(url, cfg["userAgent"]))
    log("  %d %s-Spiele geladen." % (len(matches), tag))

    raw_teams = {}
    for m in matches:
        for side in ((m.get("homeTeam") or {}), (m.get("awayTeam") or {})):
            k = side_key(cfg, side)
            if not side.get("clubSlug") or k in raw_teams:
                continue
            nm = side.get("name") or {}
            link = side.get("linkUrl") or ""
            if link and not link.startswith("http"):
                link = "https://www.fupa.net" + link
            raw_teams[k] = {"name": nm.get("full") or k, "short": (nm.get("short") or k[:3]).upper(),
                            "logo_base": ((side.get("image") or {}).get("path") or "").rstrip("/"),
                            "link": link}

    pal = lg.get("palette") or cfg["palette"]
    tmeta, i = {}, 0
    for k in sorted(raw_teams):
        if k == empor:
            tmeta[k] = {"name": "SV Empor Berlin", "short": raw_teams[k]["short"], "color": "#1b4fd8", "us": True}
        else:
            tmeta[k] = {"name": raw_teams[k]["name"], "short": raw_teams[k]["short"], "color": pal[i % len(pal)]}
            i += 1

    today_iso = datetime.date.today().isoformat()
    played, bogus = [], 0
    for m in matches:
        if m.get("section") != "POST" or m.get("homeGoal") is None or m.get("awayGoal") is None:
            continue
        hk = side_key(cfg, m.get("homeTeam"))
        ak = side_key(cfg, m.get("awayTeam"))
        if not hk or not ak:  # unbekannter/leerer clubSlug -> nicht in tmeta (sonst KeyError in build_table)
            continue
        kd = (m.get("kickoff") or "")[:10]
        if kd and kd > today_iso:  # ein "gespieltes" Spiel in der Zukunft ist unmöglich -> Fehldaten
            log("  ! %s: verwerfe angeblich gespieltes Zukunfts-Spiel %s (%s vs %s)" % (tag, kd, hk, ak))
            bogus += 1
            continue
        played.append({"home": hk, "away": ak,
                       "hg": int(m["homeGoal"]), "ag": int(m["awayGoal"])})
    if bogus:
        log("  ! %s: %d unplausible 'gespielte' Spiele ignoriert." % (tag, bogus))
    table = build_table(played, tmeta)
    results = [{"home": g["home"], "away": g["away"], "hs": g["hg"], "as": g["ag"]}
               for g in played if empor not in (g["home"], g["away"])]
    upcoming = parse_upcoming(matches, lambda s: side_key(cfg, s), empor)

    # fupa: Empors Ergebnisse + Termine je Gegner-Leg
    fupa_score, fupa_date = {}, {}
    for m in matches:
        hk = side_key(cfg, m.get("homeTeam"))
        ak = side_key(cfg, m.get("awayTeam"))
        if empor not in (hk, ak):
            continue
        ok = ak if hk == empor else hk
        okey = ok + ("|H" if hk == empor else "|A")  # Gegner + Empor-Heim/Auswärts (Hin/Rück getrennt)
        fupa_date[okey] = (m.get("kickoff") or "")[:10]
        if m.get("section") == "POST" and m.get("homeGoal") is not None and m.get("awayGoal") is not None:
            eg = int(m["homeGoal"]) if hk == empor else int(m["awayGoal"])
            og = int(m["awayGoal"]) if hk == empor else int(m["homeGoal"])
            fupa_score[okey] = [eg, og]

    # Heimplatz je Team (Koordinaten aus fupa-Match-Detail)
    log("· %s: ermittle Spielorte (fupa-Match-Detail) …" % tag)
    vmap = build_team_venue_map(cfg, matches)
    venues = {}

    venue_overrides = cfg.get("venueNames") or {}

    def venue_key(team_key):
        v = vmap.get(team_key)
        if not v:
            return None
        name = venue_overrides.get(v["name"], v["name"])  # config-Korrektur schlechter fupa-Namen
        venues[v["slug"]] = {"name": name, "address": v["address"], "lat": v["lat"], "lng": v["lng"]}
        return v["slug"]

    # Vollständiger Spielplan aus fussball.de (nur die gewünschte Liga); Gegner -> fupa-Key
    name_to_key = {tmeta[k]["name"]: k for k in tmeta}
    overrides = lg.get("nameToKey") or {}
    fixtures = fetch_fussball_fixtures(cfg, lg["fussballTeamId"], league_label)
    by_opp = {}
    for fx in fixtures:
        ok = match_key_by_name(fx["opp"], name_to_key, overrides)
        if not ok:
            log("  ! %s: Gegner nicht zugeordnet: %s" % (tag, fx["opp"]))
            continue
        okey = ok + ("|H" if fx["emp_home"] else "|A")  # Hin- und Rückspiel getrennt halten
        if okey not in by_opp or fupa_date.get(okey) == fx["date"]:  # Verlegung -> fupa-Termin bevorzugen
            by_opp[okey] = fx

    emp_matches = []
    for okey, fx in by_opp.items():
        ok = okey.split("|")[0]
        emp_home = fx["emp_home"]
        hk = empor if emp_home else ok
        ak = ok if emp_home else empor
        sc = None
        if okey in fupa_score:
            eg, og = fupa_score[okey]
            sc = [eg, og] if emp_home else [og, eg]
        emp_matches.append({"date": fx["date"], "time": fx["time"], "home": hk, "away": ak,
                            "venue": venue_key(hk), "score": sc, "st": None, "url": ""})
    emp_matches.sort(key=lambda x: x["date"])
    missing = [k for k in fupa_date if k not in by_opp]
    for okey in missing:
        opp, side = okey.split("|")
        log("  ! %s: fupa kennt Empor-Spiel (%s, %s) das im fussball.de-Plan fehlt"
            % (tag, opp, "Heim" if side == "H" else "Ausw."))
    no_venue = sum(1 for m in emp_matches if not m["venue"])
    log("  %s: %d Spiele aus fussball.de (%d mit fupa-Ergebnis, %d ohne Ort%s)."
        % (tag, len(emp_matches), len(fupa_score), no_venue,
           "; %d fupa-Spiel(e) fehlen im Plan" % len(missing) if missing else ""))

    cfg2 = dict(cfg); cfg2["logoDir"] = os.path.join(cfg["logoDir"], key)
    log("· %s: lade Vereinslogos …" % tag)
    logos = fetch_logos(cfg2, raw_teams)
    links = {k: raw_teams[k]["link"] for k in raw_teams if raw_teams[k].get("link")}

    league_url = "https://www.fupa.net/league/" + slug
    return {"ready": True, "key": key, "switchLabel": lg["switchLabel"], "title": title,
            "kicker": kicker or title,
            "meta": {"updated": datetime.date.today().isoformat(), "season": cfg["season"],
                     "fupa": league_url},
            "config": dict(cfg["modelConfig"]),
            "teams": tmeta, "venues": venues, "table": table,
            "matches": emp_matches, "results": results, "fixtures": upcoming,
            "logos": logos, "links": links}


# ------------------------------------------------------------------- main ------
def main():
    cfg = load_config()
    tpl_path = os.path.join(ROOT, cfg["templateFile"])
    with open(tpl_path, encoding="utf-8") as f:
        text = f.read()

    # Jede Liga aus config leagues[] vollständig neu erzeugen; ein Fehler überspringt
    # nur die betroffene Liga (die anderen bleiben erhalten).
    generated = []
    for lg in cfg.get("leagues", []):
        try:
            generated.append(generate_league(cfg, lg))
        except Exception as e:  # noqa: BLE001
            log("  ! Liga '%s' fehlgeschlagen (%s) – übersprungen." % (lg.get("key"), e))
    if not generated:
        die("Keine Liga generiert – template.html NICHT verändert.")

    blob = json.dumps(generated, ensure_ascii=False, indent=1)
    text = replace_block(text, "leagues", blob[1:-1] + "\n")  # ohne die äußeren [ ]

    # Regressions-Guard: der eingebettete leagues[]-Block muss valides JSON sein
    # (fängt eine Korruption durch die Block-Injektion ab, bevor eine kaputte Seite entsteht).
    mm = re.search(r"// >>> AUTO:leagues\n(.*?)\n\s*// <<< AUTO:leagues", text, re.DOTALL)
    if not (mm and '"ready"' in mm.group(1)):
        die("leagues[]-Block nicht gefunden oder leer – template.html NICHT verändert.")
    try:
        json.loads("[" + mm.group(1).strip().rstrip(",") + "]")
    except Exception as e:  # noqa: BLE001
        die("leagues[]-Block ist kein valides JSON (%s) – template.html NICHT geschrieben." % e)

    with open(tpl_path, "w", encoding="utf-8") as f:
        f.write(text)

    info = ", ".join("%s: %dT/%dSp/%dOrte"
                     % (g["key"], len(g["teams"]), len(g["matches"]), len(g["venues"]))
                     for g in generated)
    log("· template.html gepatcht · generiert: %s" % info)
    log("Fertig. Jetzt:  docker compose run --rm build")


if __name__ == "__main__":
    main()
