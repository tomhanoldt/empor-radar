// The shipped client (Spielplan, Karte, Tabelle, Ligaspiele + opponent-adjusted prediction).
// SOURCE FILE: build.ts strips the types (Bun.Transpiler, no bundling/wrapping) and inlines the
// resulting vanilla JS into template.html at the __CLIENT__ marker, so it runs in the same global
// classic-script scope as the generated data block (LEAGUES/SCRAPED_LOGOS/DISTRICTS) and inline
// on* handlers keep resolving to these top-level functions - exactly as before.
// Data-block globals + iOS gesture typing: see globals.d.ts. Data shapes: see types.ts.

import type {
  League, Team, Venue, ModelConfig, DecoratedMatch, MatchStatus, MatchLike, ExtraGame,
  LeagueGameRow, TeamGameRow, Prediction, EmporView, StandingRow, Ratings, StrengthInfo,
  StatLine, TableViewRow, FormEntry,
} from "./types.ts";

/** A non-league game/tournament after light decoration (parsed date + kickoff instant + status). */
interface DecoratedExtra extends ExtraGame { dt: Date; kt: number; played: boolean; future: boolean }
/** One row of the schedule view: a league match or a non-league extra. */
type ScheduleItem = DecoratedMatch | DecoratedExtra;
function isExtra(x: ScheduleItem): x is DecoratedExtra { return "comp" in x; }

/* ============================ Engine ============================ */
const $ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document): E => root.querySelector(sel) as E;
const el = (t: string, c?: string, h?: string): HTMLElement => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
/** Event target as an element (all our handlers fire on elements). */
const et = (e: Event): HTMLElement => e.target as HTMLElement;
/* Active league (D1/D2) - switchable via the title; state in localStorage. */
let DATA: League, T: Record<string, Team>, V: Record<string, Venue>, CFG: ModelConfig,
  MATCHES: DecoratedMatch[], EXTRA: DecoratedExtra[] = [], RAT: Ratings | null = null, STAND: StandingRow[] | null = null,
  SHEETGAMES: MatchLike[] = [], activeLeague = "d2", selMatch: number | null = null, selVenue: string | null = null;
// Spielplan filter: "all" (league + non-league/tournaments) | "liga" (league only). Per-viewer.
let SPFILTER: string = (() => { try { return localStorage.getItem("empor-spfilter") || "all"; } catch { return "all"; } })();
function leagueAvailable(k: string): boolean { const L = LEAGUES[k]; return !!(L && L.teams && Object.keys(L.teams).length); }
function loadLeague(key: string): void {
  let eff = key;
  if (!leagueAvailable(eff)) { const first = LEAGUES_LIST.find(l => leagueAvailable(l.key)); if (!first) return; eff = first.key; }
  activeLeague = eff; DATA = LEAGUES[eff];
  T = DATA.teams; V = DATA.venues; CFG = DATA.config;
  for (const k in SCRAPED_LOGOS) { if (T[k]) T[k].logo = SCRAPED_LOGOS[k]; }
  const links = DATA.links || {}; for (const k in links) { if (T[k]) T[k].fupa = links[k]; }
  const fb = DATA.fussball || {}; for (const k in fb) { if (T[k]) T[k].fb = fb[k]; }
  STAND = null; MATCHES = decorateMatches(); EXTRA = decorateExtra(); RAT = computeRatings(); selMatch = null; selVenue = null;
  loadMapState(); // Karten-Zoom/-Pan je Liga getrennt
}
const MONTH = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const DOW = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const parseDate = (s: string): Date => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const pad2 = (n: number): string => String(n).padStart(2, "0");

/** A single played game reduced to the fields the model needs. */
interface PlayedLite { home: string; away: string; hs: number; as: number }

/* --- Negative-Binomial prediction with opponent-adjusted strength (Poisson fallback) --- */
function fact(n: number): number { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; }
function pois(k: number, l: number): number { return Math.exp(-l) * (l ** k) / fact(k); }
/* Negative Binomial (captures the overdispersion of high-scoring youth games). Dispersion r
   estimated from the known goals (method of moments); without overdispersion -> Poisson fallback.
   Spiegelt scraper-ts/src/models (nbPmf/estimateR), abgesichert durch den Parity-Test. */
function lgammaf(x: number): number {
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgammaf(1 - x);
  const z = x - 1; let a = c[0]; const t = z + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}
function nbin(k: number, lam: number, r: number): number { const p = r / (r + lam); return Math.exp(lgammaf(k + r) - lgammaf(r) - lgammaf(k + 1) + r * Math.log(p) + k * Math.log(1 - p)); }
function estimateDisp(G: PlayedLite[]): number | null {
  const goals: number[] = []; G.forEach(g => { goals.push(g.hs, g.as); });
  if (goals.length < 6) return null;
  const m = goals.reduce((s, x) => s + x, 0) / goals.length;
  const v = goals.reduce((s, x) => s + (x - m) * (x - m), 0) / goals.length;
  if (m <= 0 || v <= m) return null;
  return m * m / (v - m);
}
function tableRow(key: string): StatLine { return standings().find(x => x.team === key) || { sp: 0, g: 0, u: 0, v: 0, gf: 0, ga: 0 }; }
function leagueAvg(): number { let g = 0, goals = 0; standings().forEach(t => { g += t.sp; goals += t.gf; }); return g > 0 ? goals / g : 3; }

/* All known individual results: other league games (results[]) + Empor's played (matches[]) */
function allGames(): PlayedLite[] {
  const g: PlayedLite[] = [];
  (DATA.results || []).forEach(r => { if (r && r.hs != null && r.as != null && T[r.home] && T[r.away]) g.push({ home: r.home, away: r.away, hs: +r.hs, as: +r.as }); });
  DATA.matches.forEach(m => { if (m.score) g.push({ home: m.home, away: m.away, hs: m.score[0], as: m.score[1] }); });
  return g;
}
/* Compute the table client-side from all played games (mirrors the scraper's buildTable) -
   nothing pre-generated anymore. Cached in STAND, reset in loadLeague. */
function computeStandings(): StandingRow[] {
  const rows: Record<string, StandingRow> = {}; Object.keys(T).forEach(t => { rows[t] = { team: t, sp: 0, g: 0, u: 0, v: 0, gf: 0, ga: 0 }; });
  allGames().forEach(gm => {
    ([[gm.home, gm.hs, gm.as], [gm.away, gm.as, gm.hs]] as [string, number, number][]).forEach(([k, gf, ga]) => {
      const r = rows[k]; if (!r) return;
      r.sp++; r.gf += gf; r.ga += ga;
      if (gf > ga) r.g++; else if (gf === ga) r.u++; else r.v++;
    });
  });
  return Object.values(rows).sort((a, b) => {
    const pa = a.g * 3 + a.u, pb = b.g * 3 + b.u;
    return pb - pa || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.team.localeCompare(b.team);
  });
}
function standings(): StandingRow[] { if (!STAND) STAND = computeStandings(); return STAND; }
/* Iteratively solved attack/defense strength that accounts for WHOM the goals were scored against.
   Blended with the pure table goals depending on how many individual games are known. */
function computeRatings(): Ratings {
  const teams = Object.keys(T);
  const G = allGames();
  const L = leagueAvg();
  const norm = (o: Record<string, number>): void => { let s = 0, n = 0; teams.forEach(t => { s += o[t]; n++; }); const mean = n ? s / n : 1; if (mean > 0) teams.forEach(t => { o[t] /= mean; }); };
  // data-driven home advantage (damped), otherwise fallback
  let hg = 0, ag = 0; G.forEach(x => { hg += x.hs; ag += x.as; });
  let H = (G.length >= 6 && ag > 0) ? Math.sqrt(hg / Math.max(ag, 0.1)) : CFG.homeAdvFallback;
  H = Math.min(1.5, Math.max(1.0, H)); if (!Number.isFinite(H)) H = CFG.homeAdvFallback;
  const mu = G.length ? G.reduce((s, x) => s + x.hs + x.as, 0) / (2 * G.length) : L;
  const a: Record<string, number> = {}, d: Record<string, number> = {}, mg: Record<string, number> = {}; teams.forEach(t => { a[t] = 1; d[t] = 1; mg[t] = 0; });
  G.forEach(x => { mg[x.home]++; mg[x.away]++; });
  for (let it = 0; it < CFG.iters; it++) {
    const an: Record<string, number> = {}, ad: Record<string, number> = {}; teams.forEach(t => { an[t] = 0; ad[t] = 0; });
    G.forEach(x => {
      an[x.home] += x.hs; ad[x.home] += mu * d[x.away] * H;      // Heim greift an (Heimbonus)
      an[x.away] += x.as; ad[x.away] += mu * d[x.home] / H;      // Gast greift an (gedämpft)
    });
    teams.forEach(t => { if (ad[t] > 0) a[t] = an[t] / ad[t]; });
    const cn: Record<string, number> = {}, cd: Record<string, number> = {}; teams.forEach(t => { cn[t] = 0; cd[t] = 0; });
    G.forEach(x => {
      cn[x.home] += x.as; cd[x.home] += mu * a[x.away] / H;      // Heim kassiert Gast-Angriff
      cn[x.away] += x.hs; cd[x.away] += mu * a[x.home] * H;      // Gast kassiert Heim-Angriff
    });
    teams.forEach(t => { if (cd[t] > 0) d[t] = cn[t] / cd[t]; });
    norm(a); norm(d);
  }
  const k = CFG.pseudoGames, att: Record<string, number> = {}, def: Record<string, number> = {}, cover: Record<string, number> = {};
  teams.forEach(t => {
    // gegner-adjustiert, Richtung 1 gezogen nach Anzahl bekannter Einzelspiele
    const w = mg[t] / (mg[t] + k);
    const adjA = w * a[t] + (1 - w), adjD = w * d[t] + (1 - w);
    // pure table strength (all games, but without opponent weighting), also shrunk
    const r = tableRow(t), sp = r.sp;
    const wr = sp / (sp + k);
    const rawA = wr * ((sp ? r.gf / sp : L) / L) + (1 - wr), rawD = wr * ((sp ? r.ga / sp : L) / L) + (1 - wr);
    // blend: the more complete the individual results, the stronger the opponent-adjusted view
    const c = sp > 0 ? Math.min(1, mg[t] / sp) : (mg[t] > 0 ? 1 : 0);
    cover[t] = c;
    att[t] = c * adjA + (1 - c) * rawA;
    def[t] = c * adjD + (1 - c) * rawD;
  });
  return { att, def, H, mu: L, mg, cover, ngames: G.length, r: estimateDisp(G) };
}
function strengthOf(key: string): StrengthInfo { const r = RAT || computeRatings(); return { att: r.att[key] ?? 1, def: r.def[key] ?? 1, games: tableRow(key).sp, mg: r.mg[key] || 0, cover: r.cover[key] || 0, L: r.mu }; }
function predict(homeKey: string, awayKey: string): Prediction {
  if (!RAT) RAT = computeRatings();
  const R = RAT, L = R.mu;
  let lh = L * (R.att[homeKey] ?? 1) * (R.def[awayKey] ?? 1) * R.H;
  let la = L * (R.att[awayKey] ?? 1) * (R.def[homeKey] ?? 1) / R.H;
  lh = Math.max(.12, lh); la = Math.max(.12, la);
  const M = CFG.maxGoals; let pH = 0, pD = 0, pA = 0;
  const rr = R.r;
  const pm = rr ? (k: number, l: number) => nbin(k, l, rr) : (k: number, l: number) => pois(k, l);
  for (let i = 0; i <= M; i++) for (let j = 0; j <= M; j++) { const p = pm(i, lh) * pm(j, la); if (i > j) pH += p; else if (i === j) pD += p; else pA += p; }
  const s = pH + pD + pA; pH /= s; pD /= s; pA /= s;
  const games = Math.min(tableRow(homeKey).sp, tableRow(awayKey).sp);
  return { lh, la, pH, pD, pA, games, exp: [Math.round(lh), Math.round(la)] };
}
// Empor-Sicht
function emporView(m: MatchLike): EmporView {
  const p = predict(m.home, m.away);
  const emHome = m.home === "empor";
  const win = emHome ? p.pH : p.pA, loss = emHome ? p.pA : p.pH, draw = p.pD;
  const opp = emHome ? m.away : m.home;
  // exp stays in home:away order - consistent with the header "Heim - Auswärts"
  // and with the played result (m.score = [home,away]).
  return { win, draw, loss, opp, exp: p.exp, games: p.games, emHome };
}
function difficulty(win: number): number { // 1 leicht .. 5 sehr schwer
  if (win >= .55) return 1; if (win >= .42) return 2; if (win >= .30) return 3; if (win >= .20) return 4; return 5;
}
const DIFF_LABEL = ["", "Machbar", "Ausgeglichen", "Fordernd", "Schwer", "Sehr schwer"];
function confLabel(g: number): string { return g <= 1 ? "niedrig" : g <= 3 ? "mittel" : "hoch"; }
const pct = (x: number): number => Math.round(x * 100);

