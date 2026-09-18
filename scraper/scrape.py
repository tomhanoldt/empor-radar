#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
fupa-Scraper für das Empor-D2-Radar.

Zieht die Staffel-Spiele von der öffentlichen fupa.net-API und generiert daraus
– vollständig konsistent aus EINER Quelle – die Datenblöcke in build.py:

  * results[]      : gespielte Liga-Spiele OHNE Empor            (AUTO:results)
  * table[]        : Tabelle, berechnet aus allen Ergebnissen     (AUTO:table)
  * matches[].score: Empors eigene Ergebnisse (in-place gepatcht)
  * SCRAPED_LOGOS  : Vereinswappen als data:-URI                  (AUTO:logos)

Zusätzlich werden die Logos als PNG unter public/logos/<key>.png abgelegt.

Nur Python-Standardbibliothek. Läuft im gepinnten python:3.12-Docker-Image:
    docker compose run --rm scrape      # patcht build.py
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


# ---------------------------------------------------------------- fupa laden ---
def fetch_matches(cfg):
    url = cfg["apiBase"] + cfg["matchesPath"].format(slug=cfg["competitionSlug"])
    log("· hole Spielplan: " + url)
    raw = http_get(url, cfg["userAgent"])
    matches = json.loads(raw)
    if not isinstance(matches, list):
        die("Unerwartete API-Antwort (kein Array).")
    log("  %d Spiele geladen." % len(matches))
    return matches


def team_key(cfg, side, unknown):
    slug = side.get("clubSlug") or ""
    key = cfg["clubSlugToKey"].get(slug)
    if not key:
        unknown.add("%s (teamId %s)" % (slug, side.get("teamId")))
    return key


def parse_games(cfg, matches):
    """Gibt (played, teams, warnings) zurück.
    played: Liste dicts {round, date, home, away, hg, ag}
    teams:  key -> {name, logo_base}  (aus den Spielen gesammelt)
    """
    unknown = set()
    played = []
    teams = {}
    for m in matches:
        h, a = m.get("homeTeam") or {}, m.get("awayTeam") or {}
        hk, ak = team_key(cfg, h, unknown), team_key(cfg, a, unknown)
        for side, key in ((h, hk), (a, ak)):
            if key and key not in teams:
                img = (side.get("image") or {}).get("path") or ""
                link = side.get("linkUrl") or ""
                if link and not link.startswith("http"):
                    link = "https://www.fupa.net" + link
                teams[key] = {
                    "name": (side.get("name") or {}).get("full") or key,
                    "logo_base": img.rstrip("/"),
                    "link": link,
                }
        if m.get("section") != "POST":
            continue
        hg, ag = m.get("homeGoal"), m.get("awayGoal")
        if hg is None or ag is None or not hk or not ak:
            continue
        date = (m.get("kickoff") or "")[:10]
        rnd = (m.get("round") or {}).get("number")
        played.append({"round": rnd, "date": date, "home": hk, "away": ak,
                       "hg": int(hg), "ag": int(ag)})
    return played, teams, sorted(unknown)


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


def split_results(cfg, played):
    empor = cfg["emporKey"]
    others, empor_scores = [], []
    for g in played:
        if g["home"] == empor or g["away"] == empor:
            empor_scores.append(g)
        else:
            others.append(g)
    others.sort(key=lambda g: (g["round"] or 0, g["home"], g["away"]))
    return others, empor_scores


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


# ----------------------------------------------------------- build.py patchen --
def replace_block(text, tag, inner):
    start, end = "// >>> AUTO:%s" % tag, "// <<< AUTO:%s" % tag
    pat = re.compile(re.escape(start) + r".*?" + re.escape(end), re.DOTALL)
    if not pat.search(text):
        die("Marker '%s' nicht in build.py gefunden." % tag)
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


def render_fixtures(fixtures):
    lines = ['    {home:"%s", away:"%s", date:"%s"},' % (f["home"], f["away"], f["date"])
             for f in fixtures]
    if not lines:
        lines = ["    // (keine künftigen Ansetzungen bei fupa)"]
    return "\n".join(lines) + "\n"


def render_results(others):
    lines = []
    for g in others:
        lines.append('    {home:"%s", away:"%s", hs:%d, as:%d},'
                     % (g["home"], g["away"], g["hg"], g["ag"]))
    if not lines:
        lines = ["    // (noch keine gespielten Liga-Spiele)"]
    return "\n".join(lines) + "\n"


def render_table(table):
    lines = []
    for r in table:
        key = '"%s",' % r["team"]
        gf = str(r["gf"]) + ","
        lines.append('    {team:%-13s sp:%d, g:%d, u:%d, v:%d, gf:%-3s ga:%d},'
                     % (key, r["sp"], r["g"], r["u"], r["v"], gf, r["ga"]))
    return "\n".join(lines) + "\n"


