#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Backtest / validation harness for the prediction model (TODO.md · WP2).

Mirrors the shipped vanilla-JS model (template.html: computeRatings/predict) in Python,
pulls all PLAYED league games (with dates) straight from fupa, and does a WALK-FORWARD
evaluation: for each game, predict it using ONLY games from earlier matchdays, then score
the prediction against the real result.

Reports RPS, log-loss, Brier, goal MAE/RMSE and calibration, and compares against naive
baselines (home-always, league-average Poisson). Python stdlib only; Docker:

    docker compose run --rm backtest      # (add the service) or: python3 scraper/backtest.py

NOTE: early in the season there are very few games, so numbers are noisy. The harness is
built now and gains signal as the season progresses.
"""
import datetime
import json
import math
import os
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))


def load_config():
    with open(os.path.join(HERE, "config.json"), encoding="utf-8") as f:
        return json.load(f)


def http_get(url, ua):
    req = urllib.request.Request(url, headers={"User-Agent": ua})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8")


def club_key(cfg, slug):
    return cfg["emporKey"] if slug == cfg["emporClubSlug"] else (slug or "")


def side_key(cfg, side):
    return club_key(cfg, (side or {}).get("clubSlug") or "")


# ----------------------------------------------------------- fupa: played games ---
def fetch_played(cfg, slug):
    """All PLAYED games of a competition as {date, home, away, hg, ag}, plus the full team set.
    Applies the same future-date guard as the scraper."""
    today = datetime.date.today().isoformat()
    ms = json.loads(http_get(cfg["apiBase"] + cfg["matchesPath"].format(slug=slug), cfg["userAgent"]))
    teams, games = set(), []
    for m in ms:
        hk, ak = side_key(cfg, m.get("homeTeam")), side_key(cfg, m.get("awayTeam"))
        if hk:
            teams.add(hk)
        if ak:
            teams.add(ak)
        if m.get("section") != "POST" or m.get("homeGoal") is None or m.get("awayGoal") is None:
            continue
        if not hk or not ak:
            continue
        date = (m.get("kickoff") or "")[:10]
        if date and date > today:  # "played" in the future -> bad data
            continue
        games.append({"date": date, "home": hk, "away": ak, "hg": int(m["homeGoal"]), "ag": int(m["awayGoal"])})
    games.sort(key=lambda g: g["date"])
    return games, sorted(teams)


# ---------------------------------------------------- model (port of the JS) ------
def build_table(games, teams):
    row = {t: {"sp": 0, "g": 0, "u": 0, "v": 0, "gf": 0, "ga": 0} for t in teams}
    for g in games:
        for k, gf, ga in ((g["home"], g["hg"], g["ag"]), (g["away"], g["ag"], g["hg"])):
            r = row[k]
            r["sp"] += 1
            r["gf"] += gf
            r["ga"] += ga
            r["g" if gf > ga else ("u" if gf == ga else "v")] += 1
    return row


def league_avg(table, teams):
    g = sum(table[t]["sp"] for t in teams)
    goals = sum(table[t]["gf"] for t in teams)
    return goals / g if g > 0 else 3.0


def compute_ratings(cfg_model, games, teams, table):
    """Faithful port of computeRatings() from template.html."""
    L = league_avg(table, teams)
    G = games

    def norm(o):
        s = sum(o[t] for t in teams)
        mean = s / len(teams) if teams else 1
        if mean > 0:
            for t in teams:
                o[t] /= mean

    hg = sum(x["hg"] for x in G)
    ag = sum(x["ag"] for x in G)
    H = math.sqrt(hg / max(ag, 0.1)) if (len(G) >= 6 and ag > 0) else cfg_model["homeAdvFallback"]
    H = min(1.5, max(1.0, H))
    if not math.isfinite(H):
        H = cfg_model["homeAdvFallback"]
    mu = sum(x["hg"] + x["ag"] for x in G) / (2 * len(G)) if G else L

    a = {t: 1.0 for t in teams}
    d = {t: 1.0 for t in teams}
    mg = {t: 0 for t in teams}
    for x in G:
        mg[x["home"]] += 1
        mg[x["away"]] += 1
    for _ in range(cfg_model["iters"]):
        an = {t: 0.0 for t in teams}
        ad = {t: 0.0 for t in teams}
        for x in G:
            an[x["home"]] += x["hg"]; ad[x["home"]] += mu * d[x["away"]] * H
            an[x["away"]] += x["ag"]; ad[x["away"]] += mu * d[x["home"]] / H
        for t in teams:
            if ad[t] > 0:
                a[t] = an[t] / ad[t]
        cn = {t: 0.0 for t in teams}
        cd = {t: 0.0 for t in teams}
        for x in G:
            cn[x["home"]] += x["ag"]; cd[x["home"]] += mu * a[x["away"]] / H
            cn[x["away"]] += x["hg"]; cd[x["away"]] += mu * a[x["home"]] * H
        for t in teams:
            if cd[t] > 0:
                d[t] = cn[t] / cd[t]
        norm(a); norm(d)

    k = cfg_model["pseudoGames"]
    att, dfn = {}, {}
    for t in teams:
        w = mg[t] / (mg[t] + k) if (mg[t] + k) else 0
        adjA = w * a[t] + (1 - w)
        adjD = w * d[t] + (1 - w)
        sp = table[t]["sp"]
        wr = sp / (sp + k) if (sp + k) else 0
        rawA = wr * ((table[t]["gf"] / sp if sp else L) / L) + (1 - wr)
        rawD = wr * ((table[t]["ga"] / sp if sp else L) / L) + (1 - wr)
        c = min(1, mg[t] / sp) if sp > 0 else (1 if mg[t] > 0 else 0)
        att[t] = c * adjA + (1 - c) * rawA
        dfn[t] = c * adjD + (1 - c) * rawD
    return {"att": att, "def": dfn, "H": H, "mu": L}


def pois(k, l):
    return math.exp(-l) * (l ** k) / math.factorial(k)


def nb_pmf(k, lam, r):
    """Negative-Binomial PMF mit Mittel lam und Dispersion r (var = lam + lam^2/r).
    r -> inf entspricht Poisson. Für reelles r via log-Gamma."""
    p = r / (r + lam)
    lg = math.lgamma(k + r) - math.lgamma(r) - math.lgamma(k + 1)
    return math.exp(lg + r * math.log(p) + k * math.log(1 - p))


def estimate_r(games):
    """Dispersion r aus bekannten Spielen (Momentenmethode über Tore je Team/Spiel).
    None, wenn nicht überdispersed (dann Poisson)."""
    goals = []
    for g in games:
        goals += [g["hg"], g["ag"]]
    if len(goals) < 6:
        return None
    m = sum(goals) / len(goals)
    v = sum((x - m) ** 2 for x in goals) / len(goals)
    if m <= 0 or v <= m:
        return None
    return m * m / (v - m)


def predict_dist(cfg_model, R, home, away, pmf):
    """1/X/2-Prognose für eine beliebige Tor-Verteilung pmf(k, lam)."""
    L = R["mu"]
    lh = max(.12, L * R["att"].get(home, 1) * R["def"].get(away, 1) * R["H"])
    la = max(.12, L * R["att"].get(away, 1) * R["def"].get(home, 1) / R["H"])
    M = cfg_model["maxGoals"]
    pH = pD = pA = 0.0
    for i in range(M + 1):
        pi = pmf(i, lh)
        for j in range(M + 1):
            p = pi * pmf(j, la)
            if i > j:
                pH += p
            elif i == j:
                pD += p
            else:
                pA += p
    s = pH + pD + pA
    return {"lh": lh, "la": la, "pH": pH / s, "pD": pD / s, "pA": pA / s}


def predict(cfg_model, R, home, away):
    return predict_dist(cfg_model, R, home, away, pois)


# --------------------------------------------------------------- metrics ----------
def outcome(hg, ag):
    return 0 if hg > ag else (1 if hg == ag else 2)  # 0=H,1=D,2=A


def rps(p, y):  # ranked probability score for ordered [H,D,A]; lower is better
    c1p, c2p = p[0], p[0] + p[1]
    c1y = 1 if y == 0 else 0
    c2y = 1 if y in (0, 1) else 0
    return 0.5 * ((c1p - c1y) ** 2 + (c2p - c2y) ** 2)


def brier(p, y):
    return sum((p[i] - (1 if i == y else 0)) ** 2 for i in range(3))


def logloss(p, y):
    return -math.log(max(1e-12, p[y]))


def summarize(name, preds):
    if not preds:
        print("  %-22s (keine Vorhersagen)" % name)
        return
    n = len(preds)
    R = sum(rps(p, y) for p, y, _ in preds) / n
    B = sum(brier(p, y) for p, y, _ in preds) / n
    LL = sum(logloss(p, y) for p, y, _ in preds) / n
    acc = sum(1 for p, y, _ in preds if max(range(3), key=lambda i: p[i]) == y) / n
    print("  %-22s n=%-3d RPS=%.3f  Brier=%.3f  LogLoss=%.3f  Top1-Acc=%.0f%%"
          % (name, n, R, B, LL, 100 * acc))


def goal_metrics(preds_g):
    if not preds_g:
        return
    mae = sum(abs(lh - hg) + abs(la - ag) for lh, la, hg, ag in preds_g) / (2 * len(preds_g))
    rmse = math.sqrt(sum((lh - hg) ** 2 + (la - ag) ** 2 for lh, la, hg, ag in preds_g) / (2 * len(preds_g)))
    print("  %-22s MAE=%.2f Tore/Team  RMSE=%.2f" % ("erwartete Tore (λ)", mae, rmse))


# --------------------------------------------------------------- backtest ---------
def backtest_league(cfg, lg):
    cm = cfg["modelConfig"]
    games, teams = fetch_played(cfg, lg["competitionSlug"])
    print("\n=== %s (%s): %d gespielte Spiele, %d Teams ===" % (lg["key"].upper(), lg["competitionSlug"], len(games), len(teams)))
    model_preds, goal_preds, nb_preds = [], [], []
    base_home, base_avg = [], []
    for i, g in enumerate(games):
        known = [x for x in games if x["date"] < g["date"]]  # nur frühere Spieltage (keine Leakage)
        if not known:
            continue  # ohne Historie keine sinnvolle Prognose
        table = build_table(known, teams)
        R = compute_ratings(cm, known, teams, table)
        pr = predict(cm, R, g["home"], g["away"])
        y = outcome(g["hg"], g["ag"])
        p = [pr["pH"], pr["pD"], pr["pA"]]
        model_preds.append((p, y, g))
        goal_preds.append((pr["lh"], pr["la"], g["hg"], g["ag"]))
        # WP3-Prototyp: gleiches Rating, aber Negative-Binomial-Verteilung (Dispersion aus known)
        r = estimate_r(known)
        if r:
            prnb = predict_dist(cm, R, g["home"], g["away"], lambda k, l: nb_pmf(k, l, r))
            nb_preds.append(([prnb["pH"], prnb["pD"], prnb["pA"]], y, g))
        else:
            nb_preds.append((p, y, g))
        base_home.append(([1.0, 0.0, 0.0], y, g))                 # Heim gewinnt immer
        mu = league_avg(table, teams)                             # Liga-Ø-Poisson (keine Teamstärken)
        Rflat = {"att": {t: 1 for t in teams}, "def": {t: 1 for t in teams}, "H": cm["homeAdvFallback"], "mu": mu}
        pf = predict(cm, Rflat, g["home"], g["away"])
        base_avg.append(([pf["pH"], pf["pD"], pf["pA"]], y, g))
    print("  -- Ergebnis-Prognose (1/X/2) --")
    summarize("Modell (Poisson)", model_preds)
    summarize("Modell (NegBinom)", nb_preds)
    summarize("Baseline Heim-immer", base_home)
    summarize("Baseline Liga-Ø-Poisson", base_avg)
    goal_metrics(goal_preds)
    return model_preds, goal_preds


def main():
    cfg = load_config()
    all_model, all_goal = [], []
    for lg in cfg.get("leagues", []):
        try:
            mp, gp = backtest_league(cfg, lg)
            all_model += mp
            all_goal += gp
        except Exception as e:  # noqa: BLE001
            print("  ! %s fehlgeschlagen: %s" % (lg.get("key"), e))
    print("\n=== GESAMT (alle Ligen) ===")
    summarize("Modell", all_model)
    goal_metrics(all_goal)
    if len(all_model) < 15:
        print("\nHinweis: sehr wenige Vorhersagen (%d) – Zahlen noch stark rausch-behaftet."
              " Aussagekraft wächst über die Saison." % len(all_model))


if __name__ == "__main__":
    main()