/* --- Status per game (time-based; "next" switches automatically ~3 h after kickoff) --- */
function decorateMatches(): DecoratedMatch[] {
  const now = Date.now();
  const list: DecoratedMatch[] = DATA.matches.map(m => ({
    ...m, dt: parseDate(m.date), kt: matchInstant(m.date, m.time).getTime(),
    played: false, future: false, status: "done" as MatchStatus,
  })).sort((a, b) => a.kt - b.kt);
  let nextIdx = -1;
  list.forEach((m, i) => {
    m.played = !!m.score;
    m.future = !m.played && m.kt >= now - 48e5; // bis Spielende (Anpfiff + 80 min) noch "aktuell"
    if (m.future && nextIdx < 0) nextIdx = i;
  });
  let rank = 0;
  list.forEach((m, i) => {
    if (m.played) m.status = "done";
    else if (i === nextIdx) { m.status = "next"; m.rank = 0; rank = 1; }
    else if (m.future) { m.status = "later"; m.rank = rank++; }
    else m.status = "done"; // Vergangenheit ohne Ergebnis
  });
  return list;
}

/* Non-league games / tournaments: light decoration (parsed date + kickoff instant + played/future).
   Kept OUT of MATCHES so the table/model/map/Ligaspiele stay strictly league-only. */
function decorateExtra(): DecoratedExtra[] {
  const now = Date.now();
  return (DATA.extra || []).map(e => {
    const kt = matchInstant(e.date, e.time || "00:00").getTime();
    const played = !!e.score;
    return { ...e, dt: parseDate(e.date), kt, played, future: !played && kt >= now - 48e5 };
  }).sort((a, b) => a.kt - b.kt);
}
/* The single next upcoming game across league + non-league (chronological) - for the spotlight. */
function firstUpcoming(): ScheduleItem | null {
  const all: ScheduleItem[] = [...MATCHES, ...EXTRA].sort((a, b) => a.kt - b.kt);
  return all.find(m => m.future) || null;
}
/* Neutral monogram badge for a non-league opponent / tournament (no crest in the league data). */
function extraBadge(name: string, size?: number): string {
  const s = size || 30;
  const words = (name || "").replace(/[^0-9A-Za-zÄÖÜäöüß ]/g, "").trim().split(/\s+/).filter(Boolean);
  const mono = (words.length >= 2 ? words.slice(0, 2).map(w => w[0]).join("") : (words[0] || "·").slice(0, 2)).toUpperCase();
  return `<span class="badge-logo extra-badge" style="width:${s}px;height:${s}px;font-size:${s * 0.36}px">${mono}</span>`;
}
/* Small competition chip ("Pokal" / "Freundschaft" / "Turnier" / "Ligaspiel"). */
function compTag(label: string): string { return `<span class="comp-tag">${label}</span>`; }

/* --- Einfarbige Icons (currentColor) --- */
const ICON: Record<string, string> = {
  cal: '<path d="M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.4V12l3.1 2"/>',
  pin: '<path d="M12 21s6.4-5.5 6.4-10.3A6.4 6.4 0 0 0 5.6 10.7C5.6 15.5 12 21 12 21Z"/><circle cx="12" cy="10.4" r="2.3"/>',
  nav: '<path d="M3 11 22 2l-9 19-2-8-8-2Z"/>',
  share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8 15.7 6.4M8.3 13.2l7.4 4.4"/>',
  theme: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17Z" fill="currentColor" stroke="none"/>',
  check: '<path d="M4 12.5 9 17.5 20 6.5"/>',
  swap: '<path d="M7 4 3 8l4 4"/><path d="M3 8h13"/><path d="M17 20l4-4-4-4"/><path d="M21 16H8"/>',
  ext: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M17 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h6"/>',
  warn: '<path d="M12 3.2 2.2 20.2h19.6L12 3.2Z"/><path d="M12 9.6v4.6"/><circle cx="12" cy="17.4" r=".9" fill="currentColor" stroke="none"/>',
};
function ic(n: string, s?: number): string { const sz = s || 16; return `<svg class="ic" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`; }
// External link (fussball.de) - only if a URL is present.
function fbLink(url: string | undefined, label: string): string { return url ? `<a class="extlink" href="${url}" target="_blank" rel="noopener">${ic('ext', 14)} ${label}</a>` : ""; }

function logoBadge(key: string, size?: number): string {
  const t = T[key]; const s = size || 34;
  if (t.logo) { // optionales Vereinslogo (nur als data:-URI, siehe Hinweis im DATA-Block); sonst Monogramm
    return `<span class="badge-logo has-img" style="width:${s}px;height:${s}px" data-team="${key}"><img src="${t.logo}" alt="${t.name}"></span>`;
  }
  return `<span class="badge-logo" style="background:${t.color};width:${s}px;height:${s}px;font-size:${s * 0.38}px" data-team="${key}">${t.short.slice(0, 3)}</span>`;
}

/* Venue helpers: robust against a missing venue (the scraper can return venue:null,
   e.g. when fupa has no coordinates for an opponent ground). */