def render_logos(logos):
    lines = []
    for key in sorted(logos):
        lines.append('  %s:"%s",' % (key, logos[key]))
    if not lines:
        lines = ["  // (keine Logos geladen)"]
    return "\n".join(lines) + "\n"


def render_links(teams):
    lines = []
    for key in sorted(teams):
        url = teams[key].get("link") or ""
        if url:
            lines.append('  %s:"%s",' % (key, url))
    if not lines:
        lines = ["  // (keine Links)"]
    return "\n".join(lines) + "\n"


def patch_scores(text, cfg, empor_scores):
    """Setzt score:[..] in den matches[]-Zeilen von Empors Spielen (in-place)."""
    empor = cfg["emporKey"]
    patched = 0
    lines = text.split("\n")
    for g in empor_scores:
        d, hk, ak = g["date"], g["home"], g["away"]
        done = False
        for i, ln in enumerate(lines):
            if 'date:"%s"' % d not in ln or "score:" not in ln:
                continue
            m_home = re.search(r'home:"([a-z0-9]+)"', ln)
            m_away = re.search(r'away:"([a-z0-9]+)"', ln)
            if not m_home or not m_away:
                continue
            lh, la = m_home.group(1), m_away.group(1)
            if {lh, la} != {hk, ak} or empor not in (lh, la):
                continue
            score = [g["hg"], g["ag"]] if (lh, la) == (hk, ak) else [g["ag"], g["hg"]]
            new = re.sub(r'score:(null|\[[^\]]*\])',
                         "score:[%d,%d]" % (score[0], score[1]), ln, count=1)
            done = True  # passende Zeile gefunden
            if new != ln:
                lines[i] = new
                patched += 1
            break
        if not done:
            log("  ! kein matches[]-Eintrag für Empor-Spiel %s (%s vs %s)" % (d, hk, ak))
    return "\n".join(lines), patched


# --------------------------------------------------------------- Selbstcheck ---
def consistency_check(table, others, empor_scores, cfg):
    """Interner Konsistenz-Guard: stellt sicher, dass die generierte table[] exakt zu
    results[] + Empors matches[]-Scores passt (fängt Aggregations-/Patch-Fehler ab).
    Validiert NICHT gegen fupas offizielle Tabelle – die exponiert fupa nicht per API."""
    empor = cfg["emporKey"]
    agg = {}
    def add(k, gf, ga):
        r = agg.setdefault(k, {"sp": 0, "gf": 0, "ga": 0})
        r["sp"] += 1; r["gf"] += gf; r["ga"] += ga
    for g in others + empor_scores:
        add(g["home"], g["hg"], g["ag"])
        add(g["away"], g["ag"], g["hg"])
    ok = True
    for r in table:
        a = agg.get(r["team"], {"sp": 0, "gf": 0, "ga": 0})
        if (a["sp"], a["gf"], a["ga"]) != (r["sp"], r["gf"], r["ga"]):
            ok = False
            log("  ! Inkonsistenz %s: Tabelle sp%d %d:%d vs. Spiele sp%d %d:%d"
                % (r["team"], r["sp"], r["gf"], r["ga"], a["sp"], a["gf"], a["ga"]))
    return ok


# ---------------------------------------------------------- D1 (Landesliga) ----
def _d1_key(cfg, club_slug):
    return cfg["emporKey"] if club_slug == cfg["emporClubSlug"] else (club_slug or "")