function venueDir(key: string | null): string { const v = key && V[key]; return v ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(v.address)}` : ""; }
function venueLabel(key: string | null): string { const v = key && V[key]; return v ? v.name.replace(/\s*\(.*\)/, '') : "Ort noch offen"; }
/** Options for {@link venueLink}. */
interface VenueLinkOpt { variant?: "text" | "btn" | "route"; stop?: boolean; sz?: number }
// Unified venue-link creation - ALL venue/route links go through here.
// opt.variant: "text" (Standard, .venuelink) · "btn" (.btn ghost) · "route" (prominenter Route-Button).
// opt.stop: onclick stopPropagation · opt.sz: icon size (only "text").
function venueLink(key: string | null, opt?: VenueLinkOpt): string {
  const o = opt || {};
  const dir = venueDir(key), lbl = venueLabel(key), oc = o.stop ? ' onclick="event.stopPropagation()"' : '';
  if (o.variant === "route")
    return dir ? `<a class="btn primary" style="margin:14px 0 6px;background:var(--brand);color:#fff" href="${dir}" target="_blank" rel="noopener"${oc}>${ic('nav')} Route in Google Maps öffnen</a>`
      : `<span class="btn primary" style="margin:14px 0 6px;opacity:.7">${ic('nav')} Ort noch offen</span>`;
  if (o.variant === "btn")
    return dir ? `<a class="btn ghost" href="${dir}" target="_blank" rel="noopener"${oc}>${ic('pin')} ${lbl}</a>`
      : `<span class="btn ghost" style="opacity:.7">${ic('pin')} Ort noch offen</span>`;
  return dir ? `<a class="venuelink" href="${dir}" target="_blank" rel="noopener"${oc}>${ic('pin', o.sz || 15)} ${lbl}</a>`
    : `${ic('pin', o.sz || 15)} ${lbl}`;
}

/* ============================ Spotlight ============================ */
function renderSpot(): void {
  const next = firstUpcoming();
  const mount = $("#spotMount");
  if (!next) { mount.innerHTML = `<div class="spot"><span class="spot-eyebrow">Saison</span><div class="match" style="margin-top:12px">Keine weiteren Spiele geplant.</div></div>`; return; }
  const d = next.dt;
  // Non-league / tournament next game: show the kind, no forecast.
  if (isExtra(next)) {
    const head = next.empHome === null
      ? `<span class="team">${extraBadge(next.opp, 30)} ${next.opp}</span>`
      : `<span class="team">${logoBadge("empor", 30)} ${T.empor.name}</span><span class="vs">gegen</span><span class="team">${extraBadge(next.opp, 30)} ${next.opp}</span>`;
    mount.innerHTML = `
    <div class="spot" onclick="openExtraDetail(${EXTRA.indexOf(next)})" style="cursor:pointer" title="Für Details tippen">
      <div class="spot-head"><span class="spot-eyebrow"><b></b> Nächstes · ${next.comp}</span></div>
      <div class="match">${head}</div>
      <div class="spot-grid">
        <div class="when">
          <span>${ic('cal', 15)} ${DOW[d.getDay()]}, ${d.getDate()}. ${MONTH[d.getMonth()]} ${d.getFullYear()}</span>
          ${next.time ? `<span>${ic('clock', 15)} ${localTime(next.date, next.time)}</span>` : ""}
          <span class="cd-pill" id="cdPill" hidden></span>
        </div>
        <div class="spot-xmeta">${compTag(next.comp)}${next.note ? `<span class="xnote">${next.note}</span>` : ""}</div>
      </div>
      <div class="cta">${venueLink(next.venue, { variant: "btn", stop: true })}</div>
    </div>`;
    return;
  }
  const ev = emporView(next);
  mount.innerHTML = `
  <div class="spot" onclick="showNextDetail()" style="cursor:pointer" title="Für Prognose-Details tippen">
    <div class="spot-head">
      <span class="spot-eyebrow"><b></b> Nächstes Spiel · ${DIFF_LABEL[difficulty(ev.win)]}</span>
      ${compTag("Ligaspiel")}
    </div>
    <div class="match">
      <span class="team" style="cursor:pointer" onclick="event.stopPropagation();openTeam('${next.home}')">${logoBadge(next.home, 30)} ${T[next.home].name}</span>
      <span class="vs">gegen</span>
      <span class="team" style="cursor:pointer" onclick="event.stopPropagation();openTeam('${next.away}')">${logoBadge(next.away, 30)} ${T[next.away].name}</span>
    </div>
    <div class="spot-grid">
      <div class="when">
        <span>${ic('cal', 15)} ${DOW[d.getDay()]}, ${d.getDate()}. ${MONTH[d.getMonth()]} ${d.getFullYear()}</span>
        ${next.time ? `<span>${ic('clock', 15)} ${localTime(next.date, next.time)}</span>` : ""}
        <span class="cd-pill" id="cdPill" hidden></span>
      </div>
      <div class="spot-odds">
        <div class="odds-labels"><span>Sieg</span><span>Unent.</span><span>Nieder.</span></div>
        <div class="odds" title="Für Prognose-Details tippen">
          <div class="w" style="flex:${Math.max(ev.win, .06)}">${pct(ev.win)}%</div>
          <div class="d" style="flex:${Math.max(ev.draw, .06)}">${pct(ev.draw)}%</div>
          <div class="l" style="flex:${Math.max(ev.loss, .06)}">${pct(ev.loss)}%</div>
        </div>
      </div>
    </div>
    <div class="cta">
      ${venueLink(next.venue, { variant: "btn", stop: true })}
      <button class="btn ghost" onclick="event.stopPropagation();showNextDetail()">Head 2 Head</button>
    </div>
  </div>`;
}

/* ============================ Countdown (live pill in the next-game box) ============================ */
let cdTimer: number | null = null;
function renderCountdown(): void {
  if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
  const pill = $("#cdPill"); if (!pill) return;
  const next = firstUpcoming();
  if (!next || !next.time) { pill.hidden = true; return; } // no countdown without a kickoff time
  pill.hidden = false;
  const kick = matchInstant(next.date, next.time);
  const GAMEDUR = 48e5; // 80 min Live-Fenster (Spiel-Ende spätestens), danach "Beendet"
  function tick(): void {
    const diff = kick.getTime() - Date.now();
    pill.classList.remove("live", "done", "soon");
    if (diff > 0) {                        // Countdown
      if (diff < 36e5) pill.classList.add("soon"); // < 1 h -> orange
      let txt: string;
      if (diff > 864e5) { const hT = Math.ceil(diff / 36e5); const d = Math.floor(hT / 24), h = hT % 24; txt = `${d} ${d === 1 ? 'Tag' : 'Tage'} ${pad2(h)} Std`; } // Stunden aufrunden (Rest-Minuten zählen als angefangene Stunde)
      else { const h = Math.floor(diff / 36e5), m = Math.floor((diff % 36e5) / 6e4); txt = `${pad2(h)} Std ${pad2(m)} Min`; }
      pill.innerHTML = `${ic('clock', 14)} <span class="cd-lab">Anpfiff in</span> <span class="cd-n">${txt}</span>`;
    } else if (diff > -GAMEDUR) {          // Live
      pill.classList.add("live");
      pill.innerHTML = `<span class="cd-dot"></span> Live`;
    } else {                           // Beendet
      pill.classList.add("done");
      pill.innerHTML = `${ic('check', 14)} Beendet`;
    }
  }
  tick(); cdTimer = setInterval(tick, 1000);
}

/* ============================ Match-Liste ============================ */
const NEXTMARK = `<div class="nextmark" title="Nächstes Spiel"><svg viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l7 7-7 7"/><path d="M15 5l7 7-7 7"/></svg><span class="lab">Nächstes</span></div>`;
function renderList(): void {
  const box = $("#mlist"); box.innerHTML = "";
  // Spielplan shows league games, plus non-league games + tournaments unless filtered to "liga".
  const items: ScheduleItem[] = (SPFILTER === "liga" ? [...MATCHES] : [...MATCHES, ...EXTRA]).sort((a, b) => a.kt - b.kt);
  const nextItem = firstUpcoming(); // the single overall next game (league or non-league)
  let rueckIns = false;
  items.forEach((item) => {
    const d = item.dt, isNext = item === nextItem;

    if (isExtra(item)) { // non-league game / tournament row (no forecast, not clickable to a team)
      const xi = EXTRA.indexOf(item);
      const row = el("div", "mrow extra");
      if (isNext) row.classList.add("next");
      let right = "";
      if (item.played && item.score) {
        // Same look as league rows: Empor-perspective score + win/loss/draw colour. Tournaments
        // (empHome === null) have no Empor side, so show the raw score with a neutral colour.
        const [h, a] = item.score;
        const kg = item.empHome === false ? a : h, og = item.empHome === false ? h : a;
        const rc = item.empHome === null ? "draw" : kg > og ? "win" : kg < og ? "loss" : "draw";
        right = `<div class="score ${rc}">${item.empHome === null ? `${h}:${a}` : `${kg}:${og}`}</div>`;
      } else if (isNext) right = NEXTMARK;
      const ha = item.empHome === null ? "" : `<span class="ha ${item.empHome ? 'home' : 'away'}">${item.empHome ? 'Heim' : 'Auswärts'}</span>`;
      row.innerHTML = `
        <div class="mdate"><span class="dow">${DOW[d.getDay()]}</span><span class="d">${d.getDate()}</span><span class="mo">${MONTH[d.getMonth()]}</span></div>
        <div class="mmain">
          <div class="mopp">${extraBadge(item.opp, 24)}<span class="oname">${item.opp}</span></div>
          <div class="mmeta">${compTag(item.comp)}${ha}${item.time ? `<span class="mtime">${ic('clock', 13)} ${localTime(item.date, item.time)}</span>` : ""}${item.venue ? `<span class="mvenue">${ic('pin', 13)} ${venueLabel(item.venue)}</span>` : ""}</div>
        </div>
        <div class="mright">${right}</div>`;
      row.addEventListener("click", () => openExtraDetail(xi));
      box.appendChild(row);
      return;
    }

    const m = item, mi = MATCHES.indexOf(m);
    if (m.rueck && !rueckIns) { rueckIns = true; box.appendChild(el("div", "mround-sep", "Rückrunde")); }
    const row = el("div", "mrow"); row.dataset.idx = String(mi);
    if (selMatch === mi) row.classList.add("sel");
    if (isNext) row.classList.add("next");
    const emHome = m.home === "empor", opp = emHome ? m.away : m.home;
    let right = "";
    if (m.played && m.score) {
      const kg = emHome ? m.score[0] : m.score[1], og = emHome ? m.score[1] : m.score[0];
      const rc = kg > og ? "win" : kg < og ? "loss" : "draw";
      right = `<div class="score ${rc}">${kg}:${og}</div>`;
    } else if (isNext) {
      right = NEXTMARK;
    } else {
      const ev = emporView(m);
      right = `<div class="mwin" data-detail="1" title="Prognose-Details"><div class="bar"><i class="w" style="width:${pct(ev.win)}%"></i><i class="d" style="width:${pct(ev.draw)}%"></i><i class="l" style="width:${pct(ev.loss)}%"></i></div><span class="pct">${pct(ev.win)}%</span></div>`;
    }
    row.innerHTML = `
      <div class="mdate"><span class="dow">${DOW[d.getDay()]}</span><span class="d">${d.getDate()}</span><span class="mo">${MONTH[d.getMonth()]}</span></div>
      <div class="mmain">
        <div class="mopp">${logoBadge(opp, 24)}<span class="oname tname" data-team="${opp}">${T[opp].name}</span></div>
        <div class="mmeta"><span class="ha ${emHome ? 'home' : 'away'}">${emHome ? 'Heim' : 'Auswärts'}</span>${m.time ? `<span class="mtime">${ic('clock', 13)} ${localTime(m.date, m.time)}</span>` : ""}<span class="mvenue">${ic('pin', 13)} ${venueLabel(m.venue)}</span></div>
      </div>
      <div class="mright">${right}</div>`;
    row.addEventListener("click", e => {
      const tn = et(e).closest<HTMLElement>("[data-team]"); if (tn) { openTeam(tn.dataset.team!); return; }
      if (!m.played && et(e).closest(".mwin")) { openMatchDetail(m); return; }
      selectMatch(mi, true);
    });
    box.appendChild(row);
  });
}
// Schedule box: on desktop match the height to the map panel (same size side by side),
// otherwise 62vh (CSS). Optionally scroll the current/next game vertically into the middle.
function layoutSchedule(center: boolean): void {
  requestAnimationFrame(() => {
    const box = $("#mlist"); if (!box) return;
    const mapMount = $("#mapMount"), mapPanel = mapMount && mapMount.closest<HTMLElement>(".panel");
    if (window.matchMedia("(min-width:821px)").matches && mapPanel && mapPanel.offsetHeight > 0) {
      const panel = box.closest<HTMLElement>(".panel"), ph = panel && panel.querySelector<HTMLElement>(".ph");
      box.style.maxHeight = Math.max(240, mapPanel.offsetHeight - (ph ? ph.offsetHeight : 0) - 2) + "px";
    } else { box.style.maxHeight = ""; }
    if (center) {
      const row = box.querySelector<HTMLElement>(".mrow.sel") || box.querySelector<HTMLElement>(".mrow.next");
      if (row) {
        const br = box.getBoundingClientRect(), rr = row.getBoundingClientRect();
        box.scrollTop += (rr.top - br.top) - (box.clientHeight / 2) + (rr.height / 2);
      }
    }
  });
}

/* ============================ Map ============================ */
const MAP_W = 620, MAP_H = 520;
let proj: ((lng: number, lat: number) => [number, number]) | null = null;
const MAP_ZMAX = 6;
let mapZoom = 1, panX = 0, panY = 0;
function saveMapState(): void { try { localStorage.setItem("empor-map-" + activeLeague, JSON.stringify({ z: mapZoom, x: Math.round(panX), y: Math.round(panY) })); } catch { } }
function loadMapState(): void {
  mapZoom = 1; panX = 0; panY = 0;
  try {
    const s = JSON.parse(localStorage.getItem("empor-map-" + activeLeague) || "{}");
    if (s.z >= 1 && s.z <= MAP_ZMAX) mapZoom = s.z; if (typeof s.x === "number") panX = s.x; if (typeof s.y === "number") panY = s.y;
  } catch { }
}
function setMapZoom(z: number): void {
  const p = mapZoom; mapZoom = Math.max(1, Math.min(MAP_ZMAX, Math.round(z * 10) / 10));
  if (mapZoom === 1) { panX = 0; panY = 0; } else { panX *= mapZoom / p; panY *= mapZoom / p; }
  saveMapState(); renderMap();
}
function buildProjection(): void {
  // Fit to the bounding box of the venues + padding, aspect-correct (near-Mercator via cos(lat))
  const lat0 = 52.53, kx = Math.cos(lat0 * Math.PI / 180);
  // Frame to the recognizable Berlin shape (district bounds) + some surroundings, so every
  // marker sits at its real position (venues just outside, e.g. Hohen Neuendorf, at the edge).
  // Don't blow up to a single northern outlier.
  // Only frame venues with a marker (Empor league games + non-league games/tournaments) - other
  // teams' home grounds in the venues dict (for the popover) must not stretch the map.
  const vs = Object.keys(V).filter(k => MATCHES.some(m => m.venue === k) || EXTRA.some(x => x.venue === k)).map(k => V[k]);
  const B = (DISTRICTS.bounds && DISTRICTS.bounds.length === 4) ? DISTRICTS.bounds : [13.088, 52.338, 13.761, 52.676];
  let minLng = Math.min(B[0], ...vs.map(v => v.lng)), maxLng = Math.max(B[2], ...vs.map(v => v.lng));
  let minLat = Math.min(B[1], ...vs.map(v => v.lat)), maxLat = Math.max(B[3], ...vs.map(v => v.lat));
  const padLng = (maxLng - minLng) * 0.06 + 0.008, padLat = (maxLat - minLat) * 0.06 + 0.008;
  minLng -= padLng; maxLng += padLng; minLat -= padLat; maxLat += padLat;
  const wx = (l: number): number => l * kx;
  const wMinX = wx(minLng), wMaxX = wx(maxLng), wMinY = minLat, wMaxY = maxLat;
  const spanX = wMaxX - wMinX, spanY = wMaxY - wMinY;
  const scale = Math.min(MAP_W / spanX, MAP_H / spanY);
  const offX = (MAP_W - spanX * scale) / 2, offY = (MAP_H - spanY * scale) / 2;
  proj = (lng: number, lat: number): [number, number] => {
    let x = (wx(lng) - wMinX) * scale + offX;
    let y = MAP_H - ((lat - wMinY) * scale + offY);
    // Zoom around the map center: scales only the positions; marker/text sizes stay fixed.
    x = (x - MAP_W / 2) * mapZoom + MAP_W / 2;
    y = (y - MAP_H / 2) * mapZoom + MAP_H / 2;
    return [x, y];
  };
}
/** A map marker for a venue: its league games + non-league games/tournaments there, and the class
 *  driving size/color. "extra" = a venue with ONLY non-league games (tournament/friendly). */
interface VenueMark { cls: "next" | "later" | "past" | "extra"; rank: number; league: DecoratedMatch[]; extra: DecoratedExtra[] }
function venueMark(key: string): VenueMark {
  const league = MATCHES.filter(m => m.venue === key);
  const extra = EXTRA.filter(x => x.venue === key);
  const upcoming = league.filter(m => m.status === "next" || m.status === "later").sort((a, b) => a.dt.getTime() - b.dt.getTime());
  if (upcoming.some(m => m.status === "next")) return { cls: "next", rank: 0, league, extra };
  if (upcoming.length) return { cls: "later", rank: Math.min(...upcoming.map(m => m.rank ?? 9)), league, extra };
  if (league.length) return { cls: "past", rank: 99, league, extra };
  return { cls: "extra", rank: 98, league, extra }; // only non-league games/tournaments at this venue
}
function renderMap(): void {
  buildProjection();
  const P = proj!;
  let paths = "";
  DISTRICTS.polys.forEach(poly => {
    const d = "M" + poly.map(([lng, lat]) => { const [x, y] = P(lng, lat); return x.toFixed(1) + " " + y.toFixed(1); }).join("L") + "Z";
    paths += `<path class="dpath" d="${d}"/>`;
  });
  let marks = "";
  Object.keys(V).forEach(key => {
    const mk = venueMark(key); if (!mk.league.length && !mk.extra.length) return;
    const [x, y] = P(V[key].lng, V[key].lat);
    const isSel = selVenue === key;
    let r = mk.cls === "next" ? 12 : mk.cls === "later" ? Math.max(6, 11 - mk.rank * 1.6) : mk.cls === "extra" ? 7 : 6;
    if (isSel) r += 2;
    const selp = isSel ? "selp" : "";
    const ring = mk.cls === "next" ? `<circle class="ring" cx="${x}" cy="${y}" r="12"/>` : "";
    const sel = isSel ? `<circle class="selhalo" cx="${x}" cy="${y}" r="${r + 11}"/><circle class="selring" cx="${x}" cy="${y}" r="${r + 5}"/>` : "";
    const short = V[key].name.replace(/Sportplatz |Friedrich-Ludwig-|-Sportpark.*|\s*\(.*\)/g, "").split(",")[0].slice(0, 16);
    marks += `<g class="vmark ${mk.cls} ${selp}" data-venue="${key}" transform="translate(0,0)">
        ${sel}${ring}
        <circle class="dot" cx="${x}" cy="${y}" r="${r}"/>
        <text class="vlabel" x="${x}" y="${y - r - 5}" text-anchor="middle">${short}</text>
      </g>`;
  });
  const inner = `<g id="mapPan" transform="translate(${panX} ${panY})">${paths}${marks}</g>`;
  $("#mapMount").innerHTML = `<div class="mapzoom">`
    + `<button type="button" data-z="in" aria-label="Vergrößern" ${mapZoom >= MAP_ZMAX ? "disabled" : ""}>+</button>`
    + `<button type="button" data-z="out" aria-label="Verkleinern" ${mapZoom <= 1 ? "disabled" : ""}>−</button>`
    + `</div><svg class="map ${mapZoom > 1 ? 'draggable' : ''}" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="Karte der Spielorte">${inner}</svg>`;
  $("#mapMount").querySelectorAll<HTMLElement>(".mapzoom button").forEach(b => b.addEventListener("click", e => {
    e.stopPropagation(); setMapZoom(mapZoom + (b.dataset.z === "in" ? 0.5 : -0.5));
  }));
  $("#mapMount").querySelectorAll<HTMLElement>(".vmark").forEach(g => {
    g.addEventListener("click", () => selectVenue(g.dataset.venue!, true));
  });
  setupMapInteractions();
}
let mapInteractionsBound = false;
/* Map interaction set up once on #mapMount (survives re-renders):
   mouse drag = pan (zoom>1), 1 finger = pan (zoom>1), 2 fingers = pinch-zoom.
   During the gesture only a visual scale (no re-render), commit at the end. */
function setupMapInteractions(): void {
  if (mapInteractionsBound) return; mapInteractionsBound = true;
  const host = $("#mapMount"); if (!host) return;
  const svgRect = (): { width: number; height: number; left: number; top: number } => { const s = host.querySelector("svg"); return s ? s.getBoundingClientRect() : { width: MAP_W, height: MAP_H, left: 0, top: 0 }; };
  const setPan = (x: number, y: number): void => { panX = x; panY = y; const pg = host.querySelector("#mapPan"); if (pg) pg.setAttribute("transform", `translate(${panX} ${panY})`); };
  const liveScale = (ratio: number): void => { const pg = host.querySelector("#mapPan"); if (pg) pg.setAttribute("transform", `translate(${panX} ${panY}) translate(${MAP_W / 2} ${MAP_H / 2}) scale(${ratio}) translate(${-MAP_W / 2} ${-MAP_H / 2})`); };
  const commitZoom = (z0: number, ratio: number): void => {
    const nz = Math.max(1, Math.min(MAP_ZMAX, Math.round((z0 * ratio) * 10) / 10));
    if (nz === 1) { panX = 0; panY = 0; } else { panX *= nz / z0; panY *= nz / z0; } mapZoom = nz; saveMapState(); renderMap();
  };

  // --- mouse (pointer, not touch) = pan ---
  let md: { x: number; y: number; px: number; py: number; moved: boolean } | null = null;
  host.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch" || mapZoom <= 1 || et(e).closest(".mapzoom") || et(e).closest(".vmark")) return;
    md = { x: e.clientX, y: e.clientY, px: panX, py: panY, moved: false };
  });
  host.addEventListener("pointermove", e => {
    if (!md || e.pointerType === "touch") return;
    const r = svgRect(), sx = MAP_W / r.width, sy = MAP_H / r.height;
    if (Math.abs(e.clientX - md.x) + Math.abs(e.clientY - md.y) > 3) md.moved = true;
    setPan(md.px + (e.clientX - md.x) * sx, md.py + (e.clientY - md.y) * sy);
  });
  const mup = (): void => { if (md && md.moved) saveMapState(); md = null; };
  host.addEventListener("pointerup", mup); host.addEventListener("pointercancel", mup); host.addEventListener("pointerleave", mup);

  // --- iOS Safari: pinch via gesture* events (touch* events fire in parallel too!) ---
  let ios = false, gz0 = 1, gscale = 1;
  host.addEventListener("gesturestart", e => { e.preventDefault(); ios = true; tp = null; gz0 = mapZoom; gscale = (e as IosGestureEvent).scale || 1; }, { passive: false });
  host.addEventListener("gesturechange", e => { if (!ios) return; e.preventDefault(); gscale = (e as IosGestureEvent).scale || 1; liveScale(gscale); }, { passive: false });
  host.addEventListener("gestureend", e => { if (!ios) return; e.preventDefault(); tp = null; commitZoom(gz0, gscale); setTimeout(() => { ios = false; }, 50); }, { passive: false });

  // --- Touch: 1 Finger Pan / 2 Finger Pinch (Android & Fallback) ---
  let tp: { mode: "pinch"; d0: number; z0: number; ratio: number } | { mode: "pan"; x: number; y: number; px: number; py: number } | null = null;
  const tdist = (t: TouchList): number => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  host.addEventListener("touchstart", e => {
    if (ios) return;
    if (e.touches.length === 2) { e.preventDefault(); tp = { mode: "pinch", d0: tdist(e.touches) || 1, z0: mapZoom, ratio: 1 }; }
    else if (e.touches.length === 1 && mapZoom > 1 && !et(e).closest(".vmark") && !et(e).closest(".mapzoom")) {
      tp = { mode: "pan", x: e.touches[0].clientX, y: e.touches[0].clientY, px: panX, py: panY };
    }
    else tp = null;
  }, { passive: false });
  host.addEventListener("touchmove", e => {
    if (!tp || ios) return;
    if (tp.mode === "pinch" && e.touches.length >= 2) { e.preventDefault(); tp.ratio = tdist(e.touches) / tp.d0; liveScale(tp.ratio); }
    else if (tp.mode === "pan" && e.touches.length === 1) {
      e.preventDefault();
      const r = svgRect(), sx = MAP_W / r.width, sy = MAP_H / r.height;
      setPan(tp.px + (e.touches[0].clientX - tp.x) * sx, tp.py + (e.touches[0].clientY - tp.y) * sy);
    }
  }, { passive: false });
  const tend = (e: TouchEvent): void => {
    if (ios || !tp) return;
    if (tp.mode === "pinch") { commitZoom(tp.z0, tp.ratio); tp = null; }
    else if (tp.mode === "pan") { saveMapState(); if (!e.touches || e.touches.length === 0) tp = null; }
  };
  host.addEventListener("touchend", tend, { passive: false });
  host.addEventListener("touchcancel", tend, { passive: false });
}