def fetch_match_venue(cfg, match_id):
    raw = http_get(cfg["apiBase"] + cfg["matchPath"].format(id=match_id), cfg["userAgent"])
    v = (json.loads(raw) or {}).get("venue") or {}
    if v.get("lat") is None or v.get("long") is None:
        return None
    addr = " ".join(x for x in [v.get("street"), v.get("postcode"), v.get("city")] if x).strip()
    return {"slug": v.get("slug") or (v.get("name") or "venue"),
            "name": v.get("name") or "Sportplatz", "address": addr,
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
        log("  ! D1: mehrdeutige Gegner-Zuordnung für '%s' -> %s (bitte in config 'd1FussballNameToKey' festlegen)"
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
        hk = _d1_key(cfg, (m.get("homeTeam") or {}).get("clubSlug") or "")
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


def generate_d1(cfg):
    slug = cfg["d1CompetitionSlug"]
    empor = cfg["emporKey"]
    url = cfg["apiBase"] + cfg["matchesPath"].format(slug=slug)
    log("· D1: hole Spielplan: " + url)
    matches = json.loads(http_get(url, cfg["userAgent"]))
    log("  %d D1-Spiele geladen." % len(matches))

    raw_teams = {}
    for m in matches:
        for side in ((m.get("homeTeam") or {}), (m.get("awayTeam") or {})):
            k = _d1_key(cfg, side.get("clubSlug") or "")
            if not side.get("clubSlug") or k in raw_teams:
                continue
            nm = side.get("name") or {}
            link = side.get("linkUrl") or ""
            if link and not link.startswith("http"):
                link = "https://www.fupa.net" + link
            raw_teams[k] = {"name": nm.get("full") or k, "short": (nm.get("short") or k[:3]).upper(),
                            "logo_base": ((side.get("image") or {}).get("path") or "").rstrip("/"),
                            "link": link}

    pal = cfg["d1Palette"]
    tmeta, i = {}, 0
    for k in sorted(raw_teams):
        if k == empor:
            tmeta[k] = {"name": "SV Empor Berlin", "short": raw_teams[k]["short"], "color": "#1b4fd8", "us": True}
        else:
            tmeta[k] = {"name": raw_teams[k]["name"], "short": raw_teams[k]["short"], "color": pal[i % len(pal)]}
            i += 1

    played = []
    for m in matches:
        if m.get("section") != "POST" or m.get("homeGoal") is None or m.get("awayGoal") is None:
            continue
        hk = _d1_key(cfg, (m.get("homeTeam") or {}).get("clubSlug") or "")
        ak = _d1_key(cfg, (m.get("awayTeam") or {}).get("clubSlug") or "")
        if not hk or not ak:  # unbekannter/leerer clubSlug -> nicht in tmeta (sonst KeyError in build_table)
            continue
        played.append({"home": hk, "away": ak,
                       "hg": int(m["homeGoal"]), "ag": int(m["awayGoal"])})
    table = build_table(played, tmeta)
    results = [{"home": g["home"], "away": g["away"], "hs": g["hg"], "as": g["ag"]}
               for g in played if empor not in (g["home"], g["away"])]
    upcoming = parse_upcoming(matches, lambda s: _d1_key(cfg, s.get("clubSlug") or ""), empor)

    # fupa: Empors Ergebnisse + Termine je Gegner (fupa hat nur Spieltage 1–5)
    fupa_score, fupa_date = {}, {}
    for m in matches:
        hk = _d1_key(cfg, (m.get("homeTeam") or {}).get("clubSlug") or "")
        ak = _d1_key(cfg, (m.get("awayTeam") or {}).get("clubSlug") or "")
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
    log("· D1: ermittle Spielorte (fupa-Match-Detail) …")
    vmap = build_team_venue_map(cfg, matches)
    venues = {}

    def venue_key(team_key):
        v = vmap.get(team_key)
        if not v:
            return None
        venues[v["slug"]] = {"name": v["name"], "address": v["address"], "lat": v["lat"], "lng": v["lng"]}
        return v["slug"]

    # Vollständiger Spielplan aus fussball.de (nur Landesliga); Gegner -> fupa-Key
    name_to_key = {tmeta[k]["name"]: k for k in tmeta}
    overrides = cfg.get("d1FussballNameToKey") or {}
    fixtures = fetch_fussball_fixtures(cfg, cfg["d1FussballTeamId"], cfg["d1LeagueLabel"])
    by_opp = {}
    for fx in fixtures:
        ok = match_key_by_name(fx["opp"], name_to_key, overrides)
        if not ok:
            log("  ! D1: Gegner nicht zugeordnet: " + fx["opp"])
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
    # Cross-Source-Check: jedes von fupa bekannte Empor-Spiel muss im fussball.de-Plan stehen.
    missing = [k for k in fupa_date if k not in by_opp]
    for okey in missing:
        opp, side = okey.split("|")
        log("  ! D1: fupa kennt Empor-Spiel (%s, %s) das im fussball.de-Plan fehlt"
            % (opp, "Heim" if side == "H" else "Ausw."))
    no_venue = sum(1 for m in emp_matches if not m["venue"])
    log("  D1: %d Landesliga-Spiele aus fussball.de (%d mit fupa-Ergebnis, %d ohne Karten-Ort%s)."
        % (len(emp_matches), len(fupa_score), no_venue,
           "; %d fupa-Spiel(e) fehlen im Plan" % len(missing) if missing else ""))

    cfg2 = dict(cfg); cfg2["logoDir"] = os.path.join(cfg["logoDir"], "d1")
    log("· D1: lade Vereinslogos …")
    logos = fetch_logos(cfg2, raw_teams)
    links = {k: raw_teams[k]["link"] for k in raw_teams if raw_teams[k].get("link")}

    league_url = "https://www.fupa.net/league/" + slug
    return {"ready": True, "key": "d1", "switchLabel": "D I", "title": "SV Empor Berlin D I",
            "kicker": "D-Juniorinnen · Landesliga Berlin · Staffel 1",
            "meta": {"updated": datetime.date.today().isoformat(), "season": "2026/27",
                     "fupa": league_url},
            "config": {"pseudoGames": 4, "iters": 80, "homeAdvFallback": 1.15, "maxGoals": 9},
            "teams": tmeta, "venues": venues, "table": table,
            "matches": emp_matches, "results": results, "fixtures": upcoming,
            "logos": logos, "links": links}


# ------------------------------------------------------------------- main ------
def main():
    cfg = load_config()
    matches = fetch_matches(cfg)
    played, teams, unknown = parse_games(cfg, matches)
    if unknown:
        log("WARNUNG: unbekannte fupa-Vereine (nicht in clubSlugToKey):")
        for u in unknown:
            log("   - " + u)
        die("Bitte config.json (clubSlugToKey) ergänzen und erneut laufen lassen.")

    table = build_table(played, teams)
    others, empor_scores = split_results(cfg, played)
    log("· %d gespielte Spiele  (%d ohne Empor -> results[], %d mit Empor -> matches[])"
        % (len(played), len(others), len(empor_scores)))

    if not consistency_check(table, others, empor_scores, cfg):
        die("Selbstcheck fehlgeschlagen – build.py NICHT verändert.")
    log("· Selbstcheck OK (Torsummen je Team stimmig).")

    log("· lade Vereinslogos …")
    logos = fetch_logos(cfg, teams)

    build_path = os.path.join(ROOT, cfg["buildFile"])
    with open(build_path, encoding="utf-8") as f:
        text = f.read()
    upcoming = parse_upcoming(matches, lambda s: team_key(cfg, s, set()), cfg["emporKey"])
    log("· %d künftige Liga-Ansetzungen (ohne Empor) -> fixtures[]" % len(upcoming))
    text = replace_block(text, "results", render_results(others))
    text = replace_block(text, "fixtures", render_fixtures(upcoming))
    text = replace_block(text, "table", render_table(table))
    text = replace_block(text, "logos", render_logos(logos))
    text = replace_block(text, "links", render_links(teams))
    text, n_scores = patch_scores(text, cfg, empor_scores)

    # D2-Meta: "Stand"-Datum auf heute setzen (D1 wird ohnehin komplett neu generiert).
    # Trifft nur die JS-Objekt-Zeile updated:"YYYY-MM-DD" in LEAGUE_D2, nicht die
    # JSON-Variante "updated": "…" im D1-Block.
    today = datetime.date.today().isoformat()
    text, n_upd = re.subn(r'updated:"\d{4}-\d{2}-\d{2}"', 'updated:"%s"' % today, text, count=1)
    if not n_upd:
        log("  ! D2-Meta: updated-Datum nicht gefunden (Format geändert?)")

    # Zweite Mannschaft (D1) – komplett generiert; Fehler lassen D2 unangetastet.
    d1_info = "übersprungen"
    try:
        d1 = generate_d1(cfg)
        inner = json.dumps(d1, ensure_ascii=False, indent=1)[1:-1]
        text = replace_block(text, "d1", inner + "\n")
        d1_info = "%d Teams, %d Spiele, %d Orte" % (len(d1["teams"]), len(d1["matches"]), len(d1["venues"]))
    except Exception as e:  # noqa: BLE001
        log("  ! D1-Generierung fehlgeschlagen (%s) – D1 bleibt leer, D2 unverändert." % e)

    # Regressions-Guard: der eingebettete D1-Block muss valides JSON sein (fängt eine
    # etwaige Korruption durch die Block-Injektion ab, bevor eine kaputte Seite entsteht).
    mm = re.search(r"// >>> AUTO:d1\n(.*?)\n\s*// <<< AUTO:d1", text, re.DOTALL)
    if mm and '"ready"' in mm.group(1):  # nur den generierten JSON-Block prüfen (nicht den Default)
        try:
            json.loads("{" + mm.group(1).strip().rstrip(",") + "}")
        except Exception as e:  # noqa: BLE001
            die("D1-Block ist kein valides JSON (%s) – build.py NICHT geschrieben." % e)

    with open(build_path, "w", encoding="utf-8") as f:
        f.write(text)

    log("· build.py gepatcht: results=%d, table=%d Zeilen, logos=%d, matches-scores=%d · D1: %s"
        % (len(others), len(table), len(logos), n_scores, d1_info))
    log("Fertig. Jetzt:  docker compose run --rm build")


if __name__ == "__main__":
    main()