/* ============================ Auswahl-Logik ============================ */
const isMobile = (): boolean => window.matchMedia("(max-width:820px)").matches;
function showSec(id: string): void {
  document.querySelectorAll<HTMLElement>("section[data-sec]").forEach(s => s.classList.toggle("active", s.dataset.sec === id));
  $("#seg").querySelectorAll<HTMLElement>("button").forEach(b => b.classList.toggle("on", b.dataset.go === id));
  if (id === "ligaspiele") scrollLgToBoundary(); // Liste war ggf. ausgeblendet -> jetzt zum Übergang springen
}
function selectMatch(i: number, fromUser?: boolean): void {
  selMatch = i; selVenue = MATCHES[i].venue;
  renderList(); renderMap();
  const sel = $<HTMLElement>(".mrow.sel"); if (sel && !isMobile()) sel.scrollIntoView({ block: "nearest", behavior: "smooth" });
  if (fromUser && isMobile()) { showSec("karte"); setTimeout(() => $("#mapMount").scrollIntoView({ behavior: "smooth", block: "center" }), 40); }
}
function selectVenue(key: string, _fromUser?: boolean): void {
  selVenue = key; renderMap();
  const here = MATCHES.filter(m => m.venue === key);
  const rows = here.map(m => {
    const idx = MATCHES.indexOf(m);
    const emHome = m.home === "empor", opp = emHome ? m.away : m.home;
    const isNext = m.status === "next";
    let res: string, right: string;
    if (m.score) {
      const kg = emHome ? m.score[0] : m.score[1], og = emHome ? m.score[1] : m.score[0];
      res = kg > og ? "S" : kg < og ? "N" : "U"; right = `${kg}:${og}`;
    } else { res = "up"; right = `${m.dt.getDate()}.${m.dt.getMonth() + 1}.`; }
    return `<div class="gm${isNext ? ' next' : ''}" onclick="closeOv();selectMatch(${idx},true)">`
      + `<span class="gm-loc">${emHome ? "H" : "A"}</span>`
      + `<span class="gm-opp">${logoBadge(opp, 20)} ${T[opp].name}</span>`
      + `<span class="gm-res r-${res}">${right}</span></div>`;
  }).join("");
  // non-league games / tournaments at this venue
  const extraRows = EXTRA.filter(x => x.venue === key).map(x => {
    const xi = EXTRA.indexOf(x);
    const loc = x.empHome === null ? "·" : (x.empHome ? "H" : "A");
    const right = x.score ? `${x.score[0]}:${x.score[1]}` : (x.time ? localTime(x.date, x.time) : `${x.dt.getDate()}.${x.dt.getMonth() + 1}.`);
    return `<div class="gm" onclick="closeOv();openExtraDetail(${xi})">`
      + `<span class="gm-loc">${loc}</span>`
      + `<span class="gm-opp">${extraBadge(x.opp, 20)} ${x.opp}</span>`
      + `<span class="gm-res">${right}</span></div>`;
  }).join("");
  const leagueSec = rows ? `<div class="section-t">Empor-Spiele an diesem Ort</div><div class="gmlist">${rows}</div>` : "";
  const extraSec = extraRows ? `<div class="section-t">Turniere / weitere Spiele</div><div class="gmlist">${extraRows}</div>` : "";
  openSheet(`
    <div class="sh"><span class="badge-logo" style="background:var(--brand)">${ic('pin', 18)}</span><h3>${V[key].name}</h3><button class="cx" onclick="closeOv()">×</button></div>
    <div class="venue-popover">
      <div class="note" style="border-left-color:var(--next)">${V[key].address}</div>
      ${venueLink(key, { variant: "route" })}
      ${leagueSec || extraSec ? leagueSec + extraSec : "<div style='color:var(--muted)'>Keine Spiele.</div>"}
    </div>`);
}

/* ============================ Table ============================ */
function formPills(key: string): string {
  const f = teamForm(key).slice(-4); // letzte 4 Ergebnisse, jüngste rechts
  if (!f.length) return '<span class="tform-empty">–</span>';
  return `<span class="tform">${f.map(x => `<i class="${x.r}" title="${x.txt}">${x.r}</i>`).join("")}</span>`;
}
let tableSort: { key: string; dir: number } = { key: "pts", dir: -1 }; // Standard: Punkte absteigend (= Tabellenstand)
const SORT_VAL: Record<string, (t: TableViewRow) => number | string> = { pts: t => t.pts, gd: t => t.gd, gf: t => t.gf, sp: t => t.sp, g: t => t.g, u: t => t.u, v: t => t.v, name: t => T[t.team].name.toLowerCase() };
function sortRows(rows: TableViewRow[]): TableViewRow[] {
  const f = SORT_VAL[tableSort.key] || SORT_VAL.pts, d = tableSort.dir;
  return rows.sort((a, b) => {
    const av = f(a), bv = f(b);
    if (typeof av === "string") return d * av.localeCompare(bv as string);
    return d * ((av as number) - (bv as number)) || (b.pts - a.pts) || (b.gd - a.gd) || (b.gf - a.gf); // Gleichstand: Tabellenreihenfolge
  });
}
// Cross-source data hint (meta.dataWarning): warning icon + expandable note per league.
function renderTblWarn(): void {
  const btn = $("#tblWarn"), note = $("#tblWarnNote"); if (!btn) return;
  const msg = DATA && DATA.meta && DATA.meta.dataWarning;
  if (msg) { btn.hidden = false; btn.innerHTML = ic('warn', 15); btn.title = msg; note.textContent = msg; }
  else { btn.hidden = true; note.hidden = true; }
}
function renderTable(): void {
  renderTblWarn();
  const base: TableViewRow[] = standings().map(t => ({ ...t, gd: t.gf - t.ga, pts: t.g * 3 + t.u }));
  // Real table rank (always by points) - the # column shows IT, no matter how it's sorted.
  const rank = new Map([...base].sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf).map((t, i) => [t.team, i + 1]));
  const rows = sortRows(base);
  const arrow = (k: string): string => tableSort.key === k ? (tableSort.dir < 0 ? " ▾" : " ▴") : "";
  const th = (label: string, key: string, cls?: string): string => `<th class="${cls || ""}${key ? " sortable" : ""}${tableSort.key === key ? " sorted" : ""}"${key ? ` data-sort="${key}"` : ""}>${label}${key ? arrow(key) : ""}</th>`;
  // Wichtigste Spalten (Sp · Diff · Pkt) direkt nach dem Namen – vorne sichtbar auf dem Handy.
  let html = `<thead><tr>${th("#", "", "pos")}${th("Mannschaft", "name", "name")}${th("Sp", "sp")}${th("Diff", "gd")}${th("Pkt", "pts")}${th("S", "g")}${th("U", "u")}${th("N", "v")}${th("Tore", "gf")}${th("Form", "", "col-form")}</tr></thead><tbody>`;
  rows.forEach(t => {
    const us = t.team === "empor" ? "us" : "";
    html += `<tr class="${us}" data-team="${t.team}">
      <td class="pos">${rank.get(t.team)}</td>
      <td class="name"><span class="tname">${logoBadge(t.team, 26)}<span class="tnm">${T[t.team].name}</span></span></td>
      <td class="mono-num">${t.sp}</td>
      <td class="mono-num">${t.gd > 0 ? "+" : ""}${t.gd}</td>
      <td class="pts">${t.pts}</td>
      <td class="mono-num">${t.g}</td><td class="mono-num">${t.u}</td><td class="mono-num">${t.v}</td>
      <td class="mono-num">${t.gf}:${t.ga}</td>
      <td class="col-form">${formPills(t.team)}</td>
    </tr>`;
  });
  html += "</tbody>";
  $("#tab").innerHTML = html;
  $("#tab").querySelector("thead")!.addEventListener("click", e => {
    const h = et(e).closest<HTMLElement>("th[data-sort]"); if (!h) return;
    const k = h.dataset.sort!;
    if (tableSort.key === k) tableSort.dir *= -1; else tableSort = { key: k, dir: k === "name" ? 1 : -1 };
    renderTable();
  });
  $("#tab").querySelectorAll<HTMLElement>("tbody tr[data-team]").forEach(r => r.addEventListener("click", () => openTeam(r.dataset.team!)));
}

/* ============================ Ligaspiele (all league games + forecasts) ============================ */
let LGFILTER = "all", LGQUERY = "", LGGAMES: LeagueGameRow[] = [];
// Fuzzy: normalizes (lowercase, no diacritics/special chars) and checks whether the query occurs
// as a subsequence of the name (e.g. "bpankow" -> "Borussia Pankow 1960").
const lgNorm = (s: string): string => (s || "").toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[^a-z0-9]/g, "");
function lgFuzzy(name: string, q: string): boolean { if (!q) return true; const h = lgNorm(name), n = lgNorm(q); if (!n) return true; let i = 0; for (const c of h) { if (c === n[i] && ++i >= n.length) return true; } return false; }
function lgMatchTeam(key: string, q: string): boolean { const t = T[key]; return lgFuzzy(t.name, q) || lgFuzzy(t.short, q); }
function fmtDay(ds: string | undefined): string { if (!ds) return ""; const d = parseDate(ds); return `${DOW[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; }
function leagueGamesList(): LeagueGameRow[] {
  const out: LeagueGameRow[] = [], played = new Set<string>(); // Paarung home|away der schon gespielten Spiele (Hinrunde: je Paarung 1x)
  MATCHES.forEach(m => { out.push({ home: m.home, away: m.away, score: m.score, date: m.date, dt: m.dt, time: m.time, venue: m.venue, url: m.url, played: !!m.score }); if (m.score) played.add(m.home + "|" + m.away); });
  (DATA.results || []).forEach(r => { if (r && r.hs != null && r.as != null && T[r.home] && T[r.away]) { out.push({ home: r.home, away: r.away, score: [+r.hs, +r.as], date: r.date, url: r.url, played: true }); played.add(r.home + "|" + r.away); } });
  // fupa fixtures (PRE) are often stale: already played games still appear there as "upcoming".
  // Only show a fixture if the pairing has NO result yet - otherwise a duplicate.
  (DATA.fixtures || []).forEach(f => { if (f && T[f.home] && T[f.away] && !played.has(f.home + "|" + f.away)) out.push({ home: f.home, away: f.away, score: null, date: f.date, time: f.time, url: f.url, played: false }); });
  // Determine "done" per game and sort by it: first all done, then all upcoming - each
  // chronological. So the single "now" marker splits cleanly (a matchday can have both).
  const now = berlinNowWall();
  out.forEach(g => { g.done = lgDone(g, now); g.live = lgLive(g, now); });
  return out.sort((a, b) => (a.done === b.done ? ((a.date || "").localeCompare(b.date || "") || a.home.localeCompare(b.home)) : (a.done ? -1 : 1)));
}
// Duration of a game from kickoff until it counts as "done" (playing time + break + buffer).
const MATCH_DURATION_MIN = 80;
const MATCH_TZ = "Europe/Berlin"; // Anstoßzeiten sind Berliner Ortszeit
// Wall-clock time as pseudo-UTC (comparable, TZ-independent): "YYYY-MM-DD" + "HH:MM".
function wallMs(date: string, time?: string): number { const [y, mo, d] = date.split("-").map(Number); const [h, mi] = (time || "0:0").split(":").map(Number); return Date.UTC(y, (mo || 1) - 1, d || 1, h || 0, mi || 0); }
// Current Berlin wall clock as pseudo-UTC - so "done" is judged in Berlin, wherever the viewer is.
function berlinNowWall(): number {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: MATCH_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const v = (t: string): number => +(p.find(x => x.type === t) || { value: 0 }).value;
  return Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"));
}
// A game counts as "done" if a result exists OR kickoff+duration (Berlin) has passed. Date only:
// done once the Berlin matchday is over. `now` = berlinNowWall().
function lgDone(g: LeagueGameRow, now: number): boolean {
  if (g.played) return true;
  if (g.date && g.time) return wallMs(g.date, g.time) + MATCH_DURATION_MIN * 60000 < now;
  return g.date ? wallMs(g.date, "00:00") + 864e5 <= now : false;
}
// "Live": in progress - kickoff reached but not kickoff+duration yet (only with a time, no result).
function lgLive(g: LeagueGameRow, now: number): boolean {
  if (g.played || !g.date || !g.time) return false;
  const k = wallMs(g.date, g.time);
  return k <= now && now < k + MATCH_DURATION_MIN * 60000;
}
// Kickoff as a real instant: Berlin wall clock -> UTC (TZ offset determined for that time).
function tzAheadMs(instant: Date, tz: string): number { const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(instant); const v = (t: string): number => +(p.find(x => x.type === t) || { value: 0 }).value; return Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second")) - instant.getTime(); }
function matchInstant(date: string, time: string): Date { const g = wallMs(date, time); return new Date(g - tzAheadMs(new Date(g), MATCH_TZ)); }
// Show the time in the browser's timezone + locale (unchanged for Berlin, correctly converted otherwise).
function localTime(date: string, time: string): string { if (!time) return ""; try { return matchInstant(date, time).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }); } catch { return time; } }
// The same triangle arrows as the "next" marker - just as a transition mark, without text.
const LG_TRI = `<svg viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5l7 7-7 7"/><path d="M15 5l7 7-7 7"/></svg>`;
function scrollLgToBoundary(): void {
  const box = $("#lgMount"); if (!box) return;
  const sep = box.querySelector<HTMLElement>(".lg-sep");
  // Synchronous: reading offsetTop forces layout, so independent of rAF/tab visibility.
  box.scrollTop = sep ? Math.max(0, sep.offsetTop - 4) : 0;
}
function renderLeagueGames(jump = true): void {
  const box = $("#lgMount"); if (!box) return;
  const prevScroll = box.scrollTop; // bei Timer-Refresh (jump=false) Scrollposition erhalten
  let list = leagueGamesList();
  if (LGFILTER === "upcoming") list = list.filter(g => !g.played);
  else if (LGFILTER === "played") list = list.filter(g => g.played);
  if (LGQUERY) list = list.filter(g => lgMatchTeam(g.home, LGQUERY) || lgMatchTeam(g.away, LGQUERY));
  LGGAMES = list;
  // Transition "done -> upcoming": marker before the first not-yet-done game.
  // The list is already sorted done-first, so this is a clean cut. Only the "Alle" filter.
  const sepIndex = LGFILTER === "all" ? list.findIndex(g => !g.done) : -1;
  let html = "", lastDate = " ";
  list.forEach((g, i) => {
    if (i === sepIndex && sepIndex > 0) { html += `<div class="lg-sep" title="Kommende Spiele"><span class="lab">${LG_TRI}</span></div>`; lastDate = ""; }
    if (g.date !== lastDate) { lastDate = g.date || ""; html += `<div class="lg-day">${fmtDay(g.date)}</div>`; }
    let right: string;
    if (g.played && g.score) { right = `<span class="lg-score">${g.score[0]}:${g.score[1]}</span>`; }
    else {
      const p = predict(g.home, g.away);
      right = `<span class="lg-fore"><span class="bar" title="${T[g.home].short} ${pct(p.pH)}% · Unent. ${pct(p.pD)}% · ${T[g.away].short} ${pct(p.pA)}%"><i class="w" style="width:${pct(p.pH)}%"></i><i class="d" style="width:${pct(p.pD)}%"></i><i class="l" style="width:${pct(p.pA)}%"></i></span><span class="lg-exp">${p.exp[0]}:${p.exp[1]}</span></span>`;
    }
    const center = g.live ? `<span class="lg-live"><span class="dot"></span>Live</span>` : (!g.played && g.time ? localTime(g.date || "", g.time) : "–");
    html += `<div class="lg-row${g.home === "empor" || g.away === "empor" ? ' emp' : ''}${g.live ? ' live' : ''}" data-i="${i}">`
      + `<span class="lg-h">${logoBadge(g.home, 26)}<span class="lg-nm">${T[g.home].name}</span></span>`
      + `<span class="lg-vs">${center}</span>`
      + `<span class="lg-a"><span class="lg-nm">${T[g.away].name}</span>${logoBadge(g.away, 26)}</span>`
      + `<span class="lg-right">${right}</span></div>`;
  });
  box.innerHTML = html || `<div class="lg-empty">Keine Spiele.</div>`;
  if (jump) scrollLgToBoundary(); else box.scrollTop = prevScroll;
}

/* ============================ Team-Fenster ============================ */
function teamForm(key: string): FormEntry[] {
  // Form from ALL known games of the team (Empor's matches[] + the league's results[])
  return teamGames(key).filter(g => g.played && g.score).map(g => {
    const gf = g.home ? g.score![0] : g.score![1], ga = g.home ? g.score![1] : g.score![0];
    return {
      r: gf > ga ? "S" : gf < ga ? "N" : "U",
      txt: `${g.home ? "H" : "A"} vs ${T[g.opp].name}: ${gf}:${ga}`,
    } as FormEntry;
  });
}
/* --- Generated team note + key figures (from the fupa data, never stale) --- */
const fmt1 = (x: number): string => (Math.round((x || 0) * 10) / 10).toString().replace(".", ",");
function teamRank(key: string): { pos: number; n: number } {
  const r = [...standings()].map(x => ({ ...x, pts: x.g * 3 + x.u, gd: x.gf - x.ga }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);
  return { pos: r.findIndex(x => x.team === key) + 1, n: r.length };
}
function leagueSuper(): { maxGf: number; minGa: number; maxGa: number } {
  const t = standings().filter(x => x.sp > 0);
  if (!t.length) return { maxGf: 0, minGa: 0, maxGa: 0 };
  return { maxGf: Math.max(...t.map(x => x.gf)), minGa: Math.min(...t.map(x => x.ga)), maxGa: Math.max(...t.map(x => x.ga)) };
}
function teamNote(key: string): string {
  const t = tableRow(key);
  if (!t.sp) return "Noch kein Ligaspiel absolviert.";
  const { pos, n } = teamRank(key), pts = t.g * 3 + t.u, gd = t.gf - t.ga, S = leagueSuper();
  const spW = t.sp === 1 ? "1 Spiel" : `${t.sp} Spielen`;
  const lead = pos === 1 ? "Tabellenführer" : pos >= n ? "Tabellenschlusslicht" : `Tabellenplatz ${pos}`;
  const bits: string[] = [];
  if (t.g === t.sp && t.sp >= 2) bits.push("noch ohne Punktverlust");
  else if (t.v === 0 && t.sp >= 2) bits.push("noch ungeschlagen");
  else if (t.g === 0 && t.sp >= 2) bits.push("noch ohne Sieg");
  if (t.gf === S.maxGf) bits.push(`stärkste Offensive der Staffel (Ø ${fmt1(t.gf / t.sp)} Tore)`);
  if (t.ga === 0) bits.push("noch ohne Gegentor");
  else if (t.ga === S.minGa) bits.push("beste Abwehr der Staffel");
  else if (t.ga === S.maxGa) bits.push(`anfällige Defensive (Ø ${fmt1(t.ga / t.sp)} Gegentore)`);
  const tail = bits.length ? " – " + bits.join(", ") + "." : ".";
  return `${lead} mit ${pts} Punkten aus ${spW} (${t.gf}:${t.ga}, ${gd >= 0 ? "+" : ""}${gd})${tail}`;
}
function teamKpis(key: string): string {
  const t = tableRow(key); if (!t.sp) return "";
  const pts = t.g * 3 + t.u, gd = t.gf - t.ga;
  return `<div class="section-t">Kennzahlen</div>
    <div class="kv"><span>Bilanz (S/U/N)</span><b>${t.g} / ${t.u} / ${t.v}</b></div>
    <div class="kv"><span>Tordifferenz</span><b>${gd >= 0 ? "+" : ""}${gd}</b></div>
    <div class="kv"><span>Ø Tore / Spiel</span><b>${fmt1(t.gf / t.sp)}</b></div>
    <div class="kv"><span>Ø Gegentore / Spiel</span><b>${fmt1(t.ga / t.sp)}</b></div>
    <div class="kv"><span>Punkteschnitt</span><b>${fmt1(pts / t.sp)}</b></div>`;
}
const fmt2 = (x: number): string => (x || 0).toFixed(2).replace(".", ",");
/* Direkter Kennzahlen-Vergleich Empor ↔ Gegner (bessere Seite hervorgehoben) */
function compareBlock(a: string, b: string): string {
  if (!T[a] || !T[b] || a === b) return "";
  const ta = tableRow(a), tb = tableRow(b), sa = strengthOf(a), sb = strengthOf(b);
  const ra = teamRank(a).pos, rb = teamRank(b).pos;
  const ptsa = ta.g * 3 + ta.u, ptsb = tb.g * 3 + tb.u;
  const gpa = ta.sp ? ta.gf / ta.sp : 0, gpb = tb.sp ? tb.gf / tb.sp : 0;
  const gaa = ta.sp ? ta.ga / ta.sp : 0, gab = tb.sp ? tb.ga / tb.sp : 0;
  const cmp = (x: number, y: number, low?: boolean): number => x === y ? 0 : ((low ? x < y : x > y) ? 1 : -1);
  const row = (label: string, av: string | number, bv: string | number, better: number): string => `<div class="cmp-row"><span class="cmp-a ${better === 1 ? 'best' : ''}">${av}</span><span class="cmp-mid">${label}</span><span class="cmp-b ${better === -1 ? 'best' : ''}">${bv}</span></div>`;
  return `<div class="section-t" style="margin-top:14px">Vergleich</div>
    <div class="cmp">
      <div class="cmp-head"><span class="cmp-a">${logoBadge(a, 20)} ${T[a].name}</span><span class="cmp-mid"></span><span class="cmp-b">${T[b].name} ${logoBadge(b, 20)}</span></div>
      ${row("Platz", ra + ".", rb + ".", cmp(ra, rb, true))}
      ${row("Punkte", ptsa, ptsb, cmp(ptsa, ptsb, false))}
      ${row("Ø Tore", fmt1(gpa), fmt1(gpb), cmp(gpa, gpb, false))}
      ${row("Ø Gegentore", fmt1(gaa), fmt1(gab), cmp(gaa, gab, true))}
      ${row("Angriff", fmt2(sa.att) + "×", fmt2(sb.att) + "×", cmp(sa.att, sb.att, false))}
      ${row("Abwehr", fmt2(sa.def) + "×", fmt2(sb.def) + "×", cmp(sa.def, sb.def, true))}
    </div>`;
}
function teamGames(key: string): TeamGameRow[] {
  const out: TeamGameRow[] = [];
  MATCHES.forEach(m => { if (m.home === key || m.away === key) out.push({ opp: m.home === key ? m.away : m.home, home: m.home === key, score: m.score, dt: m.dt, hasDate: true, played: !!m.score, date: m.date, time: m.time, venue: m.venue, url: m.url }); });
  (DATA.results || []).forEach(r => { if (r && r.hs != null && r.as != null && (r.home === key || r.away === key)) out.push({ opp: r.home === key ? r.away : r.home, home: r.home === key, score: [+r.hs, +r.as], dt: r.date ? new Date(r.date + "T12:00:00") : null, hasDate: !!r.date, played: true, date: r.date, url: r.url }); });
  (DATA.fixtures || []).forEach(f => {
    if (!f || !(f.home === key || f.away === key)) return;
    const opp = f.home === key ? f.away : f.home; if (!T[opp]) return;
    out.push({ opp, home: f.home === key, score: null, dt: new Date(f.date + "T12:00:00"), hasDate: true, played: false, date: f.date, time: f.time, url: f.url });
  });
  return out.sort((a, b) => (a.hasDate ? a.dt!.getTime() : (a.played ? 0 : 9e15)) - (b.hasDate ? b.dt!.getTime() : (b.played ? 0 : 9e15)));
}
function gamesBlock(key: string): string {
  const gs = teamGames(key); if (!gs.length) return "";
  // Match objects for clicking a game (name/logo -> team, rest of the row -> match detail)
  SHEETGAMES = gs.map(g => ({ home: g.home ? key : g.opp, away: g.home ? g.opp : key, score: g.score, dt: g.dt, date: g.date, time: g.time, venue: g.venue, url: g.url }));
  const rows = gs.map((g, i) => {
    const kg = g.home ? g.score?.[0] : g.score?.[1], og = g.home ? g.score?.[1] : g.score?.[0];
    const res = g.played && kg != null && og != null ? (kg > og ? "S" : kg < og ? "N" : "U") : "up";
    const right = g.played ? `${kg}:${og}` : (g.hasDate ? `${g.dt!.getDate()}.${g.dt!.getMonth() + 1}.` : "—");
    return `<div class="gm" data-mi="${i}"><span class="gm-loc">${g.home ? "H" : "A"}</span>`
      + `<span class="gm-opp" data-team="${g.opp}">${logoBadge(g.opp, 20)} ${T[g.opp].name}</span>`
      + `<span class="gm-res r-${res}">${right}</span></div>`;
  }).join("");
  return `<div class="section-t">Spiele (${gs.length})</div><div class="gmlist">${rows}</div>`;
}
function homeVenueBlock(key: string): string {
  const slug = (DATA.teamVenues || {})[key]; if (!slug || !V[slug]) return "";
  return `<div class="section-t">Heimspielort</div>`
    + `<div class="kv"><span>Platz</span><b>${venueLink(slug)}</b></div>`;
}
function openTeam(key: string): void {
  const t = standings().find(x => x.team === key) || { sp: 0, g: 0, u: 0, v: 0, gf: 0, ga: 0 };
  const meta = T[key];
  const pos = [...standings()].map(x => ({ ...x, pts: x.g * 3 + x.u, gd: x.gf - x.ga })).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf).findIndex(x => x.team === key) + 1;
  const form = teamForm(key);
  // next Empor fixture against this team
  const duel = key === "empor" ? null : MATCHES.filter(m => (m.home === key || m.away === key)).sort((a, b) => a.dt.getTime() - b.dt.getTime()).find(m => !m.score) || MATCHES.filter(m => (m.home === key || m.away === key)).sort((a, b) => a.dt.getTime() - b.dt.getTime())[0];

  let duelHtml = "";
  if (key !== "empor" && duel) {
    const ev = emporView(duel); const df = difficulty(ev.win);
    const dd = duel.dt;
    duelHtml = `
      <div class="section-t">Empor gegen ${meta.name}</div>
      <div class="kv"><span>Termin</span><b>${DOW[dd.getDay()]} ${dd.getDate()}.${dd.getMonth() + 1}.${dd.getFullYear()}${duel.time ? " · " + localTime(duel.date, duel.time) : ""}</b></div>
      <div class="kv"><span>Ort</span><b>${duel.home === "empor" ? "Heim" : "Auswärts"} · ${venueLink(duel.venue)}</b></div>
      ${duel.score ? `<div class="kv"><span>Ergebnis</span><b>${duel.score[0]}:${duel.score[1]}</b></div>` : `
      <div class="section-t" style="margin-top:14px">Gewinnchance (Empor)</div>
      <div class="oddsbig">
        <div class="w" style="flex:${Math.max(ev.win, .05)}">${pct(ev.win)}%</div>
        <div class="d" style="flex:${Math.max(ev.draw, .05)}">${pct(ev.draw)}%</div>
        <div class="l" style="flex:${Math.max(ev.loss, .05)}">${pct(ev.loss)}%</div>
      </div>
      <div class="oddskey"><span>Sieg</span><span>Unent.</span><span>Niederlage</span></div>
      <div class="kv"><span>Schwierigkeit</span><b>${DIFF_LABEL[df]} <span class="diff" style="vertical-align:middle">${[1, 2, 3, 4, 5].map(nn => `<s class="${nn <= df ? 'on' : ''}"></s>`).join("")}</span></b></div>
      <div class="kv"><span>Erwartetes Ergebnis</span><b>${ev.exp[0]}:${ev.exp[1]} (Modell)</b></div>
      <div class="kv"><span>Verlässlichkeit</span><b>${confLabel(ev.games)}</b></div>`}`;
  }

  openSheet(`
    <div class="sh">${logoBadge(key, 38)}<h3>${meta.name}</h3><button class="cx" onclick="closeOv()">×</button></div>
    <div class="body">
      <div class="statgrid">
        <div class="stat"><div class="v">${pos || "–"}.</div><div class="k">Platz</div></div>
        <div class="stat"><div class="v">${t.g * 3 + t.u}</div><div class="k">Punkte</div></div>
        <div class="stat"><div class="v">${t.gf}:${t.ga}</div><div class="k">Tore</div></div>
        <div class="stat"><div class="v">${t.sp}</div><div class="k">Spiele</div></div>
      </div>
      <div class="section-t">Form ${form.length ? "" : "(noch keine Ergebnisse)"}</div>
      <div class="form">${form.length ? form.map(f => `<b class="${f.r}" title="${f.txt}">${f.r}</b>`).join("") : `<b class="x">–</b>`}</div>
      <div class="note">${teamNote(key)}</div>
      ${homeVenueBlock(key)}
      ${teamKpis(key)}
      ${strengthBlock(key)}
      ${duelHtml}
      ${key !== "empor" ? explainBlock() : ""}
      ${gamesBlock(key)}
      ${fbLink(meta.fb, `${meta.name} auf fussball.de`)}
    </div>`);
}
function strengthBlock(key: string): string {
  const st = strengthOf(key);
  const fx = (x: number): string => x.toFixed(2).replace(".", ",");
  const src = st.mg > 0 ? `${st.mg} Einzelspiel${st.mg > 1 ? "e" : ""} gewichtet${st.cover < 1 ? " · Rest aus Tabelle" : ""}` : "aus Tabellen-Toren";
  return `<div class="section-t">Stärke – gegner-bereinigt</div>
    <div class="kv"><span>Angriff</span><b>${fx(st.att)}× <span style="color:var(--muted);font-weight:500">(1,00 = Ligaschnitt)</span></b></div>
    <div class="kv"><span>Abwehr</span><b>${fx(st.def)}× <span style="color:var(--muted);font-weight:500">(niedriger = weniger Gegentore)</span></b></div>
    <div class="kv"><span>Datenbasis</span><b>${src}</b></div>`;
}
function explainBlock(): string {
  const R = RAT || computeRatings();
  const hAdv = Math.round((R.H - 1) * 100);
  return `<details class="explain"><summary>Wie wird die Gewinnchance berechnet?</summary>
  <div class="ex">
   <p>Grundlage ist ein <b>Negative-Binomial-Modell</b> – eine robustere Variante des Poisson-Modells, die die starke Tor-Streuung dieser Liga (viele knappe Spiele und einzelne Kantersiege) berücksichtigt und dadurch weniger überheblich schätzt. Für jedes Team wird eine <b>Angriffs- und Abwehrstärke</b> geschätzt (im Verhältnis zum Ligaschnitt).</p>
   <p><b>Wichtig – der Spielplan zählt mit:</b> die Stärken werden nicht aus reinen Torsummen abgelesen, sondern aus allen bekannten Einzel-Ergebnissen <i>iterativ</i> gelöst – dabei fließt ein, <b>gegen wen</b> die Tore fielen. Ein 5:0 gegen den Tabellenführer zählt also mehr als ein 5:0 gegen das Schlusslicht (Stärke des Spielplans). Das Modell nutzt dafür ${R.ngames} bekannte Liga-Ergebnis${R.ngames === 1 ? "" : "se"}.</p>
   <p>Wo noch nicht alle Einzelspiele eines Teams eingetragen sind, wird für dieses Team anteilig auf seine <b>Tabellen-Tore</b> zurückgegriffen. Zu Saisonbeginn werden alle Werte zudem bewusst <b>zum Ligaschnitt gezogen</b> (Shrinkage, ${CFG.pseudoGames} „virtuelle" Spiele). <b>Je mehr echte Ergebnisse</b> eingetragen sind, desto schärfer wird die Prognose.</p>
   <p>Dazu kommt ein aus den Daten geschätzter <b>Heimvorteil</b> (aktuell ≈ +${hAdv}%). Alle Stellschrauben stehen im <code>config</code>-Block der Datei.</p>
  </div></details>`;
}

/* ============================ Game / forecast sheet ============================ */
function openMatchDetail(m?: MatchLike | null): void {
  if (!m || !T[m.home] || !T[m.away]) return;
  const hasEmpor = m.home === "empor" || m.away === "empor";
  const opp = hasEmpor ? (m.home === "empor" ? m.away : m.home) : null;
  const d = m.dt || parseDate(m.date!);
  const teamRow = (k: string): string => `<div class="gm" data-team="${k}"><span class="gm-loc">${(m.home === k) ? "H" : "A"}</span>`
    + `<span class="gm-opp">${logoBadge(k, 20)} ${T[k].name}</span>`
    + `<span class="gm-res r-up">Details ›</span></div>`;
  const oddsBar = (w: number, dr: number, l: number): string => `<div class="oddsbig">`
    + `<div class="w" style="flex:${Math.max(w, .05)}">${pct(w)}%</div>`
    + `<div class="d" style="flex:${Math.max(dr, .05)}">${pct(dr)}%</div>`
    + `<div class="l" style="flex:${Math.max(l, .05)}">${pct(l)}%</div></div>`;
  let mid: string;
  if (m.score) {
    mid = `<div class="kv"><span>Ergebnis</span><b>${m.score[0]}:${m.score[1]}</b></div>`;
  } else if (hasEmpor) {
    const ev = emporView(m), df = difficulty(ev.win);
    mid = `<div class="section-t" style="margin-top:14px">Gewinnchance (Empor)</div>
      ${oddsBar(ev.win, ev.draw, ev.loss)}
      <div class="oddskey"><span>Sieg</span><span>Unent.</span><span>Niederlage</span></div>
      <div class="kv"><span>Schwierigkeit</span><b>${DIFF_LABEL[df]} <span class="diff" style="vertical-align:middle">${[1, 2, 3, 4, 5].map(nn => `<s class="${nn <= df ? 'on' : ''}"></s>`).join("")}</span></b></div>
      <div class="kv"><span>Erwartetes Ergebnis</span><b>${ev.exp[0]}:${ev.exp[1]} (Modell)</b></div>
      <div class="kv"><span>Verlässlichkeit</span><b>${confLabel(ev.games)}</b></div>`;
  } else {
    const p = predict(m.home, m.away);
    mid = `<div class="section-t" style="margin-top:14px">Gewinnchance</div>
      ${oddsBar(p.pH, p.pD, p.pA)}
      <div class="oddskey"><span>${T[m.home].short} Sieg</span><span>Unent.</span><span>${T[m.away].short} Sieg</span></div>
      <div class="kv"><span>Erwartetes Ergebnis</span><b>${p.exp[0]}:${p.exp[1]} (Modell)</b></div>
      <div class="kv"><span>Verlässlichkeit</span><b>${confLabel(p.games)}</b></div>`;
  }
  const cmp = hasEmpor ? compareBlock("empor", opp!) : compareBlock(m.home, m.away);
  openSheet(`
    <div class="sh"><h3 style="font-size:15.5px;display:flex;align-items:center;gap:7px;flex-wrap:wrap">${logoBadge(m.home, 22)} ${T[m.home].name} <span class="vs-dash">–</span> ${logoBadge(m.away, 22)} ${T[m.away].name}</h3><button class="cx" onclick="closeOv()">×</button></div>
    <div class="body">
      <div class="kv"><span>Termin</span><b>${DOW[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}${m.time ? " · " + localTime(m.date || "", m.time) : ""}</b></div>
      ${m.venue ? `<div class="kv"><span>Ort</span><b>${venueLink(m.venue)}</b></div>` : ""}
      ${mid}
      ${cmp}
      <div class="section-t" style="margin-top:14px">Mannschaften</div>
      <div class="gmlist">${teamRow(m.home)}${teamRow(m.away)}</div>
      ${fbLink(m.url, "Spiel auf fussball.de")}
      ${explainBlock()}
    </div>`);
}
function showNextDetail(): void { const n = MATCHES.find(m => m.status === "next"); openMatchDetail(n); }

/* Minimal detail for a non-league game / tournament (no forecast/compare - no league rating). */
function openExtraDetail(i: number): void {
  const x = EXTRA[i]; if (!x) return;
  const d = x.dt;
  const head = x.empHome === null
    ? `${extraBadge(x.opp, 38)}<h3>${x.opp}</h3>`
    : `${logoBadge("empor", 30)}<h3 style="font-size:15.5px;display:flex;align-items:center;gap:7px;flex-wrap:wrap">${T.empor.name} <span class="vs-dash">–</span> ${extraBadge(x.opp, 22)} ${x.opp}</h3>`;
  openSheet(`
    <div class="sh">${head}<button class="cx" onclick="closeOv()">×</button></div>
    <div class="body">
      <div class="kv"><span>Art</span><b>${x.comp}</b></div>
      ${x.empHome !== null ? `<div class="kv"><span>Heim / Auswärts</span><b>${x.empHome ? "Heim" : "Auswärts"}</b></div>` : ""}
      <div class="kv"><span>Termin</span><b>${DOW[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}${x.time ? " · " + localTime(x.date, x.time) : ""}</b></div>
      ${x.venue ? `<div class="kv"><span>Ort</span><b>${venueLink(x.venue)}</b></div>` : ""}
      ${x.score ? `<div class="kv"><span>Ergebnis</span><b>${x.score[0]}:${x.score[1]}</b></div>` : ""}
      ${x.note ? `<div class="note" style="margin-top:12px">${x.note}</div>` : ""}
      ${fbLink(x.url, "Auf fussball.de")}
    </div>`);
}

/* ============================ Overlay (with sheet stack / back) ============================ */
let sheetStack: string[] = [];
function openSheet(html: string): void {
  if (!$("#ov").classList.contains("on")) sheetStack = []; // frisch öffnen
  sheetStack.push(html);
  renderSheet();
  $("#ov").classList.add("on");
}
function renderSheet(): void {
  const sh = $("#sheet");
  sh.innerHTML = sheetStack[sheetStack.length - 1] || "";
  sh.scrollTop = 0;
  if (sheetStack.length > 1) {
    const head = $<HTMLElement>("#sheet .sh");
    if (head) { const b = el("button", "backbtn"); b.innerHTML = "‹"; b.title = "Zurück"; b.setAttribute("aria-label", "Zurück"); b.addEventListener("click", sheetBack); head.insertBefore(b, head.firstChild); }
  }
}
function sheetBack(): void { sheetStack.pop(); if (!sheetStack.length) { closeOv(); return; } renderSheet(); }
function closeOv(): void { $("#ov").classList.remove("on"); sheetStack = []; }
$("#ov").addEventListener("click", e => { if (et(e).id === "ov") closeOv(); });
$("#sheet").addEventListener("click", e => { const tn = et(e).closest<HTMLElement>("[data-team]"); if (tn) { openTeam(tn.dataset.team!); return; } const mr = et(e).closest<HTMLElement>("[data-mi]"); if (mr && SHEETGAMES[+mr.dataset.mi!]) openMatchDetail(SHEETGAMES[+mr.dataset.mi!]); });
document.addEventListener("keydown", e => { if (e.key === "Escape") sheetBack(); });

/* ============================ Kopf / Footer / Tools ============================ */
function renderChrome(): void {
  const crest = $("#crestMount"), emLogo = T.empor && T.empor.logo;
  if (crest && emLogo) { crest.classList.add("logo"); crest.innerHTML = `<img src="${emLogo}" alt="${DATA.title}">`; }
  const availLeagues = LEAGUES_LIST.filter(l => leagueAvailable(l.key));
  const tt = $("#teamTitle");
  if (tt) {
    if (availLeagues.length > 1) {
      const seg = (l: League): string => `<button class="lseg-btn${activeLeague === l.key ? ' active' : ''}" onclick="setLeague('${l.key}')" aria-pressed="${activeLeague === l.key}">${l.switchLabel}</button>`;
      tt.innerHTML = `SV Empor Berlin <span class="lseg" role="group" aria-label="Mannschaft wählen">${availLeagues.map(seg).join("")}</span>`;
    } else { tt.textContent = DATA.title; }
  }
  const kick = $<HTMLAnchorElement>("#kickLink"); if (kick) { kick.textContent = DATA.kicker; if (DATA.meta.fupa) { kick.href = DATA.meta.fupa; kick.classList.add("link"); } else { kick.removeAttribute("href"); kick.classList.remove("link"); } }
  try { document.title = DATA.title + " · D-Juniorinnen"; } catch { }
  // Spielplan filter: only offer it when this league actually has non-league games/tournaments.
  const spF = $("#spFilter"); const hasExtra = (DATA.extra || []).length > 0;
  spF.hidden = !hasExtra;
  if (!hasExtra && SPFILTER !== "all") { SPFILTER = "all"; try { localStorage.setItem("empor-spfilter", "all"); } catch { } }
  spF.querySelectorAll<HTMLElement>("button").forEach(x => x.classList.toggle("on", x.dataset.f === SPFILTER));
  $("#subline").textContent = `Saison ${DATA.meta.season} · Stand ${DATA.meta.updated.split("-").reverse().join(".")}`;
  $("#foot").innerHTML = "Privates, nicht-kommerzielles Projekt für die Mannschaft — keine offizielle Vereinsseite.<br>Prognosen sind ein statistisches Modell, kein Orakel.";
  $("#themeBtn").innerHTML = ic('theme', 17);
}
$("#seg").addEventListener("click", e => { if (et(e).dataset.go) showSec(et(e).dataset.go!); });
$("#spFilter").addEventListener("click", e => {
  const b = et(e).closest<HTMLElement>("button"); if (!b) return;
  SPFILTER = b.dataset.f!;
  try { localStorage.setItem("empor-spfilter", SPFILTER); } catch { }
  $("#spFilter").querySelectorAll<HTMLElement>("button").forEach(x => x.classList.toggle("on", x === b));
  renderList(); layoutSchedule(false);
});
$("#lgMount").addEventListener("click", e => { const r = et(e).closest<HTMLElement>(".lg-row"); if (r && LGGAMES[+r.dataset.i!]) openMatchDetail(LGGAMES[+r.dataset.i!]); });
$("#lgFilter").addEventListener("click", e => { const b = et(e).closest<HTMLElement>("button"); if (!b) return; LGFILTER = b.dataset.f!; $("#lgFilter").querySelectorAll<HTMLElement>("button").forEach(x => x.classList.toggle("on", x === b)); renderLeagueGames(); });
$("#lgSearch").addEventListener("input", e => { LGQUERY = (et(e) as HTMLInputElement).value; renderLeagueGames(); });
$("#tblWarn").addEventListener("click", () => { const n = $("#tblWarnNote"); n.hidden = !n.hidden; });
function applyTheme(v: string): void { if (v === "dark" || v === "light") document.documentElement.setAttribute("data-theme", v); else document.documentElement.removeAttribute("data-theme"); }
(function initTheme(): void { try { const v = localStorage.getItem("empor-theme"); if (v) applyTheme(v); } catch { } })();
$("#themeBtn").addEventListener("click", () => {
  // Immer sichtbar umschalten: aktuelle EFFEKTIVE Anzeige (inkl. System) ermitteln, dann kippen.
  let isDark: boolean;
  try {
    const attr = document.documentElement.getAttribute("data-theme");
    isDark = attr === "dark" || (!attr && window.matchMedia("(prefers-color-scheme: dark)").matches);
  } catch { isDark = false; }
  const next = isDark ? "light" : "dark";
  applyTheme(next);
  try { localStorage.setItem("empor-theme", next); } catch { }
});

/* ============================ League switch (title switcher) ============================ */
function renderAll(): void {
  renderChrome(); renderSpot(); renderCountdown(); renderList(); renderMap(); renderTable(); renderLeagueGames();
  const j = MATCHES.findIndex(m => m.status === "next"); if (j >= 0) { selMatch = j; selVenue = MATCHES[j].venue; renderList(); renderMap(); }
  layoutSchedule(true);
}
function setLeague(key: string): void {
  if (key === activeLeague || !leagueAvailable(key)) return;
  loadLeague(key);
  try { localStorage.setItem("empor-league", activeLeague); } catch { }
  renderAll();
}

/* ============================ Init ============================ */
loadLeague((() => { try { return localStorage.getItem("empor-league") || "d2"; } catch { return "d2"; } })());
renderAll();
window.addEventListener("resize", () => { renderMap(); layoutSchedule(false); });
window.addEventListener("load", () => scrollLgToBoundary()); // nach vollem Layout sicher zum Übergang
if (document.fonts && document.fonts.ready) document.fonts.ready.then(scrollLgToBoundary); // Font-Swap verschiebt offsetTop
// Auto-advance: check every minute whether the next game changed (kickoff passed - league or extra).
let LGSIG = "";
setInterval(() => {
  const keyOf = (m: ScheduleItem | null): string => !m ? "" : isExtra(m) ? `x|${m.date}|${m.time}|${m.opp}` : `m|${m.date}|${m.home}|${m.away}`;
  const prevKey = keyOf(firstUpcoming());
  MATCHES = decorateMatches(); EXTRA = decorateExtra();
  if (keyOf(firstUpcoming()) !== prevKey) {
    selMatch = null; const j = MATCHES.findIndex(m => m.status === "next"); if (j >= 0) { selMatch = j; selVenue = MATCHES[j].venue; }
    renderSpot(); renderCountdown(); renderList(); renderMap();
  }
  // Ligaspiele: re-render only when a game changed its live/done status (scroll preserved).
  const sig = leagueGamesList().map(g => g.live ? "L" : g.done ? "D" : "U").join("");
  if (sig !== LGSIG) { LGSIG = sig; renderLeagueGames(false); }
}, 6e4);

// Global entry points for the inline on* handlers in generated HTML (they resolve against the
// classic-script global scope; listing them here also documents the app's public surface).
Object.assign(window, { openTeam, setLeague, closeOv, selectMatch, showNextDetail, openExtraDetail });
