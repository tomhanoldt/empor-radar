districts = open("districts.json").read()

HTML = r'''<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>SV Empor Berlin D-Juniorinnen</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 54 60'><path d='M3 4h48v30c0 13.5-11 21-24 25C14 55 3 47.5 3 34Z' fill='%231b4fd8'/><text x='27' y='37' text-anchor='middle' font-family='Arial' font-weight='700' font-size='23' fill='white'>EB</text></svg>">
<style>
:root{
  --bg:#e9eef7; --surface:#ffffff; --surface-2:#f2f6fd; --ink:#101d3a; --muted:#5a6a8c;
  --line:#d9e2f1; --brand:#1b4fd8; --brand-deep:#122a6b; --brand-soft:#e6edff;
  --next:#f2960b; --next-soft:#fff1d6; --next-ink:#7a4c00;
  --win:#0f9d55; --draw:#78849a; --loss:#e23d4b;
  --shadow:0 1px 2px rgba(16,29,58,.06),0 8px 24px rgba(16,29,58,.08);
  --r:16px;
}
:root:not([data-theme="light"]){
  @media (prefers-color-scheme: dark){
    --bg:#080d1a; --surface:#111a2e; --surface-2:#0d1526; --ink:#e9f0fc; --muted:#93a4c6;
    --line:#233150; --brand:#6b98ff; --brand-deep:#9db9ff; --brand-soft:#17244a;
    --next:#fbbf24; --next-soft:#38300f; --next-ink:#fcd668;
    --win:#2bbf74; --draw:#8593ab; --loss:#f2596a;
    --shadow:0 1px 2px rgba(0,0,0,.4),0 10px 30px rgba(0,0,0,.45);
  }
}
:root[data-theme="dark"]{
  --bg:#080d1a; --surface:#111a2e; --surface-2:#0d1526; --ink:#e9f0fc; --muted:#93a4c6;
  --line:#233150; --brand:#6b98ff; --brand-deep:#9db9ff; --brand-soft:#17244a;
  --next:#fbbf24; --next-soft:#38300f; --next-ink:#fcd668;
  --win:#2bbf74; --draw:#8593ab; --loss:#f2596a;
  --shadow:0 1px 2px rgba(0,0,0,.4),0 10px 30px rgba(0,0,0,.45);
}
*{box-sizing:border-box}
html,body{margin:0}
body{
  background:var(--bg); color:var(--ink);
  font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
  line-height:1.5; -webkit-text-size-adjust:100%;
  padding:max(env(safe-area-inset-top),0px) 0 40px;
}
.wrap{max-width:1160px;margin:0 auto;padding:0 clamp(14px,3vw,26px)}
h1,h2,h3{font-family:"Space Grotesk",Inter,sans-serif;margin:0;line-height:1.1;letter-spacing:-.01em}
a{color:inherit}
.mono-num{font-family:"Space Grotesk",Inter,sans-serif;font-variant-numeric:tabular-nums}

/* ---------- header · Empor-blaues Banner ---------- */
header.top{
  position:relative; overflow:hidden; isolation:isolate;
  border-radius:22px; margin:16px 0 18px; padding:20px clamp(16px,3.2vw,26px);
  color:#fff;
  background:
    radial-gradient(130% 120% at 100% -12%, rgba(255,255,255,.17), transparent 55%),
    linear-gradient(135deg,#1f57e0 0%,#0e2a72 92%);
  box-shadow:0 18px 44px rgba(18,42,107,.34);
}
header.top::before{ /* dezente diagonale Streifen – Trikot-Feel */
  content:""; position:absolute; inset:0; z-index:-1; opacity:.5;
  background:repeating-linear-gradient(115deg, rgba(255,255,255,.05) 0 2px, transparent 2px 22px);
}
.brandrow{display:flex;gap:15px;align-items:center;flex-wrap:wrap}
.crest{width:52px;height:58px;flex:0 0 auto;filter:drop-shadow(0 5px 12px rgba(0,0,0,.28));display:inline-flex;align-items:center;justify-content:center}
.crest>svg,.crest>img{width:100%;height:100%;object-fit:contain;display:block}
.crest.logo{background:#fff;border-radius:13px;padding:6px;height:54px}
.top .id{flex:1 1 auto;min-width:180px}
.top .id .kick{font-size:11.5px;color:rgba(255,255,255,.85);font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.top .id{display:flex;flex-direction:column;align-items:flex-start}
.top .id h1{font-size:clamp(22px,4.6vw,33px);margin-top:3px;color:#fff;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.lseg{display:inline-flex;gap:3px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);border-radius:11px;padding:3px}
.lseg-btn{font:700 clamp(14px,2.4vw,19px) "Space Grotesk";color:rgba(255,255,255,.72);background:transparent;border:0;border-radius:8px;padding:2px 11px;cursor:pointer;transition:.15s;line-height:1.3}
.lseg-btn:hover{color:#fff}
.lseg-btn.active{background:#fff;color:#122a6b}
.top .id .sub{font-size:12.5px;color:rgba(255,255,255,.82);margin-top:5px}
.top .tools{display:flex;gap:8px;align-items:center}
.iconbtn{border:1px solid rgba(255,255,255,.30);background:rgba(255,255,255,.12);color:#fff;
  border-radius:11px;height:38px;padding:0 13px;font:600 13px Inter;cursor:pointer;
  display:inline-flex;align-items:center;gap:7px;transition:.15s;backdrop-filter:blur(4px)}
.iconbtn:hover{background:rgba(255,255,255,.22);border-color:rgba(255,255,255,.55)}

@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(242,150,11,.55)}70%{box-shadow:0 0 0 9px rgba(242,150,11,0)}100%{box-shadow:0 0 0 0 rgba(242,150,11,0)}}

/* ---------- next match spotlight (Hero mit Live-Countdown) ---------- */
.spot{position:relative;overflow:hidden;border-radius:20px;color:#fff;padding:18px 20px;margin:4px 0 16px;
  background:radial-gradient(120% 140% at 12% 0%,#2a5fe6 0%,#153a9b 55%,#0e2a72 100%);
  box-shadow:0 14px 40px rgba(21,58,155,.35)}
.spot-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.spot-eyebrow{display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.16);
  padding:5px 11px;border-radius:999px;font:700 11px Inter;letter-spacing:.05em;text-transform:uppercase}
.spot-eyebrow b{width:7px;height:7px;border-radius:50%;background:var(--next);box-shadow:0 0 0 0 rgba(242,150,11,.6);animation:pulse 2s infinite}
.cd-pill{display:inline-flex;align-items:center;gap:6px;font:700 12px Inter;color:#fff;
  background:rgba(255,255,255,.16);padding:5px 11px;border-radius:999px}
.cd-pill[hidden]{display:none}
.cd-pill .cd-lab{font-weight:600;opacity:.82}
.cd-pill .cd-n{font-family:"Space Grotesk";font-variant-numeric:tabular-nums}
.cd-pill.soon{background:rgba(242,150,11,.32);color:#fff}
.cd-pill.live{background:rgba(226,61,75,.42);color:#fff;font-weight:800;letter-spacing:.03em}
.cd-pill.live .cd-dot{width:7px;height:7px;border-radius:50%;background:#fff;animation:cdblink 1.1s steps(2,end) infinite}
@keyframes cdblink{50%{opacity:.2}}
.cd-pill.done{background:rgba(255,255,255,.13);color:rgba(255,255,255,.82)}
.spot .match{display:flex;align-items:center;gap:12px;margin:0 0 12px;flex-wrap:wrap}
.spot .team{display:flex;align-items:center;gap:9px;font-family:"Space Grotesk";font-weight:600;font-size:clamp(17px,3.4vw,21px)}
.spot .vs{opacity:.7;font-size:12.5px;font-weight:600}
.spot-grid{display:flex;align-items:flex-end;justify-content:space-between;gap:clamp(14px,3vw,28px);flex-wrap:wrap}
.spot .when{font-size:13.5px;opacity:.95;display:flex;gap:14px;flex-wrap:wrap;flex:1 1 auto}
.spot .when span{display:inline-flex;gap:6px;align-items:center}
.spot-odds{flex:1 1 260px;max-width:380px}
.odds-labels{display:flex;justify-content:space-between;font:700 10px Inter;letter-spacing:.04em;text-transform:uppercase;color:rgba(255,255,255,.72);margin-bottom:4px}
.spot .odds{display:flex;gap:2px;border-radius:9px;overflow:hidden;height:24px;font:700 12px Inter}
.spot .odds div{display:grid;place-items:center;color:#fff;min-width:34px}
.spot .odds .w{background:rgba(15,157,85,.92)} .spot .odds .d{background:rgba(120,132,154,.9)} .spot .odds .l{background:rgba(226,61,75,.92)}
.spot .cta{display:flex;gap:9px;flex-wrap:wrap;margin-top:14px}
.btn{border:0;border-radius:11px;padding:10px 14px;font:700 13.5px Inter;cursor:pointer;display:inline-flex;align-items:center;gap:7px;text-decoration:none}
.btn.primary{background:#fff;color:#122a6b}
.btn.ghost{background:rgba(255,255,255,.14);color:#fff}
.btn{transition:background .15s,filter .15s,transform .05s}
.btn:hover{filter:brightness(1.06)}
.btn.ghost:hover{background:rgba(255,255,255,.26);filter:none}
.btn.primary:hover{background:#eef2fb;filter:none}
.btn:active{transform:translateY(1px)}
.badge-logo{width:34px;height:34px;border-radius:9px;display:grid;place-items:center;font:700 13px "Space Grotesk";color:#fff;flex:0 0 auto}
.badge-logo.has-img{background:#fff;border:1px solid var(--line);overflow:hidden;padding:2px}
.badge-logo.has-img img{width:100%;height:100%;object-fit:contain;pointer-events:none}
.ic{display:inline-block;vertical-align:-.16em;flex:0 0 auto}
.meta span{display:inline-flex;align-items:center;gap:5px}
a.kick{text-decoration:none;cursor:default}
a.kick.link{cursor:pointer} a.kick.link:hover{text-decoration:underline;text-underline-offset:2px}
.mrow .wc,.mrow .diff{cursor:pointer}
[data-team]{cursor:pointer}
.gm[data-team]:hover{background:var(--brand-soft)}
.fupa-link{display:inline-block;margin-top:16px;color:var(--brand);font:600 13.5px Inter;text-decoration:none}
.fupa-link:hover{text-decoration:underline;text-underline-offset:2px}

/* ---------- segmented nav (mobile jump) ---------- */
.seg{display:none;position:sticky;top:8px;z-index:30;gap:4px;background:var(--surface);border:1px solid var(--line);
  padding:4px;border-radius:13px;margin:0 0 14px;box-shadow:var(--shadow)}
.seg button{flex:1;border:0;background:transparent;color:var(--muted);font:600 13px Inter;padding:9px;border-radius:9px;cursor:pointer}
.seg button{transition:.15s}
.seg button:hover:not(.on){background:var(--surface-2);color:var(--ink)}
.seg button.on{background:var(--brand);color:#fff}

/* ---------- layout ---------- */
.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:start}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--shadow)}
.panel .ph{padding:15px 16px 6px;display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.panel .ph h2{font-size:16px}
.panel .ph .hint{font-size:12px;color:var(--muted)}
.mapwrap{position:sticky;top:14px}

/* ---------- match list (gegner-zentriert, kompakt) ---------- */
.mlist{padding:6px}
.mrow{display:grid;grid-template-columns:44px 1fr auto;gap:12px;align-items:center;padding:10px 10px;border-radius:12px;cursor:pointer;border:1px solid transparent}
.mrow+.mrow{margin-top:1px}
.mrow:hover{background:var(--surface-2)}
.mrow.sel{background:var(--brand-soft)}
.mrow.next{background:var(--next-soft);border-color:var(--next);padding:14px 12px}
.mrow.sel.next{box-shadow:0 0 0 3px rgba(242,150,11,.22)}
.mdate{display:flex;flex-direction:column;align-items:center;line-height:1.08}
.mdate .dow{font:600 10.5px Inter;color:var(--muted)}
.mdate .d{font:700 18px "Space Grotesk";font-variant-numeric:tabular-nums}
.mrow.next .mdate .d{color:var(--next-ink)}
.mdate .mo{font:600 10px Inter;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.mmain{min-width:0}
.mopp{display:flex;align-items:center;gap:8px;min-width:0}
.mopp .badge-logo{flex:0 0 auto}
.oname{font:600 15px Inter;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.mmeta{display:flex;align-items:center;gap:8px;margin-top:4px;font-size:12px;color:var(--muted);min-width:0}
.mmeta .mtime{display:inline-flex;align-items:center;gap:4px;flex:0 0 auto}
.mmeta .mvenue{display:inline-flex;align-items:center;gap:4px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ha{font:700 10px Inter;letter-spacing:.03em;text-transform:uppercase;padding:2px 7px;border-radius:6px;flex:0 0 auto}
.ha.home{background:var(--brand-soft);color:var(--brand)}
.ha.away{background:var(--surface-2);color:var(--muted);border:1px solid var(--line)}
.mright{display:flex;flex-direction:column;align-items:flex-end;gap:5px;flex:0 0 auto}
.score{font:700 17px "Space Grotesk";padding:3px 9px;border-radius:9px;color:#fff;min-width:50px;text-align:center;font-variant-numeric:tabular-nums}
.score.win{background:var(--win)} .score.loss{background:var(--loss)} .score.draw{background:var(--draw)}
.mwin{display:flex;align-items:center;gap:7px;cursor:pointer}
.mwin .bar{width:54px;height:6px;border-radius:99px;overflow:hidden;display:flex;background:var(--line)}
.mwin .bar i{height:100%} .mwin .bar .w{background:var(--win)} .mwin .bar .d{background:var(--draw)} .mwin .bar .l{background:var(--loss)}
.mwin .pct{font:700 13px "Space Grotesk";color:var(--ink);font-variant-numeric:tabular-nums;min-width:34px;text-align:right}
.nextmark{display:flex;align-items:center;gap:5px;color:var(--next)}
.nextmark svg{width:26px;height:24px;display:block}
.nextmark .lab{font:800 10px Inter;letter-spacing:.06em;text-transform:uppercase;color:var(--next-ink)}
.tinytag{font:700 10px Inter;letter-spacing:.05em;text-transform:uppercase;padding:2px 7px;border-radius:6px}
.tt-next{background:var(--next-soft);color:var(--next-ink)}
.tt-later{background:var(--surface-2);color:var(--muted);border:1px solid var(--line)}
.tt-done{background:var(--surface-2);color:var(--muted)}
.diff{display:inline-flex;gap:1px}
.diff s{width:6px;height:6px;border-radius:50%;background:var(--line)}
.diff s.on{background:var(--next)}

/* ---------- map ---------- */
#mapMount{position:relative}
.mapzoom{position:absolute;top:10px;right:10px;z-index:3;display:flex;flex-direction:column;gap:5px}
.mapzoom button{width:30px;height:30px;border:1px solid var(--line);background:var(--surface);color:var(--ink);
  border-radius:8px;font:700 19px Inter;line-height:1;cursor:pointer;box-shadow:var(--shadow);
  display:grid;place-items:center;transition:.15s}
.mapzoom button:hover{background:var(--surface-2);border-color:var(--brand);color:var(--brand)}
.mapzoom button:disabled{opacity:.4;cursor:default}
svg.map{display:block;width:100%;height:auto;border-radius:0 0 var(--r) var(--r);background:
  linear-gradient(180deg,var(--surface-2),var(--surface))}
svg.map{user-select:none;-webkit-user-select:none;touch-action:pan-y}
svg.map.draggable{cursor:grab;touch-action:none}
svg.map.draggable:active{cursor:grabbing}
.dpath{fill:color-mix(in srgb,var(--brand) 6%,transparent);stroke:var(--line);stroke-width:1;vector-effect:non-scaling-stroke}
:root[data-theme="dark"] .dpath, :root:not([data-theme="light"]) .dpath{fill:rgba(107,152,255,.06)}
.vmark{cursor:pointer}
.vmark circle.dot{stroke:#fff;stroke-width:2}
:root[data-theme="dark"] .vmark circle.dot,:root:not([data-theme="light"]) .vmark circle.dot{stroke:#0d1526}
.vmark.past circle.dot{fill:var(--draw)}
.vmark.later circle.dot{fill:var(--brand)}
.vmark.next circle.dot{fill:var(--next)}
.vmark .ring{fill:none;stroke:var(--next);stroke-width:2;opacity:.9}
.vmark.next .ring{animation:mp 2.2s ease-out infinite}
@keyframes mp{0%{r:10px;opacity:.7}100%{r:26px;opacity:0}}
.vmark.selp circle.dot{stroke:var(--brand);stroke-width:3.5}
.vmark .selhalo{fill:var(--brand);opacity:.14}
.vmark .selring{fill:none;stroke:var(--brand);stroke-width:2.5}
.vmark.selp .vlabel{fill:var(--brand);font-weight:700}
.vlabel{font:600 10.5px Inter;fill:var(--ink);paint-order:stroke;stroke:var(--surface);stroke-width:3px;pointer-events:none}
.maplegend{display:flex;gap:14px;flex-wrap:wrap;padding:10px 14px 14px;font-size:12px;color:var(--muted)}
.maplegend span{display:inline-flex;align-items:center;gap:6px}
.maplegend i{width:11px;height:11px;border-radius:50%;display:inline-block}

/* ---------- table ---------- */
.tablewrap{margin-top:18px}
table.tab{width:100%;border-collapse:collapse;font-size:13.5px}
table.tab th,table.tab td{padding:9px 8px;text-align:center;border-bottom:1px solid var(--line);white-space:nowrap}
table.tab th{font:600 11.5px Inter;color:var(--muted);text-transform:uppercase;letter-spacing:.03em;position:sticky;top:0;background:var(--surface)}
table.tab td.name,table.tab th.name{text-align:left;position:sticky;left:0;background:var(--surface);z-index:1}
table.tab th.name{z-index:2}
table.tab tr.us td.name{background:var(--brand-soft)}
.tname{display:inline-flex;align-items:center;gap:9px;cursor:pointer;font-weight:600;white-space:nowrap}
.tname:hover{color:var(--brand)}
table.tab tr.us td{background:var(--brand-soft)}
table.tab td.pts{font:700 14px "Space Grotesk";color:var(--brand)}
.pos{font:700 13px "Space Grotesk";color:var(--muted);width:22px}
.tbl-scroll{overflow-x:auto}
.zone-up{box-shadow:inset 3px 0 0 var(--win)} .zone-down{box-shadow:inset 3px 0 0 var(--loss)}

/* ---------- modal / drawer ---------- */
.ov{position:fixed;inset:0;background:rgba(8,13,26,.55);backdrop-filter:blur(3px);z-index:80;display:none;align-items:center;justify-content:center;padding:16px}
.ov.on{display:flex}
.sheet{background:var(--surface);border:1px solid var(--line);border-radius:20px;max-width:520px;width:100%;max-height:88vh;overflow:auto;box-shadow:var(--shadow)}
.sheet .sh{padding:18px 18px 12px;display:flex;gap:13px;align-items:center;position:sticky;top:0;background:var(--surface);border-bottom:1px solid var(--line);z-index:1}
.sheet .sh h3{font-size:18px}
.sheet .sh .cx{margin-left:auto;border:1px solid var(--line);background:var(--surface);border-radius:10px;width:34px;height:34px;cursor:pointer;color:var(--ink);font-size:18px;transition:.15s}
.sheet .sh .cx:hover{background:var(--surface-2);border-color:var(--brand);color:var(--brand)}
.sheet .sh .backbtn{border:1px solid var(--line);background:var(--surface);border-radius:10px;width:34px;height:34px;cursor:pointer;color:var(--ink);font-size:22px;line-height:1;flex:0 0 auto;display:grid;place-items:center}
.sheet .sh .backbtn:hover{background:var(--surface-2);border-color:var(--brand);color:var(--brand)}
.sheet .body{padding:16px 18px 20px}
.statgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:4px 0 14px}
.stat{background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:10px;text-align:center}
.stat .v{font:700 18px "Space Grotesk"} .stat .k{font-size:11px;color:var(--muted);margin-top:2px}
.form{display:flex;gap:5px;margin:2px 0 14px}
.form b{width:26px;height:26px;border-radius:8px;display:grid;place-items:center;color:#fff;font:700 12px "Space Grotesk"}
.form b.S{background:var(--win)} .form b.U{background:var(--draw)} .form b.N{background:var(--loss)} .form b.x{background:var(--line);color:var(--muted)}
.section-t{font:600 11px Inter;color:var(--muted);text-transform:uppercase;letter-spacing:.07em;margin:18px 0 9px}
.note{background:var(--surface-2);border:1px solid var(--line);border-left:3px solid var(--brand);border-radius:10px;padding:11px 13px;font-size:13.5px;color:var(--ink)}
.oddsbig{display:flex;gap:2px;height:26px;border-radius:8px;overflow:hidden;margin:13px 0 7px;font:700 12px Inter}
.oddsbig div{display:grid;place-items:center;color:#fff}
.oddsbig .w{background:var(--win)} .oddsbig .d{background:var(--draw)} .oddsbig .l{background:var(--loss)}
.oddskey{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-bottom:4px}
.kv{display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:11px 1px;border-bottom:1px solid var(--line);font-size:13.5px}
.kv:last-of-type{border-bottom:0}
.kv>span{color:var(--muted);font-weight:500}
.kv b{font-family:"Space Grotesk";font-weight:600;color:var(--ink);text-align:right}
.venuelink{display:inline-flex;align-items:center;gap:5px;color:var(--brand);text-decoration:none}
.venuelink:hover{text-decoration:underline;text-underline-offset:2px}
.venuelink .ic{flex:0 0 auto}
.kv b .diff{margin-left:4px}
.cmp{border:1px solid var(--line);border-radius:12px;overflow:hidden;margin-top:2px}
.cmp-head,.cmp-row{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;padding:8px 12px}
.cmp-head{background:var(--surface-2);font-weight:600;font-size:13.5px}
.cmp-row{border-top:1px solid var(--line);font:600 13.5px "Space Grotesk";font-variant-numeric:tabular-nums}
.cmp-a{display:flex;align-items:center;gap:7px;min-width:0}
.cmp-b{display:flex;align-items:center;gap:7px;min-width:0;justify-content:flex-end;text-align:right}
.cmp-head .cmp-b{overflow:hidden}.cmp-head .cmp-b,.cmp-head .cmp-a{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cmp-row .cmp-a{justify-content:flex-end}
.cmp-row .cmp-b{justify-content:flex-start}
.cmp-mid{font:600 11px Inter;color:var(--muted);text-transform:uppercase;letter-spacing:.03em;text-align:center;white-space:nowrap}
.cmp-a.best,.cmp-b.best{color:var(--brand)}
.gmlist{display:flex;flex-direction:column;gap:4px;margin:2px 0 4px}
.gm{display:grid;grid-template-columns:24px 1fr auto;gap:9px;align-items:center;padding:7px 9px;border-radius:10px;background:var(--surface-2)}
.gm-loc{font:700 10px Inter;color:var(--muted);text-align:center;border:1px solid var(--line);border-radius:5px;padding:2px 0}
.gm-opp{display:flex;align-items:center;gap:7px;font-weight:600;font-size:13.5px;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.gm-opp .badge-logo{flex:0 0 auto}
.gm-res{font:700 13.5px "Space Grotesk";padding:3px 9px;border-radius:7px;color:#fff;min-width:44px;text-align:center;flex:0 0 auto}
.gm-res.r-S{background:var(--win)} .gm-res.r-N{background:var(--loss)} .gm-res.r-U{background:var(--draw)}
.gm-res.r-up{background:transparent;color:var(--muted);border:1px solid var(--line)}
details.explain{margin-top:18px;border:1px solid var(--line);border-radius:12px;background:var(--surface);overflow:hidden}
details.explain summary{cursor:pointer;padding:13px 15px;font:600 14px Inter;list-style:none}
details.explain summary::-webkit-details-marker{display:none}
details.explain summary::after{content:"＋";float:right;color:var(--muted)}
details.explain[open] summary::after{content:"－"}
details.explain .ex{padding:0 15px 15px;font-size:13.5px;color:var(--muted)}
details.explain .ex b{color:var(--ink)}
.foot{margin-top:26px;font-size:12px;color:var(--muted);text-align:center;line-height:1.7}
.foot a{color:var(--brand);text-decoration:none}
.venue-popover{padding:16px 18px 20px}
.vmatch{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px dashed var(--line);font-size:13.5px;cursor:pointer}
.vmatch:hover{color:var(--brand)}

@media (max-width:820px){
  .grid{grid-template-columns:1fr}
  .seg{display:flex}
  .mapwrap{position:static}
  section[data-sec]{display:none}
  section[data-sec].active{display:block}
  .statgrid{grid-template-columns:repeat(2,1fr)}
  /* Theme-Umschalter oben rechts statt eigene Zeile (spart Höhe) */
  .top .tools{position:absolute;top:16px;right:16px}
  .top .id{min-width:auto;padding-right:46px}
}
</style>
</head>
<body>
<div class="wrap">

  <header class="top">
    <div class="brandrow">
      <span class="crest" id="crestMount" role="img" aria-label="SV Empor Berlin II">
        <svg viewBox="0 0 54 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M3 4h48v30c0 13.5-11 21-24 25C14 55 3 47.5 3 34Z" fill="#fff"/>
          <path d="M3 4h48v9H3Z" fill="#1b4fd8"/>
          <text x="27" y="35" text-anchor="middle" font-family="Space Grotesk,Arial,sans-serif" font-weight="700" font-size="19" fill="#122a6b" letter-spacing="1">EB</text>
          <circle cx="27" cy="46" r="6.8" fill="#1b4fd8"/>
          <path d="M27 42.6l3.4 2.35-1.3 3.85h-4.2L23.6 45z" fill="#fff"/>
          <path d="M3 4h48v30c0 13.5-11 21-24 25C14 55 3 47.5 3 34Z" fill="none" stroke="#122a6b" stroke-opacity=".18" stroke-width="1.5"/>
        </svg>
      </span>
      <div class="id">
        <a class="kick" id="kickLink" target="_blank" rel="noopener">D-Juniorinnen · Bezirksliga Berlin · Staffel 1</a>
        <h1 id="teamTitle">SV Empor Berlin D II</h1>
        <div class="sub" id="subline">Saison 2026/27</div>
      </div>
      <div class="tools">
        <button class="iconbtn" id="themeBtn" title="Hell/Dunkel"></button>
      </div>
    </div>
  </header>

  <div id="spotMount"></div>

  <nav class="seg" id="seg">
    <button data-go="spiele" class="on">Spiele</button>
    <button data-go="karte">Karte</button>
    <button data-go="tabelle">Tabelle</button>
  </nav>

  <div class="grid">
    <section data-sec="spiele" class="active">
      <div class="panel">
        <div class="ph"><h2>Spielplan</h2><span class="hint">Tippen für Ort auf der Karte</span></div>
        <div class="mlist" id="mlist"></div>
      </div>
    </section>

    <section data-sec="karte">
      <div class="panel mapwrap">
        <div class="ph"><h2>Spielorte</h2><span class="hint" id="mapHint">Alle Plätze der Saison</span></div>
        <div id="mapMount"></div>
        <div class="maplegend">
          <span><i style="background:var(--next)"></i>Nächstes Spiel</span>
          <span><i style="background:var(--brand)"></i>Kommend (je näher, desto größer)</span>
          <span><i style="background:var(--draw)"></i>Gespielt</span>
        </div>
      </div>
    </section>
  </div>

  <section data-sec="tabelle" class="tablewrap">
    <div class="panel">
      <div class="ph"><h2>Tabelle</h2><span class="hint">Logo/Name antippen für Team-Details</span></div>
      <div class="tbl-scroll">
        <table class="tab" id="tab"></table>
      </div>
    </div>
  </section>

  <div class="foot" id="foot"></div>
</div>

<div class="ov" id="ov"><div class="sheet" id="sheet"></div></div>

<script>
/* =========================================================================
   DATEN  —  hier wöchentlich pflegen (2 Handgriffe):
   1) table[]  : aktuelle Tabelle von fussball.de übernehmen (sp,g,u,v,gf,ga)
   2) matches[]: bei gespielten Spielen "score":[heim,gast] eintragen
   Alles andere (Karte, Prognosen, Form) rechnet sich daraus automatisch.
   Optional: bei einem Team logo:"data:image/png;base64,...." setzen (nur eingebettete
   data:-URIs funktionieren im geteilten Artefakt – externe Bild-Links werden blockiert).
   Ohne logo wird automatisch das farbige Monogramm-Badge angezeigt.
   ========================================================================= */
const LEAGUE_D2 = {
  key:"d2", switchLabel:"D II", title:"SV Empor Berlin D II",
  kicker:"D-Juniorinnen · Bezirksliga Berlin · Staffel 1",
  meta:{
    updated:"2026-09-18",
    season:"2026/27",
    fupa:"https://www.fupa.net/league/d-juniorinnen-bl-1-hinrunde"
  },
  // Modell-Stellschrauben – siehe Erklärung unten im Team-Fenster
  config:{
    pseudoGames:4,   // Shrinkage: unsichere Werte werden Richtung Ligaschnitt gezogen. Wirkung sinkt, je mehr echte Spiele da sind.
    iters:80,        // Iterationen für die gegner-adjustierte Stärke (Konvergenz)
    homeAdvFallback:1.15, // Heimvorteil, solange zu wenig Ergebnisse für eine Schätzung da sind
    maxGoals:9
  },
  venues:{
    jahn:    {name:"Friedrich-Ludwig-Jahn-Sportpark (KR2)", address:"Cantianstr. 24, 10437 Berlin",           lat:52.5416, lng:13.4038},
    pfeffer: {name:"Sportplatz Esplanadestraße (KR1)",      address:"Esplanade 25, 13187 Berlin",              lat:52.5690, lng:13.4045},
    berolina:{name:"Sportplatz Auguststraße (KR1)",         address:"Kleine Hamburger Straße 6, 10117 Berlin", lat:52.5248, lng:13.3944},
    blaugelb:{name:"Sportplatz Rennbahnstraße (KR1)",       address:"Rennbahnstr. 45, 13086 Berlin",           lat:52.5560, lng:13.4630},
    rotation:{name:"Tesch-Sportplatz (KR1)",                address:"Dunckerstr. 59-60, 10439 Berlin",         lat:52.5525, lng:13.4230},
    tsc:     {name:"Sportplatz Hohenschönhauser Str. (KR1)",address:"Hohenschönhauser Str. 76, 10369 Berlin",  lat:52.5300, lng:13.4715}
  },
  teams:{
    empor:    {name:"SV Empor Berlin II",       short:"EMP", color:"#1b4fd8", us:true},
    berolina: {name:"Berolina Mitte II",        short:"BER", color:"#2464c9"},
    wartenberg:{name:"Wartenberger SV",         short:"WAR", color:"#2e7d32"},
    rotation: {name:"Rotation Prenzlauer Berg", short:"ROT", color:"#d0342c"},
    pankow:   {name:"Borussia Pankow II",       short:"PAN", color:"#1f8a4c"},
    blaugelb: {name:"SV Blau-Gelb Berlin",      short:"BGB", color:"#e0a100"},
    concordia:{name:"FC Concordia Wilhelmsruh", short:"CON", color:"#1565c0"},
    pfeffer:  {name:"Pfeffersport",             short:"PFE", color:"#e5561d"},
    pandas:   {name:"Berlin Pandas",            short:"PAN2",color:"#334155"},
    buchholz: {name:"SV Buchholz",              short:"BUC", color:"#6d4c41"},
    tsc:      {name:"Berliner TSC",             short:"TSC", color:"#0f9488"}
  },
  // Tabelle – vom Scraper aus fupa-Ergebnissen berechnet (zwischen den AUTO-Markern). Nicht von Hand editieren.
  table:[
    // >>> AUTO:table
    {team:"berolina",   sp:2, g:2, u:0, v:0, gf:13, ga:1},
    {team:"wartenberg", sp:2, g:2, u:0, v:0, gf:8,  ga:0},
    {team:"rotation",   sp:1, g:1, u:0, v:0, gf:10, ga:2},
    {team:"pankow",     sp:1, g:1, u:0, v:0, gf:10, ga:3},
    {team:"blaugelb",   sp:2, g:1, u:0, v:1, gf:9,  ga:4},
    {team:"empor",      sp:2, g:1, u:0, v:1, gf:3,  ga:7},
    {team:"concordia",  sp:2, g:1, u:0, v:1, gf:6,  ga:11},
    {team:"pfeffer",    sp:1, g:0, u:0, v:1, gf:2,  ga:3},
    {team:"pandas",     sp:1, g:0, u:0, v:1, gf:0,  ga:4},
    {team:"buchholz",   sp:2, g:0, u:0, v:2, gf:2,  ga:12},
    {team:"tsc",        sp:2, g:0, u:0, v:2, gf:3,  ga:19},
    // <<< AUTO:table
  ],
  // Empors Spiele (Hinrunde). score:[heim,gast] eintragen sobald gespielt.
  matches:[
    {date:"2026-09-12",time:"11:30",home:"empor",   away:"concordia",venue:"jahn",    score:[0,5], st:2,  url:"https://www.fussball.de/spiel/sv-empor-berlin-ii-fc-concordia-wilhelmsruh/-/spiel/031G0ELR4O000000VS5489BTVVG7L386"},
    {date:"2026-09-16",time:"17:30",home:"pfeffer",  away:"empor",    venue:"pfeffer", score:[2,3], st:1,  url:"https://www.fussball.de/spiel/pfeffersport-sv-empor-berlin-ii/-/spiel/031G0ELRDS000000VS5489BTVVG7L386"},
    {date:"2026-09-19",time:"09:00",home:"berolina", away:"empor",    venue:"berolina",score:null,  st:3,  url:"https://www.fussball.de/spiel/berolina-mitte-ii-sv-empor-berlin-ii/-/spiel/031G0ELR00000000VS5489BTVVG7L386"},
    {date:"2026-09-26",time:"12:00",home:"empor",    away:"buchholz", venue:"jahn",    score:null,  st:4,  url:"https://www.fussball.de/spiel/sv-empor-berlin-ii-sv-buchholz/-/spiel/031G0ELQOK000000VS5489BTVVG7L386"},
    {date:"2026-10-10",time:"12:00",home:"blaugelb", away:"empor",    venue:"blaugelb",score:null,  st:5,  url:"https://www.fussball.de/spiel/sv-blau-gelb-berlin-sv-empor-berlin-ii/-/spiel/031G0ELQCG000000VS5489BTVVG7L386"},
    {date:"2026-11-07",time:"11:30",home:"empor",    away:"pankow",   venue:"jahn",    score:null,  st:6,  url:"https://www.fussball.de/spiel/sv-empor-berlin-ii-borussia-pankow-ii/-/spiel/031G0ELQ8S000000VS5489BTVVG7L386"},
    {date:"2026-11-21",time:"10:20",home:"rotation", away:"empor",    venue:"rotation",score:null,  st:7,  url:"https://www.fussball.de/spiel/rotation-prenzlauer-berg-sv-empor-berlin-ii/-/spiel/031G0ELQ58000000VS5489BTVVG7L386"},
    {date:"2026-12-06",time:"10:45",home:"tsc",      away:"empor",    venue:"tsc",     score:null,  st:9,  url:"https://www.fussball.de/spiel/berliner-tsc-sv-empor-berlin-ii/-/spiel/031G0ELRP0000000VS5489BTVVG7L386"},
    {date:"2026-12-12",time:"11:30",home:"empor",    away:"wartenberg",venue:"jahn",   score:null,  st:10, url:"https://www.fussball.de/spiel/sv-empor-berlin-ii-wartenberger-sv/-/spiel/031G0ELRHO000000VS5489BTVVG7L386"},
    {date:"2026-12-19",time:"11:30",home:"empor",    away:"pandas",   venue:"jahn",    score:null,  st:11, url:"https://www.fussball.de/spiel/sv-empor-berlin-ii-berlin-pandas/-/spiel/031G0ELQJG000000VS5489BTVVG7L386"}
  ],
  /* Ergebnisse der ÜBRIGEN Liga-Spiele (ohne Empor) – für die gegner-adjustierte Stärke.
     Je Spieltag hier die anderen Partien eintragen: {home:"kürzel", away:"kürzel", hs:heimtore, as:gasttore}.
     Empors eigene Ergebnisse werden automatisch aus matches[] übernommen – hier NICHT doppeln.
     Solange eine Partie fehlt, greift das Modell für die betroffenen Teams auf die Tabellen-Tore zurück.
     Kürzel = die Schlüssel aus teams{} (berolina, wartenberg, rotation, pankow, blaugelb,
     concordia, pfeffer, pandas, buchholz, tsc). Beispiel: {home:"berolina", away:"buchholz", hs:7, as:0}. */
  results:[
    // >>> AUTO:results
    {home:"buchholz", away:"rotation", hs:2, as:10},
    {home:"concordia", away:"berolina", hs:1, as:11},
    {home:"tsc", away:"blaugelb", hs:0, as:9},
    {home:"wartenberg", away:"pandas", hs:4, as:0},
    {home:"berolina", away:"buchholz", hs:2, as:0},
    {home:"blaugelb", away:"wartenberg", hs:0, as:4},
    {home:"pankow", away:"tsc", hs:10, as:3},
    // <<< AUTO:results
  ],
  /* Künftige Liga-Ansetzungen der ÜBRIGEN Teams (ohne Empor) – nur für die Team-Details
     im Popover (kommende Gegner). VOM SCRAPER aus fupa erzeugt (section "PRE").
     Format: {home:"kürzel", away:"kürzel", date:"YYYY-MM-DD"}. Fließt NICHT ins Modell ein. */
  fixtures:[
    // >>> AUTO:fixtures
    {home:"pfeffer", away:"blaugelb", date:"2026-09-19"},
    {home:"concordia", away:"pandas", date:"2026-09-20"},
    {home:"tsc", away:"rotation", date:"2026-09-20"},
    {home:"wartenberg", away:"pankow", date:"2026-09-20"},
    {home:"pandas", away:"pfeffer", date:"2026-09-21"},
    {home:"blaugelb", away:"concordia", date:"2026-09-26"},
    {home:"pandas", away:"berolina", date:"2026-09-26"},
    {home:"rotation", away:"wartenberg", date:"2026-09-26"},
    {home:"pankow", away:"pfeffer", date:"2026-09-27"},
    {home:"pandas", away:"buchholz", date:"2026-10-10"},
    {home:"rotation", away:"concordia", date:"2026-10-10"},
    {home:"pankow", away:"berolina", date:"2026-10-11"},
    {home:"tsc", away:"wartenberg", date:"2026-10-11"},
    // <<< AUTO:fixtures
  ]
};

/* Vereinslogos – vom Scraper als data:-URI eingebettet (Quelle: fupa, öffentliche Vereinswappen).
   Werden zur Laufzeit in DATA.teams[key].logo gemischt; ohne Eintrag bleibt das Monogramm-Badge. */
const SCRAPED_LOGOS = {
  // >>> AUTO:logos
  berolina:"data:image/png;base64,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",
  blaugelb:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAAHqsLF6AAABP2lDQ1BpY2MAAHicfZC/SwJxGMY/11WWWA05NBQcJU0FUUtTgYZOEfgj1Kbz/FGgdt33QprLoaloiEZrCaLZxhz6A4KgIQqirdWghpKLrw5aUM/yfnh4Xt6XB5TnvFEQ3RoUirYVDvm1eCKpuV5Q8dLPIGO6IczlSDAKIPSSMGwrzw+936PIeTe9rhfTO6/Xq8kFpbo7UY4FP1Yu+F/udEYYwBfgM0zLBkUDxku2KXkJ8BrrehqUODBlxRNJUPakn2vxieRUiy8lW9FwAJQaoOU6ONXBhfy2vCslv/dkirEI0AeMIggTwv9HpreZCRBgBmRfv3sQ2bnZ1pZnEXqeHOdtElyH0DhynM9Tx2mcgfoIta32/mYF5uugHrS91DFc7cPIQ9vzVWCoDNUbU7f0pqUCXdkNqJ/DQAKGb8G99g3j4l+xfPB+eQAAAdpQTFRFTGlxHxsYmJaVmpeVmZeXpqakAAAANzc3/f39cm5wCQcGXlpYfXp4BAAABwAE/Pv/+Pf38O/usK2tSUZEvLu6l5SU8/HxW1lY+/r6w8LB6ejn4N/fgYGB5+bm2tnY3dva19bU8/LyzMvLmpiW2tjX2djW////AGesBAAA8Ow07+o0BwAA///+AGWqCgAA//9G//9TJSABA2it/fdAtrA7/v//BmuyAF6lBAAHIR0a//76+/Y4/v39//9JEhwkJ3S69/I8EAQA4uHhAFeaKnvGGHG6ByxF//s9AEuPzMnJFwgA7u749/b1C2616unriIaB2NMljIyMxcPC19XUADNq4Nsk3enzwr4v0c/NXVsY9O84vr3C29rZACNMd3YArapDW4ywqqinAmKbFA4Jz97puLe2zsoorKlzHmOa5+IrDggE8O/sF2qhC0l2ZWJGHF2NNjIttMrbPDg17+oqoJ6dysjAEBYbLyspc3BuureYJyMhPFBfp6QBZJa4FREPJG+yzsk4ubZgLnirgIaJk7HHaWZkHBgWpsPWEDxZT4GkT0tKM0lYtrSFxsSnRUE/r6wIFFF+VlNRg6C3w9XiYl8/oZ5aRHWXsrCqzMqfo6OjkY5vi4gIVlNAMHy+V6ZDswAAAH90Uk5TAPr9/W+FKQL+ATv+/hYL+O7Gd/6LYs5H35fDsWe+sbSp2J373vH//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////iMvia0AAAAJcEhZcwAACxMAAAsTAQCanBgAAAC0ZVhJZklJKgAIAAAABgASAQMAAQAAAAEAAAAaAQUAAQAAAFYAAAAbAQUAAQAAAF4AAAAoAQMAAQAAAAIAAAATAgMAAQAAAAEAAABphwQAAQAAAGYAAAAAAAAASRkBAOgDAABJGQEA6AMAAAYAAJAHAAQAAAAwMjEwAZEHAAQAAAABAgMAAKAHAAQAAAAwMTAwAaADAAEAAAD//wAAAqAEAAEAAABAAAAAA6AEAAEAAABAAAAAAAAAAB94ahkAAAgISURBVHiclVeHVhtJFq3BNmoRnNOknd2dc25X9+uWdmSEjNQCJYICAgRIWJZNzmBytIkGp3HOM/uze6pbAokwnr3nIJVeX91X99WrKsHYOQuM8TeKmlEkxjjB54bEmAMpqAGJMZLdmvTIHLiaziQlxuAJ6y5cY4yRS28IMZbXsTOmKUpIcdoZM+D/BDHwplbbMmIgewBNDHSXDDfsjL0Ne2QvMcYqpnU9xgT47G8HkOwiYBhtqqKgOVPjtALJ1xzao/GAe8cKkN5kzAKAX8kHZFl2edHm4PhiBibCG+n0810PopSAmYYisoVl2MwAY1ghol//ZX28eq4I1eLpk8N5UbkIIBlQFGUkrirKbStgaM2K0ttb49vOB0C4oy71ZkYWrIA2CCB+a9zXn7UCXZh1tOW0W2pvXqOhFeAcuKMWArLeYYbigUJAlruw7wA0ax5bLpcstwKVlcRF4GLTh7258Hv9MerArZq2tITDHvE1dJr2MOGy3DfyCpNhQyyi67o8xn/IV8P2jx4i2sT5/GeGie9OxKZULkrMGLjW5r91AH9+7Lx9SIBh4I5fVRRFCbwaHV0KqIqqHiEkocXfiMo6M1j7mlvAiL+YAMcK9dw1tLZmtRcYHcenztIU0DoJWCHATBV4hZHiFNTg6XDjCzgcqIMWfxRQVUUpIciyq8vrRh2FFjXeBq2jWT1KkGW5tQmGtNhD4Gaq4wRZ1kWqJGE9hCcAP5zkjL7bsjswMOUJh/UuLzAbek0pcFSbBNvl/ljt0NO99Fx87H3fgEukEph3XCgsxo+VsUh+CfOp9MfYJKu3TY0K8ImIXkSINFH0+0KvC9jKUcWD9dNjY2Njb5tiVAexf0thZzeua5pIfvOyzV702Hbj3Gm4ahHO/npyv3w3aLmwnS2ri/12EkjKE86s47+HHeV0WuNAjeOAUAd8dJr9pCi+0QtrPjFQSwna3W6TobajGyOi40oJBiTcdwpGVooujNdkR2qypQoIAQ9EmqxvDe3YXsv5SglVlR0ijaKOoNmdubAT2jkyB7qSIhi47/TF42517StGSgmUcLzOiTI/8Pu6fWpNDgvFhHWgP/caoBS0u+2qsNLjKyKU1T+EJFGICARNuAn0ZorrUFbfeM8L1CVXyRATeeBUVbWUUKu3RN3Y76zqX4UoWntpJcvqa2W99qE402hFbC+zaEcIslwr0gCLlT2dVtGOEmRZpAHHRNX8O2jR9uMEvfZ3IMFBVakX0Nx3jhFkK40jqRE6c1g6JCy3yi6XLHaG3rLkxjAHqCPRXyBcjgYbB6YGpnbDnqmBKZEGDjpD2K+7abV7NYKRjb25rufvw2nvkKf2nlfDBEmg1X/ntw749Mbeh+nP7/vSc16PrLek3MIwR7VFsP+zMtYojttwSzgc1i03Bq4c7k07+LOSvSvcaJS7Vtictu9TsZmirWueJI4nB5tfnPGVg9ONRRRXQ6xo8wtcbKPlhkbdQmukKTZRmGEBP2vk2Hw2MzY2NvNsOcijF1jpc2YrN7BKFq5Maj+xY8eDjZ2/egGAG8bPFUe+bmOXYeD/hVZ+kMXGzqKNE9Ft/jdB5JCkUoEzfDbx57b/P38L/prbJwjUARi+0+1Xj8I3nslk2n1FkVMFDEND2/3mwlFlIrswisnRSbwczxZCqvN0ARgakh/f+AMHGoHuV1jKbO/0qk5fs6L4mpt9fykgoOHunXa/uPJEusD4pxCk0fb2Yfdad/OnC+le3+kWANTRF/Erp2BFzY737my3v0Q8s4N4pnsJa93Z02eAHN/HxKZQ0hD/+MiZVYWFV29GEdpu78ROjdtdc6oFDZilxBmKJhyUgCSmIawEFnpffn3Z231rYRRLf2KtO3B6DaCtcD7czztEJV6UAZLmbrt/y58NZFVVbc7kNG+8plk9UaCM+B9ec6uv8x4g4XjyjjQkRSD+4JFTrEp2YVRyvxwPnLyMZVQfaWnqgdCoIpqYHySE+DpCkwUr4g7z+cQVdppAg8tV2/XQK+oHrPLQKk/hCu+HYUimlYMGO1WgVhxInnsdhmllkScStG42RmrSXJW8lb8UkGVZb21pippWVmdD6KCeKv4lSlGzwVLCivoNAVnWLStus7FBT3rmo4t4QsOApqHj/i2n/xsCsmXlsVe0VpJe7POeTv4Cw4tVw0Iy/mBk+5sCsmVlybTSL81TaPHdJIlf6aaVfn6SwFapwIEVAMY6TXbwMkAb5I5FYPj4idRPm1ONuu7xmH/izYJLWHG7gZyDOjHMqWedgA7uKD4T7awCSQpOR8J9yXTfXPrz0FC6byg8MNRnzAztesxVEUis8MkkdQKY5fO4ZD88uu3sEq7Q8panLz33ee7D9FB6aCY93ZLue7qXmPK4hJXfvaIc2ovNFIA/iKK4VnS221m5JFGwfmv36dOBjQ99G1N9z/fmnm883wg/HTCvJL1WF6vi1sShkyOqxI8lV4eN3UCIgvUNrS7rtna5rDfz4j5clZSYRopoHtfPl949NlZhaA4Kvi3+hXsUuqu162HiHdE+Lh35PmN2Vn0JVXxwcCbiOlVDb4w8CxIltctHr0YBG6u4iEoeizVtRVr1YyK63BiZWY6J8v1QffzqZHmJm+gZ5I7Y8rOxhkiksYCGSGTrbdNgjPNKDb9Un5T+QOL8uYtIVE1wcgSDwYmJoHgVLw5Os3eBSxXMdnL2Auw2Zqu4elP0zWSo00IulAAgXf/pPLOdnrx4HiarvKII5r+OJ+b+H2kHmpkjG75gAAAAAElFTkSuQmCC",
  buchholz:"data:image/png;base64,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",
  concordia:"data:image/png;base64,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",
  empor:"data:image/png;base64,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",
  pandas:"data:image/png;base64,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",
  pankow:"data:image/png;base64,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",
  pfeffer:"data:image/png;base64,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",
  rotation:"data:image/png;base64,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",
  tsc:"data:image/png;base64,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",
  wartenberg:"data:image/png;base64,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",
    // <<< AUTO:logos
};
/* fupa-Team-Seiten (vom Scraper) – zur Laufzeit in DATA.teams[key].fupa gemischt. */
const SCRAPED_LINKS = {
  // >>> AUTO:links
  berolina:"https://www.fupa.net/team/sv-bw-berolina-mitte-49-wu13-2-autumn2026",
  blaugelb:"https://www.fupa.net/team/sv-blau-gelb-berlin-wu13-1-autumn2026",
  buchholz:"https://www.fupa.net/team/sv-buchholz-wu13-1-autumn2026",
  concordia:"https://www.fupa.net/team/fc-concordia-wilhelmsruh-1895-wu13-1-autumn2026",
  empor:"https://www.fupa.net/team/sv-empor-berlin-wu13-2-autumn2026",
  pandas:"https://www.fupa.net/team/berlin-pandas-wu13-1-autumn2026",
  pankow:"https://www.fupa.net/team/borussia-pankow-1960-wu13-2-autumn2026",
  pfeffer:"https://www.fupa.net/team/pfeffersport-wu13-1-autumn2026",
  rotation:"https://www.fupa.net/team/sg-rotation-prenzlauer-berg-wu13-1-autumn2026",
  tsc:"https://www.fupa.net/team/berliner-tsc-wu13-1-autumn2026",
  wartenberg:"https://www.fupa.net/team/wartenberger-sv-1974-wu13-1-autumn2026",
    // <<< AUTO:links
};
LEAGUE_D2.logos = SCRAPED_LOGOS;
LEAGUE_D2.links = SCRAPED_LINKS;

/* Zweite Mannschaft (D1 / Landesliga) – komplett vom Scraper generiert. */
const LEAGUE_D1 = {
  // >>> AUTO:d1

 "ready": true,
 "key": "d1",
 "switchLabel": "D I",
 "title": "SV Empor Berlin D I",
 "kicker": "D-Juniorinnen · Landesliga Berlin · Staffel 1",
 "meta": {
  "updated": "2026-09-18",
  "season": "2026/27",
  "fupa": "https://www.fupa.net/league/d-juniorinnen-landesliga-staffel-1-hinrunde"
 },
 "config": {
  "pseudoGames": 4,
  "iters": 80,
  "homeAdvFallback": 1.15,
  "maxGoals": 9
 },
 "teams": {
  "borussia-pankow-1960": {
   "name": "Borussia Pankow 1960",
   "short": "BPA",
   "color": "#2464c9"
  },
  "bsc-kickers-1900": {
   "name": "BSC Kickers 1900",
   "short": "BSCK",
   "color": "#d0342c"
  },
  "bsc-rehberge-1945": {
   "name": "BSC Rehberge 1945",
   "short": "REH",
   "color": "#1f8a4c"
  },
  "empor": {
   "name": "SV Empor Berlin",
   "short": "EMPOR",
   "color": "#1b4fd8",
   "us": true
  },
  "fsv-hansa-07": {
   "name": "FSV Hansa 07",
   "short": "HAN",
   "color": "#e0a100"
  },
  "sc-siemensstadt": {
   "name": "SC Siemensstadt",
   "short": "SCS",
   "color": "#1565c0"
  },
  "sc-staaken": {
   "name": "SC Staaken",
   "short": "SCS",
   "color": "#e5561d"
  },
  "sv-bw-hohen-neuendorf": {
   "name": "SV BW Hohen Neuendorf",
   "short": "BWHN",
   "color": "#0f9488"
  },
  "sv-rot-weiss-viktoria-mitte-08": {
   "name": "SV Rot-Weiß Viktoria Mitte 08",
   "short": "VIM",
   "color": "#6d4c41"
  },
  "tuerkiyemspor-berlin": {
   "name": "Türkiyemspor Berlin",
   "short": "TÜRK",
   "color": "#7c3aed"
  },
  "vfb-einheit-zu-pankow-1893": {
   "name": "VfB Einheit zu Pankow 1893",
   "short": "EZP",
   "color": "#0891b2"
  }
 },
 "venues": {
  "paul-zobel-sportplatz-12253": {
   "name": "Paul-Zobel-Sportplatz",
   "address": "Hermann-Hesse-Straße 80 13156 Berlin",
   "lat": 52.5750585,
   "lng": 13.3913838
  },
  "friedrich-ludwig-jahn-sportpark-1918": {
   "name": "Friedrich-Ludwig-Jahn-Sportpark",
   "address": "Cantianstraße 24 10437 Berlin",
   "lat": 52.54304594784793,
   "lng": 13.405400779345719
  },
  "sportpark-staaken-11621": {
   "name": "Sportpark Staaken",
   "address": "Eichholzbahn 116 13591 Berlin",
   "lat": 52.5376504,
   "lng": 13.1450648
  },
  "waldstadion--17933": {
   "name": "Waldstadion ",
   "address": "Rohrdamm 61-64 13629 Berlin",
   "lat": 52.545532178813154,
   "lng": 13.257971066131631
  },
  "sportplatz-niederheide-19914": {
   "name": "Sportplatz Niederheide",
   "address": "Friedrich-Engels-Str. 21a 16540 Hohen Neuendorf",
   "lat": 52.6787775,
   "lng": 13.2618066
  }
 },
 "table": [
  {
   "team": "empor",
   "sp": 2,
   "g": 2,
   "u": 0,
   "v": 0,
   "gf": 10,
   "ga": 3
  },
  {
   "team": "sc-siemensstadt",
   "sp": 2,
   "g": 2,
   "u": 0,
   "v": 0,
   "gf": 7,
   "ga": 3
  },
  {
   "team": "borussia-pankow-1960",
   "sp": 1,
   "g": 1,
   "u": 0,
   "v": 0,
   "gf": 3,
   "ga": 0
  },
  {
   "team": "sv-bw-hohen-neuendorf",
   "sp": 1,
   "g": 1,
   "u": 0,
   "v": 0,
   "gf": 2,
   "ga": 1
  },
  {
   "team": "vfb-einheit-zu-pankow-1893",
   "sp": 2,
   "g": 1,
   "u": 0,
   "v": 1,
   "gf": 6,
   "ga": 6
  },
  {
   "team": "bsc-kickers-1900",
   "sp": 2,
   "g": 1,
   "u": 0,
   "v": 1,
   "gf": 3,
   "ga": 3
  },
  {
   "team": "sv-rot-weiss-viktoria-mitte-08",
   "sp": 2,
   "g": 1,
   "u": 0,
   "v": 1,
   "gf": 5,
   "ga": 6
  },
  {
   "team": "sc-staaken",
   "sp": 1,
   "g": 0,
   "u": 0,
   "v": 1,
   "gf": 1,
   "ga": 2
  },
  {
   "team": "tuerkiyemspor-berlin",
   "sp": 2,
   "g": 0,
   "u": 0,
   "v": 2,
   "gf": 1,
   "ga": 4
  },
  {
   "team": "fsv-hansa-07",
   "sp": 2,
   "g": 0,
   "u": 0,
   "v": 2,
   "gf": 3,
   "ga": 8
  },
  {
   "team": "bsc-rehberge-1945",
   "sp": 1,
   "g": 0,
   "u": 0,
   "v": 1,
   "gf": 2,
   "ga": 7
  }
 ],
 "matches": [
  {
   "date": "2026-09-06",
   "time": "12:45",
   "home": "vfb-einheit-zu-pankow-1893",
   "away": "empor",
   "venue": "paul-zobel-sportplatz-12253",
   "score": [
    1,
    3
   ],
   "st": null,
   "url": ""
  },
  {
   "date": "2026-09-17",
   "time": "17:15",
   "home": "empor",
   "away": "bsc-rehberge-1945",
   "venue": "friedrich-ludwig-jahn-sportpark-1918",
   "score": [
    7,
    2
   ],
   "st": null,
   "url": ""
  },
  {
   "date": "2026-09-19",
   "time": "11:30",
   "home": "sc-staaken",
   "away": "empor",
   "venue": "sportpark-staaken-11621",
   "score": null,
   "st": null,
   "url": ""
  },
  {
   "date": "2026-09-26",
   "time": "09:00",
   "home": "empor",
   "away": "sv-rot-weiss-viktoria-mitte-08",
   "venue": "friedrich-ludwig-jahn-sportpark-1918",
   "score": null,
   "st": null,
   "url": ""
  },
  {
   "date": "2026-11-07",
   "time": "09:00",
   "home": "empor",
   "away": "bsc-kickers-1900",
   "venue": "friedrich-ludwig-jahn-sportpark-1918",
   "score": null,
   "st": null,
   "url": ""
  },
  {
   "date": "2026-11-21",
   "time": "10:00",
   "home": "sc-siemensstadt",
   "away": "empor",
   "venue": "waldstadion--17933",
   "score": null,
   "st": null,
   "url": ""
  },
  {
   "date": "2026-11-28",
   "time": "09:00",
   "home": "empor",
   "away": "tuerkiyemspor-berlin",
   "venue": "friedrich-ludwig-jahn-sportpark-1918",
   "score": null,
   "st": null,
   "url": ""
  },
  {
   "date": "2026-12-05",
   "time": "09:30",
   "home": "sv-bw-hohen-neuendorf",
   "away": "empor",
   "venue": "sportplatz-niederheide-19914",
   "score": null,
   "st": null,
   "url": ""
  },
  {
   "date": "2026-12-12",
   "time": "09:00",
   "home": "empor",
   "away": "borussia-pankow-1960",
   "venue": "friedrich-ludwig-jahn-sportpark-1918",
   "score": null,
   "st": null,
   "url": ""
  },
  {
   "date": "2026-12-19",
   "time": "09:00",
   "home": "empor",
   "away": "fsv-hansa-07",
   "venue": "friedrich-ludwig-jahn-sportpark-1918",
   "score": null,
   "st": null,
   "url": ""
  }
 ],
 "results": [
  {
   "home": "borussia-pankow-1960",
   "away": "fsv-hansa-07",
   "hs": 3,
   "as": 0
  },
  {
   "home": "tuerkiyemspor-berlin",
   "away": "bsc-kickers-1900",
   "hs": 1,
   "as": 2
  },
  {
   "home": "sv-rot-weiss-viktoria-mitte-08",
   "away": "sc-siemensstadt",
   "hs": 3,
   "as": 5
  },
  {
   "home": "bsc-kickers-1900",
   "away": "sv-bw-hohen-neuendorf",
   "hs": 1,
   "as": 2
  },
  {
   "home": "sc-staaken",
   "away": "sv-rot-weiss-viktoria-mitte-08",
   "hs": 1,
   "as": 2
  },
  {
   "home": "fsv-hansa-07",
   "away": "vfb-einheit-zu-pankow-1893",
   "hs": 3,
   "as": 5
  },
  {
   "home": "sc-siemensstadt",
   "away": "tuerkiyemspor-berlin",
   "hs": 2,
   "as": 0
  }
 ],
 "fixtures": [
  {
   "home": "borussia-pankow-1960",
   "away": "bsc-kickers-1900",
   "date": "2026-09-19"
  },
  {
   "home": "bsc-rehberge-1945",
   "away": "fsv-hansa-07",
   "date": "2026-09-19"
  },
  {
   "home": "sv-bw-hohen-neuendorf",
   "away": "sc-siemensstadt",
   "date": "2026-09-19"
  },
  {
   "home": "sv-rot-weiss-viktoria-mitte-08",
   "away": "tuerkiyemspor-berlin",
   "date": "2026-09-20"
  },
  {
   "home": "bsc-kickers-1900",
   "away": "vfb-einheit-zu-pankow-1893",
   "date": "2026-09-26"
  },
  {
   "home": "sc-siemensstadt",
   "away": "borussia-pankow-1960",
   "date": "2026-09-26"
  },
  {
   "home": "tuerkiyemspor-berlin",
   "away": "sv-bw-hohen-neuendorf",
   "date": "2026-09-26"
  },
  {
   "home": "fsv-hansa-07",
   "away": "sc-staaken",
   "date": "2026-09-27"
  },
  {
   "home": "bsc-rehberge-1945",
   "away": "sc-staaken",
   "date": "2026-10-04"
  },
  {
   "home": "bsc-kickers-1900",
   "away": "sc-staaken",
   "date": "2026-10-10"
  },
  {
   "home": "sc-siemensstadt",
   "away": "bsc-rehberge-1945",
   "date": "2026-10-10"
  },
  {
   "home": "sv-bw-hohen-neuendorf",
   "away": "borussia-pankow-1960",
   "date": "2026-10-10"
  },
  {
   "home": "tuerkiyemspor-berlin",
   "away": "vfb-einheit-zu-pankow-1893",
   "date": "2026-10-10"
  },
  {
   "home": "fsv-hansa-07",
   "away": "sv-rot-weiss-viktoria-mitte-08",
   "date": "2026-10-11"
  }
 ],
 "logos": {
  "borussia-pankow-1960": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAAHqsLF6AAABP2lDQ1BpY2MAAHicfZC/SwJxGMY/11WWWA05NBQcJU0FUUtTgYZOEfgj1Kbz/FGgdt33QprLoaloiEZrCaLZxhz6A4KgIQqirdWghpKLrw5aUM/yfnh4Xt6XB5TnvFEQ3RoUirYVDvm1eCKpuV5Q8dLPIGO6IczlSDAKIPSSMGwrzw+936PIeTe9rhfTO6/Xq8kFpbo7UY4FP1Yu+F/udEYYwBfgM0zLBkUDxku2KXkJ8BrrehqUODBlxRNJUPakn2vxieRUiy8lW9FwAJQaoOU6ONXBhfy2vCslv/dkirEI0AeMIggTwv9HpreZCRBgBmRfv3sQ2bnZ1pZnEXqeHOdtElyH0DhynM9Tx2mcgfoIta32/mYF5uugHrS91DFc7cPIQ9vzVWCoDNUbU7f0pqUCXdkNqJ/DQAKGb8G99g3j4l+xfPB+eQAAASxQTFRFTGlxT05O/Pz8////lJSU////LS0t////BgYGDg4O9/f35ubmU1NT9fX1T09P/Pz8qKioJycm/v7+/////Pz8d3d3Pz8/dnZ2AQMBzc3N////y8vLj4+PZmZmoaGhlZaVs7OziYmJNDQ0ra2t////////AAAAo6Oj4eHg+/z88fDw9vb1AE4+CwwLw8LCtra2ycnJIyMilZWV6+zr5eTkpqen2NnYmZqa1NTUV1dX6OjoGxsbvLu73dzcsLCwz8/OAFREADorqqqqPj4+CFhIoKCgSEhINTU1dnV1np6ekI+Pfn5+bm5tAEY2hYWErq2tXV1dZmZmG2FTMGpeExMTi4uLFlZJAC4feqedACISUn91w93YaZmP6vj0rM3GlruzVoZ9ZI+GZKCTQnVqgMCIbAAAACR0Uk5TAP4JF2D8/v4DAS2B0T/sU7z9ZTZJ3uap/nIkm7Tin8eJ1fJt0AarewAAAAlwSFlzAAALEwAACxMBAJqcGAAAALRlWElmSUkqAAgAAAAGABIBAwABAAAAAQAAABoBBQABAAAAVgAAABsBBQABAAAAXgAAACgBAwABAAAAAgAAABMCAwABAAAAAQAAAGmHBAABAAAAZgAAAAAAAABJGQEA6AMAAEkZAQDoAwAABgAAkAcABAAAADAyMTABkQcABAAAAAECAwAAoAcABAAAADAxMDABoAMAAQAAAP//AAACoAQAAQAAAEAAAAADoAQAAQAAAEAAAAAAAAAAH3hqGQAABzJJREFUeJyVV4dy47gSHMlLgXS2d5023IbrgkSKClTO2crJct589/8f8WpASqbT7XOXSgIJzLDRE0ARvXJB6+iBQTr26ukqQJQHxnUexIBzYIPIiIuGKBERbeMMQR7QMT7wj+vGIIwtdiNI65slADH6hFy3wm6ohPMJ4kRUxnUDH9kMoxTPEOkR9Wvs9sPZbNgDeAVMKa1QINNlgnUiB0BecQWQOiEioYY36ntuENEaj+xj+wrQ+Fq5wRXbD3T3mnRZZbtd79K9hXfL8Ss/1okoUgu3lsTG0qDkEMDpksf0kFViQomxCTOB1Bs6CsM5Yy0EEFUC8IJ2GUm1UtNJ19i0d1k8DQtkYqxM3PXH1NJrHnHA7jQFkGbuRigD3H47bwDx94qq2m2nk7vbrAwLZiM4Zi5Epljt9yrSW0D0lo0GYd/u92Gmcr5rojXtYjU21tqWeBrRI4Noa+8MBROZeSgEYd4DppAfKdgtAJCQpQR8SKvvrHZEtCcKJiDyCLSBKWoxOBiXnRovyAWI9NeJmd9UsEpCqE9FHDLLPVFXUxkZrxbn3fG8Vcym1J1cMWgQGcGuSs/HSGnvVWboJ9aK3+9mpylMd1zBSosPIutxP2/+27yy1RbqkHfCbQvXh9mwO1d2jl1UcKc9ER0Il8eP/PXiKzsY+O2JSN8YQe0cCKejgCVC9+YZEhbaKJqnfZyivb/M7DvoOxIFVimF3MGj2dUSs4XhZ3oWOn2Q64+cb716Dn+7Cw615/KFE50MQ+IyHA5nW+EHSIQvN3SDDiTmMJHqleu4n1DmAKEv6+QIrq4B9iAfhfMMoyBtijjMs6g5bvmD7qlqlok+aVzEGGWi3URoWBliGhKXaKW400RFjOhtXgUyBswjwyLa8Qqi/ahVcwBRE5uccSYEnFAvDjc3rQIi0KJuSp3oRGUReUiOU5YLvD4OGqQfaW43y2KsBhVl7IKVMtZdEpiZo0ihGk6PzW5FtQmPgmrQgj8hFGqilAu0zTlLA8wKOypwmyLse7zbL12U3RBvZZO+Bb/gZT1abl2pZMst2V9P7Og3b0Fh9sZNDf291louaN7Y542Jukiu8toIOl6142tn0mw0Fmoc1/5a5da2UCKakcbNzfGi0bSE3wE3oZDHwrY7PztflbIF4bbBpYu6+4hFZ9Fpurr6K8sISrhaXN80/+FCNlF6589uY7fEPK9u46oLA4kHpUmuFhzDXMDiDAx5GqwqZl09JDV0hkUkkiips+7eineXGCRGZniEqeXG+SEOSsgio3IKkpvXI7QFP0WYaTxRnwohgTxKUcitp+eJtgvIQzxnz9jtwowFn58n/Y38SE/wCx7IY/lCHF/8Re6jDJ22yn2gGnkBMhDO9prrIfh6VwZQGuNFmAOx2Lu3OtGOLEaB/qW6PQoMyjIZd2TES4oH8N2c14CME1qntS8jUeGSFohzR5FnQL+d44xT9S+4ypaGo7TPR7+ktbmyj/Y0i5PVxKhbRVKetWWRp7vIJ+PjwRT1BOrzCKZTdDOwKgF+42LkoV1wG34Tq8I9/xiOLAEjOSxgVB90gdoMTh29PpJlIJQeF9DzGmVkJoahtyziZlEk3UKYBsqBSqY+HJqBcjaNQBYodjPObDyunwbCuWovXQzk2kofgaylOUekk04nMROqy74I1kBULrZIJ4OCh2dLCnx6cE+ptdujEDcsJVllasFU0z4HLUsLHams1OkkZmHAfdpDKImLGU4v3TdVXFaATJQ7nu+YqNbErPxaOTCINtua5R36nvtyFSKFudlvDatOKzrgU6NfVOW6CkF5mcs6bZVrqPALkPtIq1/kTpdKJjKZaDJnJpPxBL8k+gjUqmJ8uLasK50+xTSErdUm+M1RZdLyjqfPyj6XQCG24xEg9vOhJzB4pLT4YX6/vf3+OAJhaLHlBhgGrYf6QuXjHUz8uJ00bLvRiHy/bS4PBYUBRGgz6G8MOu3EWsh4x8Sdj0Xz35+Tid3o2Oc+AQYQ8y9vfQSIPezLut+DgNm8nkw6V8fy+7efi07zfJUGA2BU5hS6B502ZBXp1S4E8HvSWHSa9rlt2/bk6nSZKAPg8uLNQ3tSHgowV0pq+HFtNzqdya9z216sAsBCTX0BeOBhBo6mx0GI0u/Fwm7Yk+ZkeQ4XEhBz54nnM3TauTgD4t6/hZ83/1yfR8Svr967DaMVgXAO15+2J9JpfftCIOpuQ9ycZ90jf8nfGvAfr8/34ncfBum7MgJUkjAR7Q6RaudQzCExdkygVgBScuO5x7vQaf+izVJHgeKs1kv1AtNS10nkRSYLCBl4/d/2xO1hV8YBXp/pTuNLSQcm0Jfv/mTO0GlrW0aBwjInBMxUGqjLz95J8kfotB86FkDOVdPKW0BVfvgje7rnoi0tIJ2KVvnMiMuDl5i7Ll4fyLwKoCjK3f+X/H0X+oYjS0kZ2Cf95eYMQ6e1Tyfc+f8D/wMFBMH/t/EG4QAAAABJRU5ErkJggg==",
  "bsc-kickers-1900": "data:image/png;base64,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",
  "bsc-rehberge-1945": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAAHqsLF6AAABP2lDQ1BpY2MAAHicfZC/SwJxGMY/11WWWA05NBQcJU0FUUtTgYZOEfgj1Kbz/FGgdt33QprLoaloiEZrCaLZxhz6A4KgIQqirdWghpKLrw5aUM/yfnh4Xt6XB5TnvFEQ3RoUirYVDvm1eCKpuV5Q8dLPIGO6IczlSDAKIPSSMGwrzw+936PIeTe9rhfTO6/Xq8kFpbo7UY4FP1Yu+F/udEYYwBfgM0zLBkUDxku2KXkJ8BrrehqUODBlxRNJUPakn2vxieRUiy8lW9FwAJQaoOU6ONXBhfy2vCslv/dkirEI0AeMIggTwv9HpreZCRBgBmRfv3sQ2bnZ1pZnEXqeHOdtElyH0DhynM9Tx2mcgfoIta32/mYF5uugHrS91DFc7cPIQ9vzVWCoDNUbU7f0pqUCXdkNqJ/DQAKGb8G99g3j4l+xfPB+eQAAAlhQTFRFTGlxgemhAIwfAIM1CIk7AJEmAG4SJg8WI5BJAJUtAIAX////jAhYDgYHFItAAIYbr2eZGZNF+vv6BJwu0v/i////AI8t////XZ9zG4REZ9yKnu+3yf/cb96Q7O7xiuinpfC9zPXa7P/3fOCavcXBq927cOCS1//pnLmnt8u9t/fMlOuwq/LC6f/1uv3QLJFOmuqzYseCas+KZMuEbc+NkMykjNSj1tbW0dHR2NjYAo4x1NTUA5o0AJAx09TT//7/0tLSzc7Nz9DPA4sxAIcr3dvcAIEoAJIx6uXoAZcz//v/29na5OPkAHwyAJUyWaNy9/L1graTKoxNU55s4t7httXAeLCKaq2Azt7TfLOO7ujsRJRfnMWpjLmb39/flbyi8u/xfa2N1NXUjMGdAHsmYaF3Z6Z8Yad4H4pH8unvhr6YcbGFb6eCJYRJNZFVK5RPAn449u70+vb5p8axGoZD1uDZxd7N0uXY5e/oXteBOJZYUaZtX6t4sdO8+f776/Ht2+beYa97AHQZvdvGTpVmSptlPJtcpMyxV6pytcy9oMCqfLyRc6qFxNbKTdBvy8zLAHYo5unmPMJXwdzJndCtL5BRr8+5q8q1n8isAG4igrGSQ51hAGgRvdPEFqY8/vP7Jq9JModQAHcu2uvfGn9B//f9irOXTKFpXJ9ylMOjPJBZDH47E4VAz+3YLZpT3PLjc7eJueTHKbRLIaw/qdC14vrqNLpTd+eY7/70yOjTkMahhMeZltGp8ffzPaNfQstiQcJkku6vU9R2otaziK+UabqDruC+AFEAvX8r7wAAAI90Uk5TAP77/v79WgT+/P1aFBz9+x3+UP2/mvp/Wlr+wdneO+DjarLaNW36pVha0ejFz7f7uL29vLz64v////////////////////7///////////////////////////////////////////////////////////////////////////////////////////////7aTpHwAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAtGVYSWZJSSoACAAAAAYAEgEDAAEAAAABAAAAGgEFAAEAAABWAAAAGwEFAAEAAABeAAAAKAEDAAEAAAACAAAAEwIDAAEAAAABAAAAaYcEAAEAAABmAAAAAAAAADhjAADoAwAAOGMAAOgDAAAGAACQBwAEAAAAMDIxMAGRBwAEAAAAAQIDAACgBwAEAAAAMDEwMAGgAwABAAAA//8AAAKgBAABAAAAQAAAAAOgBAABAAAAQAAAAAAAAACc6RMPAAAM7ElEQVR4nI1X9XcbSRJu27IlQ+w4sGHe3Szd7eHrmRHMjNhiZpYFlmRZlmRmZsvMbMeYxEGHGe7fujdy9i7Zzbt39YOeWl3f111dXV+1AAAA5NCpT/pqY7lyAADQIiH7Uj1CAO6QkrZe7hTIiU5X3hHYKwDAiB40SvAAYD0kpMg8CwCg1I9Mzafxp39I89yPB4NVFwC4roWjKtgEQA1UDqzZy5KA3TcU6h3SY4AF/X02tyoX5GOoFPFgAIBLZnnvxkkKD8D1LG/edou3+Njh8H67ZkIKCSil3e64BgA9z/0RrfRbVw12DhRqV8BpRQxWlVsGZTe5boGYIQI/KEbQUbUlorKiZg9BEwF6tsKIkhH9xM4gl1nPrgMAXBCVasoQLhKX80SflqXfK9xRbhdSs79Zfs6Zo58Nl4xb+GiD5vt0nAAc2bLro2uxxnX5r+nxUYN1sgz1MNF4160g9YNQr0Fh5eKQmMnR3F4B4MqLLQ4xZ9PEdhaRslojHdx3TqBTnSO9RnxRAktr/way2SrB7g25bDk65RR4sVcglyfprBLEGu9CSyLaxxsDmZiE6MTlo+2Wtk3kDjYMDkRhdHS8DwqqjQI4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",
  "empor": "data:image/png;base64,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",
  "fsv-hansa-07": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAAHqsLF6AAABP2lDQ1BpY2MAAHicfZC/SwJxGMY/11WWWA05NBQcJU0FUUtTgYZOEfgj1Kbz/FGgdt33QprLoaloiEZrCaLZxhz6A4KgIQqirdWghpKLrw5aUM/yfnh4Xt6XB5TnvFEQ3RoUirYVDvm1eCKpuV5Q8dLPIGO6IczlSDAKIPSSMGwrzw+936PIeTe9rhfTO6/Xq8kFpbo7UY4FP1Yu+F/udEYYwBfgM0zLBkUDxku2KXkJ8BrrehqUODBlxRNJUPakn2vxieRUiy8lW9FwAJQaoOU6ONXBhfy2vCslv/dkirEI0AeMIggTwv9HpreZCRBgBmRfv3sQ2bnZ1pZnEXqeHOdtElyH0DhynM9Tx2mcgfoIta32/mYF5uugHrS91DFc7cPIQ9vzVWCoDNUbU7f0pqUCXdkNqJ/DQAKGb8G99g3j4l+xfPB+eQAAAQ5QTFRFTGlxAgIETUkEBgYI////AAACAgICAQEBAAAAAgICAAAAAgICAgIEBAQFdXV2AwMEAAACAAAABwYDXFxcPT1ABQMDBgMDBAMBAAAAgYGBAgIEAwMDXVgKSkpLLy8vOzIA/uMAAAAA////AQEC//////8u//80++EJ/uEF///8/eUECAUEAAAK//88/+4hNTEEMjEy/+cVKiQB//Yo/+MMwcHGISAf/Pz4aWlsFRUUysvNHxgEn5+ni4yM7O3ubWYGqZ4urKyw4cwauLi76tw5fHUQ/ek24ePuMzEh//U9UFBSlJWaopgE4OHi9PX3lIoR1dXV7NwntKcHzbwPz9Dc18c5xbU2//g4vrQ+Y2BFpkAelQAAACB0Uk5TAJv+dv0+XgL8BQ2HTPb+F2kh1v36xq67LPvq3v7l6d/Bml2AAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAtGVYSWZJSSoACAAAAAYAEgEDAAEAAAABAAAAGgEFAAEAAABWAAAAGwEFAAEAAABeAAAAKAEDAAEAAAACAAAAEwIDAAEAAAABAAAAaYcEAAEAAABmAAAAAAAAAEkZAQDoAwAASRkBAOgDAAAGAACQBwAEAAAAMDIxMAGRBwAEAAAAAQIDAACgBwAEAAAAMDEwMAGgAwABAAAA//8AAAKgBAABAAAAQAAAAAOgBAABAAAAQAAAAAAAAAAfeGoZAAAGQUlEQVR4nOVXZ5MiORIVUCDhoaGbdjOnTIVUjjJ4GtfeezOz9/9/yYYKz/TG7Nztl919EUCVKutlKpX5JAhZgM4vKicCQBBCgPN7yWOEkBsVdi1JCEE0Qm4RQvKEVjtfyI84mBNlm0IAFAkhA95GzgkhXY6PyCkhGUTk5vep104BV91vIO0yIdjO6vM9xXn7QtRB1OvRQBIVtwLAyQPnz9EIPEop7Wxdce5Eb1KWKmYRsXON2JzSGAtKSv4H1NIbr+1kGTCRSS8GKKufxIVgAAD7kXF+5HAu43Wowyx09DjnEvMm50q/SaHj8Dbi3qkf5ZmQbfT5CPERjzlPRiMvnlLuXfjR5vxW01JARASdBNOJLBJfysmK0cER4umOHtjSq0hT54P+3qnONiGwS/5a0J+kMZtnqeI2gHuQI/QzU0qgCzMwyGeLK08WFvahb5ptdRuvz00j6+TMhKYYBg0ewWxcYKBur249qdRleU5ycGc3pxayC4junWfpm8Z/Fu7gCS9Nzs0zRChU+vc9bPqcW1eLcMqA98rh/vE9jiq1CmC3tU5BYwzj/WujUz0ejo8q42czcuio2GLisGcYiPqDXTz8TUr1enZ2JdV8WWgJSJpSmiaZ2sQwjF6vZ6Nh9Oy7hZMS25tfrxRd+esypVvR4v9NQX/Wl8n97NTk03IihLjMJYm8gHws8zlXYj+m5UX3qKur8gejdFKLWATBxHZukeelJTyBuDw5cetQF2xuDCK7MNgOO7Jtmr78JlaKVrD8nKoMGLR1fVjSOxkKIWCqbSw19wIvHTUtIctUw6cL7+rK86Ty9ucUMYazonbax2hPHhqRuXUxNygCDrTUcG693qFtH8VldKcyCx8jO9Cd4Mj+y4uWk6HUt3LRWllmF6TFHXVk2927PiAW3jnnrZ1lTSO+WrwdoI0weAS0q9qJeblIRb6gO8vyhogs8VidGFdRmF5xtX1bnlTyecJi48l50HB0yK3tZbrtm7BjfIybz/VKAetSP+eWOZ8oIVt3oZZDA3FvhPhg6qemaanS3EcSKtPWMxDvxbuSSp6dnUl1uKAQ3ViyWE7VBoamuR4NrhHt6+p/l0Fs0wgkV9E92ev1EI2ebeRmLtKnMKsQSoo7hUFnUCgUvhR6xrIqxP08b6tVV1oY0BgLN6txvdHTR/O0/SEo+VeD/l/zp4QWZ7oxXe1fpUvqk4ubImlCd3O5RClXzvxaUCXBmNgu5g6E6zINLVVbWb1F/LlgKCUxwYBFR5CF8DDhapaIQG8xM6TT+uaHJGS2oL8HdQB9KpxzaBbmCje/HSulZkjEYrFSMrM5QUqSDE5RNC88KZWUyvt26danfFE06xCu2M+tFy4lCWCP2H1X1lQEudmS6uq5CTofkV5Ov+bxMbeWXqOgZAe6PQzflTlj4NxyzEZLqlsvXukGh8OmKwDc5jA4Pvn+/WQoamvzoKS8D320wwe5IODc4o7p3w47aF+7D7IlZavlNxqmRsuLr8+Ckhywc8TwIZLVGRxTvdXPEW3bfhEPyo/UbArfq603MCVZYGhj+CZNJ+KwHMdXzesOPKFtYxWM/vBCmuaMxJLHuxsE6S0IsWd0z1qzA4kpL0PEHoy1ZL7AAPGpG/ei0wznlvpW2lyJ3TzsIX4EqhFF0Ppt+IE2YheACXChgrZh49HbbI4NbyvzyVpOEKtvUSLbfnNsa98FcXqQ73dBH2VHgZwd4bilLmIbKkbJDjDE87gyzXa73fDVazM0cMD62dp5eA4DrD7LeQ44N9VJYjOEjF7L60CeXQbxw3gQP35XV8FHPazFwjuEavjasqYJnuXoOLnJkAPWwe4pLnFeGUInunpqer7jcMtypkE4vKHi5U2GLLBJAXXuNGzD6Onf7hhxFJd+w7Isq932W77vt3zTbN0ud8DlWh71cXI+rnz9WhifPuodTXOER/ejMGjG4/HjoHlzE97c3ATB4Zv6liDkh7WMrfyJoeXE1nh2JF3A1gHa+nsS7hc3laHAIEmWFFo+0snYV50XI8KSyDBs42U9BEpyB3nY386u10jUd5lkKpFIJEpJjd10upgs7VQ7uDEHvb0ewB7mN9IbsaQjrOib/uNZ3DCL1vKov6EXf4xPZJeSVOqnZ9VfZiX/aPwOSGkGtE9+N0gAAAAASUVORK5CYII=",
  "sc-siemensstadt": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAAHqsLF6AAABP2lDQ1BpY2MAAHicfZC/SwJxGMY/11WWWA05NBQcJU0FUUtTgYZOEfgj1Kbz/FGgdt33QprLoaloiEZrCaLZxhz6A4KgIQqirdWghpKLrw5aUM/yfnh4Xt6XB5TnvFEQ3RoUirYVDvm1eCKpuV5Q8dLPIGO6IczlSDAKIPSSMGwrzw+936PIeTe9rhfTO6/Xq8kFpbo7UY4FP1Yu+F/udEYYwBfgM0zLBkUDxku2KXkJ8BrrehqUODBlxRNJUPakn2vxieRUiy8lW9FwAJQaoOU6ONXBhfy2vCslv/dkirEI0AeMIggTwv9HpreZCRBgBmRfv3sQ2bnZ1pZnEXqeHOdtElyH0DhynM9Tx2mcgfoIta32/mYF5uugHrS91DFc7cPIQ9vzVWCoDNUbU7f0pqUCXdkNqJ/DQAKGb8G99g3j4l+xfPB+eQAAAwBQTFRFTGlxCgcN//8gAADv//86HhsI//9OGRlFHB0X//8c7vtT//9z//8oHBtAAQB0//9l2u9c/v+c//9P//+L//9tRXqu//9enZ9myt9fR0VB0ONS1dief4Fh//99//+f/v6U7/Cj9vbe///z//+VvsGc4+Vxsctj39+jBFnDvNZm//+LxMZu7e3G//+R7vCB//+O//97/Px4+vp0//+M//+29vqtxclk5/NX///Y//92//9b//9Q//+V//+g//+7wcC27fVgAE/+8/8Z//8m//8b//8jAVD8AU/98/8aAU/6//8o//8f9f8a//8qAU//9P8X//9HAE388P0bAFD2AE33//8y//8u//8d+f8mADrx//82//9B9v8eABbRjbF/BVH7AEH39f8jAEK2AB7UAEXtAE3zADXsACbP+v8hBlL+NW2dAEn2AFDyADHoAEj6AC3RkLR4AACNAFCtAkDuHlf+AEr9BlL28/8eAEfyAEDVwOF+RHeUADfPKmzHADPZNnO+ACzLADLhhayBAlmpcpuGAEvfVIWQAC3bAEDiACTI8/wfACPeAz/yADS8AU7sAE/MADrrmbRqh7F6qslrEFyjirijAE11Yo+OACy4A1jTAACgAFC3TYK3Xo+qbJyWlLeEAC/FV4m2zuZ2ABLNuteH0eVgAAdURH69gqiM+vxIp8mJvtNPkrqT3e9Li7KWABzMQ3mbTIOl/f9aAD7BAEmqD1H/eqV/7fUk/fwS2tom6elMa2lIIidQnp1KABq5gZVeIWLKoMGNd6Sess5zFGG6i7CJZ5OGfKWMuNJf9f9VAAN3AABpKWmk4O9wmrVNbZRhVIBrXIWWcZB0nb92JWi7IWXZnsKfg6V4o8Z/rdKRHGWdh6tdQ3ZuqcdaOWqS8e1RLk1xwMk52ddIzOI9wdhkmsCBNGa+osNlOHJ+NXKqAC2vJleK3fBpKGR57vdGrcx7UICFtLQ09P49AUeZ5/U9SUxQi4Q8ABuB6Ok9Q3NaSVtvfKy++P8tSHd9GVhtLmeURNVw+gAAAKt0Uk5TACH9Cv4J/gIF/f3X/Q8Z5P58+aft/fJA/iz+UzXEs5djFRyIRmD+Xvv+zU8Ov3G0pY592p5xYPyUtcuv8sijJ+7//////////////////////////////////v////////////////////////////////////////////////////////////////////////////////////////////////////////7+69YSQAAAAAlwSFlzAAAPYQAAD2EBqD+naQAAALRlWElmSUkqAAgAAAAGABIBAwABAAAAAQAAABoBBQABAAAAVgAAABsBBQABAAAAXgAAACgBAwABAAAAAgAAABMCAwABAAAAAQAAAGmHBAABAAAAZgAAAAAAAACfhgEA6AMAAJ+GAQDoAwAABgAAkAcABAAAADAyMTABkQcABAAAAAECAwAAoAcABAAAADAxMDABoAMAAQAAAP//AAACoAQAAQAAAEAAAAADoAQAAQAAAEAAAAAAAAAAxLIk6wAAC3BJREFUeJyVVwVwG8kSHcuSVpLt2AE7zMzJMfz/q2Znd7W7smQxWrJlyczMzJQ4scPMzMzMzJwc5Bhy+JlqV5ZjO7lf97tUpd2e7tc9TTMLACYBAPgAAJ6y9tTKCiMA02Yt0zooCQAs7XToIAAgAU/TH9D1AqDKoYPp2/wAGJRzpSCSmQQAwKR6PwAAEAMAOCjg3OuyK/Wc1pYn9AMbAEB2lV4N5wEAtPTGpnSKe6iA1rVyAECG6vRljYJT65t5ivsDQN0oFk70BT6DTc1GnkHKcPK7BhqnHe5CnvH+dlLo/u7q3m8pqOZNChCO02n3oykIkwdyjCgan11AUWqF/0cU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",
  "sc-staaken": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAAHqsLF6AAABP2lDQ1BpY2MAAHicfZC/SwJxGMY/11WWWA05NBQcJU0FUUtTgYZOEfgj1Kbz/FGgdt33QprLoaloiEZrCaLZxhz6A4KgIQqirdWghpKLrw5aUM/yfnh4Xt6XB5TnvFEQ3RoUirYVDvm1eCKpuV5Q8dLPIGO6IczlSDAKIPSSMGwrzw+936PIeTe9rhfTO6/Xq8kFpbo7UY4FP1Yu+F/udEYYwBfgM0zLBkUDxku2KXkJ8BrrehqUODBlxRNJUPakn2vxieRUiy8lW9FwAJQaoOU6ONXBhfy2vCslv/dkirEI0AeMIggTwv9HpreZCRBgBmRfv3sQ2bnZ1pZnEXqeHOdtElyH0DhynM9Tx2mcgfoIta32/mYF5uugHrS91DFc7cPIQ9vzVWCoDNUbU7f0pqUCXdkNqJ/DQAKGb8G99g3j4l+xfPB+eQAAAYBQTFRFTGlxAABzAABvHieVJSqZCQ5/AABZCxmHAABsAAB2AAB2BgZ7Dx+LFyORJiqaDh+MISmXESKOBx6JEyKP////FiSR/v//GCSSEyOQESKPAByHABmDAAxxJi6aDCGMABN6AAltAANkABV+ABJoAABd/P7/BB6KAABgAAdpAAE/AAAsAA93+Pr/AAA1HCiTAAFLARlxeoK/ABiADSiIAR54YGiuOj5e0dX36+3+8vX/IDOIR1KgKDmSIiyVEyB7UlyomZ/YOUWGkJfKm6HN4OP/hYzDPEqXBhlrpKnXx8vxAyF/u8HrARNMM0KUFiKEMjyf09bta3O2cXm8IjJ3KzJasLXiABJak5i7PEWlIChVWGGZTliTpavfAARVBid1SExy5ej/OkF3gorNFjB/TleycninjJPRAyeDur/gMDlpbHTHDBY/b3OSKzyDXGWleX+yRE+MfYCdeYDMW2O63+HyBg83yMvjqavAFR5IQ0urGidkCx1dX2OIVVl0hYmqvb/LPliiJgAAABR0Uk5TACQMxeprA4EaNENanLL43tXqxfTYSKcmAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAtGVYSWZJSSoACAAAAAYAEgEDAAEAAAABAAAAGgEFAAEAAABWAAAAGwEFAAEAAABeAAAAKAEDAAEAAAACAAAAEwIDAAEAAAABAAAAaYcEAAEAAABmAAAAAAAAAEgAAAABAAAASAAAAAEAAAAGAACQBwAEAAAAMDIxMAGRBwAEAAAAAQIDAACgBwAEAAAAMDEwMAGgAwABAAAA//8AAAKgBAABAAAAQAAAAAOgBAABAAAAQAAAAAAAAABuEYT5AAAKK0lEQVR4nKVXZ1vbSBcdEmoIqWdGXZYsWe7dxhVcsU3vvfcWSkjZtN396+8jYQjsJvvlPR94NMOUW849d0wIIaTP/kOIKztWpYSQ6FYGrY8rhOByDv7UJCEM4AA3IfCJf4STFiGT/BDS6idCCIV35pw8wMuQzNgAIeTiCoiBkNU6OBVsl0gjGBTgFsjsBQQe+hdCVKs8IvL2NjqjW+0Tuo82qewxptvDN1q8wgrFsTo8Vg8hZJrfv8Igz1EgahYVQhLYAwKcDwCq19OExLYYoCUg+MFweEPIAGZcDYSbYaQYcl32qVNDuSy2PEgd/HVnecfw99JCrPehMx2PRi9PLQp3/undeFHeB9+qjrrssBFClhnDbCE2WmmONu3xNPah21bJqBmKHWLZo8PF0QR8aK0Q8jyDQ0BYPheBiZbUT1YY0wFesDcdVzIK+cBmTABL1A9osjBEuGBuE3CFFjhgfa38ivTJzADoxCQHlF1WNyHfrqFi0Ij+je2t9W1CSI+LikndEzKX3NTlZFuhnuAMsOUOWZ23tj+NyCZwWTp7fu9u5/eLypd7Z+/xnJ7dzKVLB18VOxv/QM/NuRSq5kR6zEbScFtTyrOH/379fiMJFkMor+7VAG+VpWRx6v6OZ+N1eDGPQkU/ri6OxDQtvgZUY3vN2zz0/CUWcIErA3jXGBtLRgHoURbChvjNvqe3VSxs+Nx2zOMCF3gfo0IAYGMNZJGYIIQI5l7eO2tvsxf4MRgIBAB4vsVnED97SsgHUde3ju2QA2HKUWnX+YRv1LN4LCiEfJU8QMPJqrNGpcKC/TFWB44VhZCBiXSo4hmvApCoEMKgyvkBNCYyqXjw0ObeV1Ez4RnbBwKU4wXKxT4DehgMI8mI4+dKHAWJpxGH0jaY95QXLR8mp9qR6hymVEJI8l0ufa98+zKSUmOQqfXuQbpeUF4QJWwBJtZm4FMlabud7Dt0KMPFeimLIMvnPHPnL578O6E2nnX1dLVF4td40tHxm62EkL7XK3tzs5elD8qrR9XURpdSDSd4au0g6TKmH9OFENIt1AwNkKmISp41REl57EPHh7C7rONyQxWb8MLErMopD4zp2PP7cMFqa5DcQIzFl5kWjETuV3SfRQvQEVpnc4XGfirFgCZjQWXoboEaRjnORnOXpjfdapV0n87wGWam2LajZ3n0at9zEl86vktWTG7BwIn8/daXg0SQsZPUZh04zY8lUwtAOVgAcsfTtiaQrmVBHJ/LRLPAiEU5jgphoNWsj1xkXN87bAuiJe+Oe6QBLLtoauETT1fsW/xg642zV4SQPRnIjXsBDEpcAIhYQzZnkmA52Zoi5EnNVTMn0ylnARVzuGU9dKPmQXCCkP5DDciuLdqTFxyVvrU9SfvXKzPywhPSte02ja11jz350c9RoV0Ai6uox6XBPtKzm0KWVVi7KjiOJkL21/ipHBT5wT7SvyYDrDLaPnm1yVOH3XMTQF0a7CW9cdEcQWMSwKnLHQB4yv8BwLvJWE62W8yNhMM12LX5jdpurlDuTwCTITNdlGKEkIhrFK3KVtUuXTr016lF+Sww+eXSJ6k3drp6dt06+5yRGRDlqMBzXBjIlbJAaGzQydaBDFT3IvaKQNRYCgcATzI/HsJ1Y9jJ5kATCKqUumt36U6XUqqViGPQ6SuEKJrEU1VU81qhzlgmH9xV3RJPxb07SvWu8JTXcrKrOLE0v7t6WpbcqKv89FL3Hef6p6lwxOby+HziyXwGjt3ZcVGZeFCD/QoVJdVnM3o/hOWsKElnS49qtFeJUHW0mv6c0ZFqwm39+En6Ngam8hs6ciUdGuZ+NH8h56RnqPl9vrC+uxAdarv3b/T29/T0/77+H6Gj6/mbt5yNSOT10+f9v1KE36C7/yX/4WhkbdW/acRcsjk/H40OT658VZSBf4rGL9D3Zqi8fB4t171aUOIpFY+Rq2FWPzpKiokpRVGe/5cpvW+Uxe1owuXy1TATQsPNU8s3CrZvNsDm9KTsslQuovR0/+by1zfLfnewFN9BzWSowOOzBHcZ6wxGCPsG+3iCvKQKkamhp78IZO/Lm/fRLDbMFk6uMDOPXBaNhCWlMkD1Eifr9sSiueFZlCVlODLwTyueT7f8jTHzEli/BqthPF+4njc1WdN8ms9IxbS0h6G2NlpbB/O5XEVD6X+4/cnL8nkcNXgMbw24SM9em979VrvUAYTsRq35ylj/iHGzweAZm5/6+YwgvW8Xw64S8NE4AdMvrza9VWfz5x/bgwuD23aRA6zkkzc3PPM5IBTaCVqF5n0re/J2MSzwomZkAWSuNo2coyBxl2QJPC+oluj2zzhi4wtGd2pZrJmm5hZL9ye8KZ8nJMlVQsHnK+56HZnDu6DFc1zK7zd4Sqm6tX1bzHJ0LnNtS5dHlirDtyXRtfJeqyM0Z3h1+cO81xE2/DmbELhI2G7+YcoLghJuS6K2NIuLfQaWlKZXFYdVL1t+ly/dOGHA3LrXdgPAwpwkcFz4PYBPxa8f9s78jrwCVW2iUG8ZpjeflGaX7ED20eWg3ELGME09bc624/7Htk1kXoreRvABxibtJwcY5uSDL7bwdR38kFwb4zsMaN0bAMyENzmOo7zlijoBvEdVnrhV6nowMqh0ENJztisGR+y0eVIV82fuwQLhsdszgv4H06Pa6bGm+2SXKAjbQ322BdeJJA7XDpdZudIO4R3+DvtVSikVEo7ZDlra6djRSCElSyrnWPBs6EpyH8evLitbesVnP68cFrw7/PHu3SeGvwNpi6fUamcBmCxM4PIQDOXgweoLuyRex5fEpH0zYxfz3rax8wlB4PmAPb3wVaUc9ds9xSaTfuqLM1vli8Ejv/2DhvQc7EpavfbRcXAzdrtuQrQtn7dzsKAKlKPhd8581lyLHt3ICbdbEiODdggIIS/PNhOl8UnvFgMrGj4nDO+jAkepoI6lkhZPOW7J6c1Y9K7PA2yxqAcT0ohDA0JIR2TWcDXGDYQqzCMn5YLjRiCsOprKcdyU32EUPLHianoW+LjMgJ2jT6/utSiS3mSfRzCql4IiH+GDeceK0LtPgUAgcP6n4x0yRnHbcH9IytqoPTj61PlTl3rfHkT3xvNBO96U5/lIRE49kAPAE9ddh6uiHVhKBVGe3Fv2v3ooSt1Pp/OqvZuqyVm9KKpWbCuf1HSvDV0u7C5ELcFKZFI3okCpYB0MtivxJ569WBl2KLMB1H3BRQZcZLLj+5tmOR4HQ12Tpj3AjmwJVuSvic5fqHuXMj1FeVGOl33uhDeDNYYYMArMnOD6BCNB0XVUlBPiyvuJzt88f591KhzHCwIvuC7hMYBl5MwYYAAfgZgkqFak+mX4lf2M+w26e15EpoaGLJkhn965vkLLZwJGic3MIO8+Ozwf7nykxr9E34Ay1TSGp8fi9Z2y5pYzO5OJydndL/7hF//Z1x5b0tfz9IVCh2PNZjM2HFE6B7r+w+7/C/8D9tIU+zxQlMAAAAAASUVORK5CYII=",
  "sv-bw-hohen-neuendorf": "data:image/png;base64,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",
  "sv-rot-weiss-viktoria-mitte-08": "data:image/png;base64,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",
  "tuerkiyemspor-berlin": "data:image/png;base64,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",
  "vfb-einheit-zu-pankow-1893": "data:image/png;base64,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"
 },
 "links": {
  "borussia-pankow-1960": "https://www.fupa.net/team/borussia-pankow-1960-wu13-1-autumn2026",
  "fsv-hansa-07": "https://www.fupa.net/team/fsv-hansa-07-wu13-1-autumn2026",
  "tuerkiyemspor-berlin": "https://www.fupa.net/team/tuerkiyemspor-berlin-wu13-1-autumn2026",
  "bsc-kickers-1900": "https://www.fupa.net/team/bsc-kickers-1900-wu13-1-autumn2026",
  "sv-rot-weiss-viktoria-mitte-08": "https://www.fupa.net/team/sv-rot-weiss-viktoria-mitte-08-wu13-1-autumn2026",
  "sc-siemensstadt": "https://www.fupa.net/team/sc-siemensstadt-wu13-1-autumn2026",
  "vfb-einheit-zu-pankow-1893": "https://www.fupa.net/team/vfb-einheit-zu-pankow-1893-wu13-1-autumn2026",
  "empor": "https://www.fupa.net/team/sv-empor-berlin-wu13-1-autumn2026",
  "sv-bw-hohen-neuendorf": "https://www.fupa.net/team/sv-bw-hohen-neuendorf-wu13-1-autumn2026",
  "sc-staaken": "https://www.fupa.net/team/sc-staaken-wu13-2-autumn2026",
  "bsc-rehberge-1945": "https://www.fupa.net/team/bsc-rehberge-1945-wu13-1-autumn2026"
 }

    // <<< AUTO:d1
};
const LEAGUES = { d2: LEAGUE_D2, d1: LEAGUE_D1 };

const DISTRICTS = __DISTRICTS__;
</script>

<script>
/* ============================ Engine ============================ */
const $ = (s,r=document)=>r.querySelector(s);
const el=(t,c,h)=>{const e=document.createElement(t); if(c)e.className=c; if(h!=null)e.innerHTML=h; return e;};
/* Aktive Liga (D1/D2) – umschaltbar über den Titel; Zustand in localStorage. */
let DATA, T, V, CFG, MATCHES, RAT=null, activeLeague="d2", selMatch=null, selVenue=null;
function leagueAvailable(k){ const L=LEAGUES[k]; return !!(L && L.teams && Object.keys(L.teams).length); }
function loadLeague(key){
  if(!leagueAvailable(key)) key="d2";
  activeLeague=key; DATA=LEAGUES[key];
  T=DATA.teams; V=DATA.venues; CFG=DATA.config;
  for(const k in (DATA.logos||{})){ if(T[k]) T[k].logo=DATA.logos[k]; }
  for(const k in (DATA.links||{})){ if(T[k]) T[k].fupa=DATA.links[k]; }
  MATCHES=decorateMatches(); RAT=computeRatings(); selMatch=null; selVenue=null;
  loadMapState(); // Karten-Zoom/-Pan je Liga getrennt
}
const MONTH=["Jan","Feb","Mär","Apr","Mai","Jun","Jul","Aug","Sep","Okt","Nov","Dez"];
const DOW=["So","Mo","Di","Mi","Do","Fr","Sa"];
const today = new Date(); today.setHours(0,0,0,0);
const parseDate = s => { const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d); };
const parseDT = m => { const [y,mo,d]=m.date.split("-").map(Number); const [h,mi]=(m.time||"0:0").split(":").map(Number); return new Date(y,mo-1,d,h||0,mi||0,0,0); };
const pad2 = n => String(n).padStart(2,"0");

/* --- Poisson-Prognose mit gegner-adjustierter Stärke --- */
function fact(n){let f=1;for(let i=2;i<=n;i++)f*=i;return f;}
function pois(k,l){return Math.exp(-l)*Math.pow(l,k)/fact(k);}
function tableRow(key){return DATA.table.find(x=>x.team===key)||{sp:0,g:0,u:0,v:0,gf:0,ga:0};}
function leagueAvg(){let g=0,goals=0;DATA.table.forEach(t=>{g+=t.sp;goals+=t.gf;});return g>0?goals/g:3;}

/* Alle bekannten Einzel-Ergebnisse: übrige Liga-Spiele (results[]) + Empors gespielte (matches[]) */
function allGames(){
  const g=[];
  (DATA.results||[]).forEach(r=>{ if(r&&r.hs!=null&&r.as!=null&&T[r.home]&&T[r.away]) g.push({home:r.home,away:r.away,hs:+r.hs,as:+r.as}); });
  DATA.matches.forEach(m=>{ if(m.score) g.push({home:m.home,away:m.away,hs:m.score[0],as:m.score[1]}); });
  return g;
}
/* Iterativ gelöste Angriffs-/Abwehrstärke, die berücksichtigt, GEGEN WEN gepunktet wurde.
   Ergebnis wird mit den reinen Tabellen-Toren gemischt, je nachdem wie viele Einzelspiele bekannt sind. */
function computeRatings(){
  const teams=Object.keys(T);
  const G=allGames();
  const L=leagueAvg();
  const norm=(o)=>{let s=0,n=0;teams.forEach(t=>{s+=o[t];n++;});const mean=n?s/n:1;if(mean>0)teams.forEach(t=>o[t]/=mean);};
  // datengestützter Heimvorteil (gedämpft), sonst Fallback
  let hg=0,ag=0; G.forEach(x=>{hg+=x.hs;ag+=x.as;});
  let H = (G.length>=6 && ag>0) ? Math.sqrt(hg/Math.max(ag,0.1)) : CFG.homeAdvFallback;
  H = Math.min(1.5,Math.max(1.0,H)); if(!isFinite(H)) H=CFG.homeAdvFallback;
  const mu = G.length ? G.reduce((s,x)=>s+x.hs+x.as,0)/(2*G.length) : L;
  const a={},d={},mg={}; teams.forEach(t=>{a[t]=1;d[t]=1;mg[t]=0;});
  G.forEach(x=>{mg[x.home]++;mg[x.away]++;});
  for(let it=0; it<CFG.iters; it++){
    const an={},ad={}; teams.forEach(t=>{an[t]=0;ad[t]=0;});
    G.forEach(x=>{
      an[x.home]+=x.hs; ad[x.home]+= mu*d[x.away]*H;      // Heim greift an (Heimbonus)
      an[x.away]+=x.as; ad[x.away]+= mu*d[x.home]/H;      // Gast greift an (gedämpft)
    });
    teams.forEach(t=>{ if(ad[t]>0) a[t]=an[t]/ad[t]; });
    const cn={},cd={}; teams.forEach(t=>{cn[t]=0;cd[t]=0;});
    G.forEach(x=>{
      cn[x.home]+=x.as; cd[x.home]+= mu*a[x.away]/H;      // Heim kassiert Gast-Angriff
      cn[x.away]+=x.hs; cd[x.away]+= mu*a[x.home]*H;      // Gast kassiert Heim-Angriff
    });
    teams.forEach(t=>{ if(cd[t]>0) d[t]=cn[t]/cd[t]; });
    norm(a); norm(d);
  }
  const k=CFG.pseudoGames, att={},def={},cover={};
  teams.forEach(t=>{
    // gegner-adjustiert, Richtung 1 gezogen nach Anzahl bekannter Einzelspiele
    const w=mg[t]/(mg[t]+k);
    const adjA=w*a[t]+(1-w), adjD=w*d[t]+(1-w);
    // reine Tabellen-Stärke (alle Spiele, aber ohne Gegner-Gewichtung), ebenfalls geshrinkt
    const r=tableRow(t), sp=r.sp;
    const wr=sp/(sp+k);
    const rawA=wr*((sp?r.gf/sp:L)/L)+(1-wr), rawD=wr*((sp?r.ga/sp:L)/L)+(1-wr);
    // Mischung: je vollständiger die Einzelergebnisse, desto stärker die gegner-adjustierte Sicht
    const c = sp>0 ? Math.min(1, mg[t]/sp) : (mg[t]>0?1:0);
    cover[t]=c;
    att[t]=c*adjA+(1-c)*rawA;
    def[t]=c*adjD+(1-c)*rawD;
  });
  return {att,def,H,mu:L,mg,cover,ngames:G.length};
}
function strengthOf(key){ const r=RAT||computeRatings(); return {att:r.att[key]??1, def:r.def[key]??1, games:tableRow(key).sp, mg:r.mg[key]||0, cover:r.cover[key]||0, L:r.mu}; }
function predict(homeKey,awayKey){
  const R=RAT||(RAT=computeRatings()), L=R.mu;
  let lh=L*(R.att[homeKey]??1)*(R.def[awayKey]??1)*R.H;
  let la=L*(R.att[awayKey]??1)*(R.def[homeKey]??1)/R.H;
  lh=Math.max(.12,lh); la=Math.max(.12,la);
  const M=CFG.maxGoals; let pH=0,pD=0,pA=0;
  for(let i=0;i<=M;i++)for(let j=0;j<=M;j++){const p=pois(i,lh)*pois(j,la); if(i>j)pH+=p; else if(i===j)pD+=p; else pA+=p;}
  const s=pH+pD+pA; pH/=s;pD/=s;pA/=s;
  const games=Math.min(tableRow(homeKey).sp,tableRow(awayKey).sp);
  return {lh,la,pH,pD,pA,games,exp:[Math.round(lh),Math.round(la)]};
}
// Empor-Sicht
function emporView(m){
  const p=predict(m.home,m.away);
  const emHome = m.home==="empor";
  const win = emHome?p.pH:p.pA, loss = emHome?p.pA:p.pH, draw=p.pD;
  const opp = emHome?m.away:m.home;
  // exp bleibt in Heim:Auswärts-Reihenfolge – konsistent mit der Kopfzeile "Heim – Auswärts"
  // und mit dem gespielten Ergebnis (m.score = [heim,gast]).
  return {win,draw,loss,opp,exp:p.exp,games:p.games,emHome};
}
function difficulty(win){ // 1 leicht .. 5 sehr schwer
  if(win>=.55)return 1; if(win>=.42)return 2; if(win>=.30)return 3; if(win>=.20)return 4; return 5;}
const DIFF_LABEL=["","Machbar","Ausgeglichen","Fordernd","Schwer","Sehr schwer"];
function confLabel(g){return g<=1?"niedrig":g<=3?"mittel":"hoch";}
const pct=x=>Math.round(x*100);

/* --- Status pro Spiel (zeit-basiert; "nächstes" wechselt automatisch ~3 h nach Anpfiff) --- */
function decorateMatches(){
  const now=Date.now();
  const list = DATA.matches.map(m=>({...m,dt:parseDate(m.date),kt:parseDT(m).getTime()})).sort((a,b)=>a.kt-b.kt);
  let nextIdx=-1;
  list.forEach((m,i)=>{
    m.played = !!m.score;
    m.future = !m.played && m.kt >= now-48e5; // bis Spielende (Anpfiff + 80 min) noch "aktuell"
    if(m.future && nextIdx<0) nextIdx=i;
  });
  let rank=0;
  list.forEach((m,i)=>{
    if(m.played) m.status="done";
    else if(i===nextIdx) {m.status="next"; m.rank=0; rank=1;}
    else if(m.future) {m.status="later"; m.rank=rank++;}
    else m.status="done"; // Vergangenheit ohne Ergebnis
  });
  return list;
}

/* --- Ergebnis aus Empor-Sicht --- */
function resultClass(m){
  if(!m.score) return "";
  const emHome=m.home==="empor"; const e=emHome?m.score[0]:m.score[1], o=emHome?m.score[1]:m.score[0];
  return e>o?"win":e<o?"loss":"draw";
}
/* --- Einfarbige Icons (currentColor) --- */
const ICON={
  cal:'<path d="M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.4V12l3.1 2"/>',
  pin:'<path d="M12 21s6.4-5.5 6.4-10.3A6.4 6.4 0 0 0 5.6 10.7C5.6 15.5 12 21 12 21Z"/><circle cx="12" cy="10.4" r="2.3"/>',
  nav:'<path d="M3 11 22 2l-9 19-2-8-8-2Z"/>',
  share:'<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8 15.7 6.4M8.3 13.2l7.4 4.4"/>',
  theme:'<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17Z" fill="currentColor" stroke="none"/>',
  check:'<path d="M4 12.5 9 17.5 20 6.5"/>',
  swap:'<path d="M7 4 3 8l4 4"/><path d="M3 8h13"/><path d="M17 20l4-4-4-4"/><path d="M21 16H8"/>'
};
function ic(n,s){s=s||16;return `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;}

function logoBadge(key,size){
  const t=T[key]; const s=size||34;
  if(t.logo){ // optionales Vereinslogo (nur als data:-URI, siehe Hinweis im DATA-Block); sonst Monogramm
    return `<span class="badge-logo has-img" style="width:${s}px;height:${s}px" data-team="${key}"><img src="${t.logo}" alt="${t.name}"></span>`;
  }
  return `<span class="badge-logo" style="background:${t.color};width:${s}px;height:${s}px;font-size:${s*0.38}px" data-team="${key}">${t.short.slice(0,3)}</span>`;
}

/* ============================ Spotlight ============================ */
function renderSpot(){
  const next = MATCHES.find(m=>m.status==="next");
  const mount = $("#spotMount");
  if(!next){ mount.innerHTML=`<div class="spot"><span class="spot-eyebrow">Saison</span><div class="match" style="margin-top:12px">Keine weiteren Spiele geplant.</div></div>`; return; }
  const ev=emporView(next);
  const d=next.dt;
  const dir=`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(V[next.venue].address)}`;
  mount.innerHTML=`
  <div class="spot" onclick="showNextDetail()" style="cursor:pointer" title="Für Prognose-Details tippen">
    <div class="spot-head">
      <span class="spot-eyebrow"><b></b> Nächstes Spiel · ${DIFF_LABEL[difficulty(ev.win)]}</span>
    </div>
    <div class="match">
      <span class="team" style="cursor:pointer" onclick="event.stopPropagation();openTeam('${next.home}')">${logoBadge(next.home,30)} ${T[next.home].name}</span>
      <span class="vs">gegen</span>
      <span class="team" style="cursor:pointer" onclick="event.stopPropagation();openTeam('${next.away}')">${logoBadge(next.away,30)} ${T[next.away].name}</span>
    </div>
    <div class="spot-grid">
      <div class="when">
        <span>${ic('cal',15)} ${DOW[d.getDay()]}, ${d.getDate()}. ${MONTH[d.getMonth()]} ${d.getFullYear()}</span>
        <span>${ic('clock',15)} ${next.time} Uhr</span>
        <span class="cd-pill" id="cdPill" hidden></span>
      </div>
      <div class="spot-odds">
        <div class="odds-labels"><span>Sieg</span><span>Unent.</span><span>Nieder.</span></div>
        <div class="odds" title="Für Prognose-Details tippen">
          <div class="w" style="flex:${Math.max(ev.win,.06)}">${pct(ev.win)}%</div>
          <div class="d" style="flex:${Math.max(ev.draw,.06)}">${pct(ev.draw)}%</div>
          <div class="l" style="flex:${Math.max(ev.loss,.06)}">${pct(ev.loss)}%</div>
        </div>
      </div>
    </div>
    <div class="cta">
      <a class="btn ghost" href="${dir}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${ic('pin')} ${V[next.venue].name.replace(/\s*\(.*\)/,'')}</a>
      <button class="btn ghost" onclick="event.stopPropagation();showNextDetail()">Head 2 Head</button>
    </div>
  </div>`;
}

/* ============================ Countdown (Live-Pill in der Nächstes-Spiel-Box) ============================ */
let cdTimer=null;
function renderCountdown(){
  if(cdTimer){clearInterval(cdTimer);cdTimer=null;}
  const pill=$("#cdPill"); if(!pill) return;
  const next=MATCHES.find(m=>m.status==="next");
  if(!next){ pill.hidden=true; return; }
  pill.hidden=false;
  const kick=parseDT(next);
  const GAMEDUR=48e5; // 80 min Live-Fenster (Spiel-Ende spätestens), danach "Beendet"
  function tick(){
    const diff=kick.getTime()-Date.now();
    pill.classList.remove("live","done","soon");
    if(diff>0){                        // Countdown
      if(diff<36e5) pill.classList.add("soon"); // < 1 h -> orange
      let txt;
      if(diff>864e5){ const hT=Math.ceil(diff/36e5); const d=Math.floor(hT/24), h=hT%24; txt=`${d} ${d===1?'Tag':'Tage'} ${pad2(h)} Std`; } // Stunden aufrunden (Rest-Minuten zählen als angefangene Stunde)
      else{ const h=Math.floor(diff/36e5), m=Math.floor((diff%36e5)/6e4); txt=`${pad2(h)} Std ${pad2(m)} Min`; }
      pill.innerHTML=`${ic('clock',14)} <span class="cd-lab">Anpfiff in</span> <span class="cd-n">${txt}</span>`;
    } else if(diff> -GAMEDUR){          // Live
      pill.classList.add("live");
      pill.innerHTML=`<span class="cd-dot"></span> Live`;
    } else {                           // Beendet
      pill.classList.add("done");
      pill.innerHTML=`${ic('check',14)} Beendet`;
    }
  }
  tick(); cdTimer=setInterval(tick,1000);
}

/* ============================ Match-Liste ============================ */
function renderList(){
  const box=$("#mlist"); box.innerHTML="";
  MATCHES.forEach((m,i)=>{
    const row=el("div","mrow"); row.dataset.idx=i;
    if(selMatch===i) row.classList.add("sel");
    if(m.status==="next") row.classList.add("next");
    const d=m.dt, emHome=m.home==="empor", opp=emHome?m.away:m.home;
    let right="";
    if(m.played){
      const kg=emHome?m.score[0]:m.score[1], og=emHome?m.score[1]:m.score[0];
      const rc=kg>og?"win":kg<og?"loss":"draw";
      right=`<div class="score ${rc}">${kg}:${og}</div>`;
    } else if(m.status==="next"){
      right=`<div class="nextmark" title="Nächstes Spiel"><svg viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l7 7-7 7"/><path d="M15 5l7 7-7 7"/></svg><span class="lab">Nächstes</span></div>`;
    } else {
      const ev=emporView(m);
      right=`<div class="mwin" data-detail="1" title="Prognose-Details"><div class="bar"><i class="w" style="width:${pct(ev.win)}%"></i><i class="d" style="width:${pct(ev.draw)}%"></i><i class="l" style="width:${pct(ev.loss)}%"></i></div><span class="pct">${pct(ev.win)}%</span></div>`;
    }
    row.innerHTML=`
      <div class="mdate"><span class="dow">${DOW[d.getDay()]}</span><span class="d">${d.getDate()}</span><span class="mo">${MONTH[d.getMonth()]}</span></div>
      <div class="mmain">
        <div class="mopp">${logoBadge(opp,24)}<span class="oname tname" data-team="${opp}">${T[opp].name}</span></div>
        <div class="mmeta"><span class="ha ${emHome?'home':'away'}">${emHome?'Heim':'Auswärts'}</span><span class="mtime">${ic('clock',13)} ${m.time}</span><span class="mvenue">${ic('pin',13)} ${V[m.venue].name.replace(/\s*\(.*\)/,'')}</span></div>
      </div>
      <div class="mright">${right}</div>`;
    row.addEventListener("click",e=>{
      const tn=e.target.closest("[data-team]"); if(tn){ openTeam(tn.dataset.team); return; }
      if(!m.played && e.target.closest(".mwin")){ openMatchDetail(m); return; }
      selectMatch(i,true);
    });
    box.appendChild(row);
  });
}

/* ============================ Karte ============================ */
const MAP_W=620, MAP_H=520;
let proj=null;
const MAP_ZMAX=6;
let mapZoom=1, panX=0, panY=0;
function saveMapState(){ try{ localStorage.setItem("empor-map-"+activeLeague, JSON.stringify({z:mapZoom,x:Math.round(panX),y:Math.round(panY)})); }catch(e){} }
function loadMapState(){ mapZoom=1; panX=0; panY=0;
  try{ const s=JSON.parse(localStorage.getItem("empor-map-"+activeLeague)||"{}");
    if(s.z>=1&&s.z<=MAP_ZMAX) mapZoom=s.z; if(typeof s.x==="number") panX=s.x; if(typeof s.y==="number") panY=s.y; }catch(e){} }
function setMapZoom(z){ const p=mapZoom; mapZoom=Math.max(1,Math.min(MAP_ZMAX,Math.round(z*10)/10));
  if(mapZoom===1){ panX=0; panY=0; } else { panX*=mapZoom/p; panY*=mapZoom/p; }
  saveMapState(); renderMap(); }
function inBerlin(v){ const B=DISTRICTS.bounds; return !!(v&&B&&B.length===4&&v.lng>=B[0]&&v.lng<=B[2]&&v.lat>=B[1]&&v.lat<=B[3]); }
function buildProjection(){
  // Fit auf Bounding-Box der Spielorte + Puffer, aspektkorrekt (Mercator-nah über cos(lat))
  const lat0=52.53, kx=Math.cos(lat0*Math.PI/180);
  // Auf die erkennbare Berlin-Form rahmen (Bezirks-Bounds) + etwas Umland, damit jeder
  // Marker an seiner echten Position sitzt (Orte knapp außerhalb, z. B. Hohen Neuendorf,
  // am Rand). Kein Aufziehen auf einen einzelnen Nord-Ausreißer.
  const vs=Object.values(V);
  const B=(DISTRICTS.bounds&&DISTRICTS.bounds.length===4)?DISTRICTS.bounds:[13.088,52.338,13.761,52.676];
  let minLng=Math.min(B[0],...vs.map(v=>v.lng)), maxLng=Math.max(B[2],...vs.map(v=>v.lng));
  let minLat=Math.min(B[1],...vs.map(v=>v.lat)), maxLat=Math.max(B[3],...vs.map(v=>v.lat));
  const padLng=(maxLng-minLng)*0.06+0.008, padLat=(maxLat-minLat)*0.06+0.008;
  minLng-=padLng;maxLng+=padLng;minLat-=padLat;maxLat+=padLat;
  const wx=l=>l*kx;
  const wMinX=wx(minLng),wMaxX=wx(maxLng),wMinY=minLat,wMaxY=maxLat;
  const spanX=wMaxX-wMinX, spanY=wMaxY-wMinY;
  const scale=Math.min(MAP_W/spanX, MAP_H/spanY);
  const offX=(MAP_W-spanX*scale)/2, offY=(MAP_H-spanY*scale)/2;
  proj=(lng,lat)=>{
    let x=(wx(lng)-wMinX)*scale+offX;
    let y=MAP_H-((lat-wMinY)*scale+offY);
    // Zoom um die Kartenmitte: skaliert nur die Positionen; Marker-/Textgrößen bleiben fix.
    x=(x-MAP_W/2)*mapZoom+MAP_W/2;
    y=(y-MAP_H/2)*mapZoom+MAP_H/2;
    return [x,y];
  };
}
function venueStatus(key){
  // Status eines Platzes = frühestes relevantes Empor-Spiel dort
  const here=MATCHES.filter(m=>m.venue===key);
  const upcoming=here.filter(m=>m.status==="next"||m.status==="later").sort((a,b)=>a.dt-b.dt);
  if(upcoming.some(m=>m.status==="next")) return {cls:"next",rank:0,matches:here};
  if(upcoming.length) return {cls:"later",rank:Math.min(...upcoming.map(m=>m.rank??9)),matches:here};
  return {cls:"past",rank:99,matches:here};
}
function renderMap(){
  buildProjection();
  let paths="";
  DISTRICTS.polys.forEach(poly=>{
    let d="M"+poly.map(([lng,lat])=>{const[x,y]=proj(lng,lat);return x.toFixed(1)+" "+y.toFixed(1);}).join("L")+"Z";
    paths+=`<path class="dpath" d="${d}"/>`;
  });
  let marks="";
  Object.keys(V).forEach(key=>{
    const st=venueStatus(key); if(!st.matches.length) return;
    const [x,y]=proj(V[key].lng,V[key].lat);
    const isSel = selVenue===key;
    let r = st.cls==="next"?12 : st.cls==="later"? Math.max(6,11-st.rank*1.6) : 6;
    if(isSel) r += 2;
    const selp = isSel?"selp":"";
    const ring = st.cls==="next"?`<circle class="ring" cx="${x}" cy="${y}" r="12"/>`:"";
    const sel = isSel?`<circle class="selhalo" cx="${x}" cy="${y}" r="${r+11}"/><circle class="selring" cx="${x}" cy="${y}" r="${r+5}"/>`:"";
    const short=V[key].name.replace(/Sportplatz |Friedrich-Ludwig-|-Sportpark.*|\s*\(.*\)/g,"").split(",")[0].slice(0,16);
    marks+=`<g class="vmark ${st.cls} ${selp}" data-venue="${key}" transform="translate(0,0)">
        ${sel}${ring}
        <circle class="dot" cx="${x}" cy="${y}" r="${r}"/>
        <text class="vlabel" x="${x}" y="${y-r-5}" text-anchor="middle">${short}</text>
      </g>`;
  });
  const inner=`<g id="mapPan" transform="translate(${panX} ${panY})">${paths}${marks}</g>`;
  $("#mapMount").innerHTML=`<div class="mapzoom">`
    +`<button type="button" data-z="in" aria-label="Vergrößern" ${mapZoom>=MAP_ZMAX?"disabled":""}>+</button>`
    +`<button type="button" data-z="out" aria-label="Verkleinern" ${mapZoom<=1?"disabled":""}>−</button>`
    +`</div><svg class="map ${mapZoom>1?'draggable':''}" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="Karte der Spielorte">${inner}</svg>`;
  $("#mapMount").querySelectorAll(".mapzoom button").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation(); setMapZoom(mapZoom + (b.dataset.z==="in"?0.5:-0.5));
  }));
  $("#mapMount").querySelectorAll(".vmark").forEach(g=>{
    g.addEventListener("click",()=>selectVenue(g.dataset.venue,true));
  });
  setupMapInteractions();
}
/* Karten-Interaktion einmalig auf #mapMount (überlebt Re-Renders):
   Maus-Drag = Pan (Zoom>1), 1 Finger = Pan (Zoom>1), 2 Finger = Pinch-Zoom.
   Während der Geste nur ein visuelles Scale (kein Re-Render), Commit am Ende. */
function setupMapInteractions(){
  if(setupMapInteractions.done) return; setupMapInteractions.done=true;
  const host=$("#mapMount"); if(!host) return;
  const svgRect=()=>{ const s=host.querySelector("svg"); return s?s.getBoundingClientRect():{width:MAP_W,height:MAP_H,left:0,top:0}; };
  const setPan=(x,y)=>{ panX=x; panY=y; const pg=host.querySelector("#mapPan"); if(pg) pg.setAttribute("transform",`translate(${panX} ${panY})`); };
  const liveScale=(ratio)=>{ const pg=host.querySelector("#mapPan"); if(pg) pg.setAttribute("transform",`translate(${panX} ${panY}) translate(${MAP_W/2} ${MAP_H/2}) scale(${ratio}) translate(${-MAP_W/2} ${-MAP_H/2})`); };
  const commitZoom=(z0,ratio)=>{ let nz=Math.max(1,Math.min(MAP_ZMAX,Math.round((z0*ratio)*10)/10));
    if(nz===1){panX=0;panY=0;} else { panX*=nz/z0; panY*=nz/z0; } mapZoom=nz; saveMapState(); renderMap(); };

  // --- Maus (Pointer, nicht Touch) = Pan ---
  let md=null;
  host.addEventListener("pointerdown",e=>{
    if(e.pointerType==="touch"||mapZoom<=1||e.target.closest(".mapzoom")||e.target.closest(".vmark")) return;
    md={x:e.clientX,y:e.clientY,px:panX,py:panY,moved:false};
  });
  host.addEventListener("pointermove",e=>{ if(!md||e.pointerType==="touch") return;
    const r=svgRect(), sx=MAP_W/r.width, sy=MAP_H/r.height;
    if(Math.abs(e.clientX-md.x)+Math.abs(e.clientY-md.y)>3) md.moved=true;
    setPan(md.px+(e.clientX-md.x)*sx, md.py+(e.clientY-md.y)*sy);
  });
  const mup=()=>{ if(md&&md.moved) saveMapState(); md=null; };
  host.addEventListener("pointerup",mup); host.addEventListener("pointercancel",mup); host.addEventListener("pointerleave",mup);

  // --- iOS Safari: Pinch über gesture*-Events (parallel feuern auch touch*-Events!) ---
  let ios=false, gz0=1, gscale=1;
  host.addEventListener("gesturestart",e=>{ e.preventDefault(); ios=true; tp=null; gz0=mapZoom; gscale=e.scale||1; },{passive:false});
  host.addEventListener("gesturechange",e=>{ if(!ios) return; e.preventDefault(); gscale=e.scale||1; liveScale(gscale); },{passive:false});
  host.addEventListener("gestureend",e=>{ if(!ios) return; e.preventDefault(); tp=null; commitZoom(gz0,gscale); setTimeout(()=>{ios=false;},50); },{passive:false});

  // --- Touch: 1 Finger Pan / 2 Finger Pinch (Android & Fallback) ---
  let tp=null;
  const tdist=t=>Math.hypot(t[0].clientX-t[1].clientX, t[0].clientY-t[1].clientY);
  host.addEventListener("touchstart",e=>{
    if(ios) return;
    if(e.touches.length===2){ e.preventDefault(); tp={mode:"pinch",d0:tdist(e.touches)||1,z0:mapZoom,ratio:1}; }
    else if(e.touches.length===1&&mapZoom>1&&!e.target.closest(".vmark")&&!e.target.closest(".mapzoom")){
      tp={mode:"pan",x:e.touches[0].clientX,y:e.touches[0].clientY,px:panX,py:panY}; }
    else tp=null;
  },{passive:false});
  host.addEventListener("touchmove",e=>{ if(!tp||ios) return;
    if(tp.mode==="pinch"&&e.touches.length>=2){ e.preventDefault(); tp.ratio=tdist(e.touches)/tp.d0; liveScale(tp.ratio); }
    else if(tp.mode==="pan"&&e.touches.length===1){ e.preventDefault();
      const r=svgRect(), sx=MAP_W/r.width, sy=MAP_H/r.height;
      setPan(tp.px+(e.touches[0].clientX-tp.x)*sx, tp.py+(e.touches[0].clientY-tp.y)*sy); }
  },{passive:false});
  const tend=e=>{ if(ios||!tp) return;
    if(tp.mode==="pinch"){ commitZoom(tp.z0,tp.ratio); tp=null; }
    else if(tp.mode==="pan"){ saveMapState(); if(!e.touches||e.touches.length===0) tp=null; } };
  host.addEventListener("touchend",tend,{passive:false});
  host.addEventListener("touchcancel",tend,{passive:false});
}

/* ============================ Auswahl-Logik ============================ */
const isMobile=()=>window.matchMedia("(max-width:820px)").matches;
function showSec(id){
  document.querySelectorAll("section[data-sec]").forEach(s=>s.classList.toggle("active",s.dataset.sec===id));
  $("#seg").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.go===id));
}
function selectMatch(i,fromUser){
  selMatch=i; selVenue=MATCHES[i].venue;
  renderList(); renderMap();
  const sel=$(".mrow.sel"); if(sel&&!isMobile()) sel.scrollIntoView({block:"nearest",behavior:"smooth"});
  if(fromUser && isMobile()){ showSec("karte"); setTimeout(()=>$("#mapMount").scrollIntoView({behavior:"smooth",block:"center"}),40); }
}
function selectVenue(key,fromUser){
  selVenue=key; renderMap();
  const here=MATCHES.filter(m=>m.venue===key);
  const rows=here.map(m=>{
    const idx=MATCHES.indexOf(m);
    const when=`${DOW[m.dt.getDay()]} ${m.dt.getDate()}.${m.dt.getMonth()+1}.`;
    const res=m.score?` · ${m.score[0]}:${m.score[1]}`:"";
    return `<div class="vmatch" onclick="closeOv();selectMatch(${idx},true)"><span>${T[m.home].name} – ${T[m.away].name}</span><span style="color:var(--muted)">${when}${res}</span></div>`;
  }).join("");
  const dir=`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(V[key].address)}`;
  openSheet(`
    <div class="sh"><span class="badge-logo" style="background:var(--brand)">${ic('pin',18)}</span><h3>${V[key].name}</h3><button class="cx" onclick="closeOv()">×</button></div>
    <div class="venue-popover">
      <div class="note" style="border-left-color:var(--next)">${V[key].address}</div>
      <a class="btn primary" style="margin:14px 0 6px;background:var(--brand);color:#fff" href="${dir}" target="_blank" rel="noopener">${ic('nav')} Route in Google Maps öffnen</a>
      <div class="section-t">Empor-Spiele an diesem Ort</div>
      ${rows||"<div style='color:var(--muted)'>Keine Spiele.</div>"}
    </div>`);
}

/* ============================ Tabelle ============================ */
function renderTable(){
  const rows=DATA.table.map(t=>({...t,gd:t.gf-t.ga,pts:t.g*3+t.u}))
    .sort((a,b)=> b.pts-a.pts || b.gd-a.gd || b.gf-a.gf);
  // Wichtigste Spalten (Sp · Diff · Pkt) direkt nach dem Namen – vorne sichtbar auf dem Handy.
  let html=`<thead><tr><th class="pos">#</th><th class="name">Mannschaft</th><th>Sp</th><th>Diff</th><th>Pkt</th><th>S</th><th>U</th><th>N</th><th>Tore</th></tr></thead><tbody>`;
  rows.forEach((t,i)=>{
    const us=t.team==="empor"?"us":"";
    html+=`<tr class="${us}">
      <td class="pos">${i+1}</td>
      <td class="name"><span class="tname" data-team="${t.team}">${logoBadge(t.team,26)}${T[t.team].name}</span></td>
      <td class="mono-num">${t.sp}</td>
      <td class="mono-num">${t.gd>0?"+":""}${t.gd}</td>
      <td class="pts">${t.pts}</td>
      <td class="mono-num">${t.g}</td><td class="mono-num">${t.u}</td><td class="mono-num">${t.v}</td>
      <td class="mono-num">${t.gf}:${t.ga}</td>
    </tr>`;
  });
  html+="</tbody>";
  $("#tab").innerHTML=html;
  $("#tab").querySelectorAll(".tname").forEach(n=>n.addEventListener("click",()=>openTeam(n.dataset.team)));
}

/* ============================ Team-Fenster ============================ */
function teamForm(key){
  // Form aus ALLEN bekannten Spielen des Teams (Empors matches[] + results[] der Liga)
  return teamGames(key).filter(g=>g.played && g.score).map(g=>{
    const gf=g.home?g.score[0]:g.score[1], ga=g.home?g.score[1]:g.score[0];
    return {r: gf>ga?"S":gf<ga?"N":"U",
            txt:`${g.home?"H":"A"} vs ${T[g.opp].name}: ${gf}:${ga}`};
  });
}
/* --- Generierte Team-Notiz + Kennzahlen (aus den fupa-Daten, nie veraltet) --- */
const fmt1 = x => (Math.round((x||0)*10)/10).toString().replace(".",",");
function teamRank(key){
  const r=[...DATA.table].map(x=>({...x,pts:x.g*3+x.u,gd:x.gf-x.ga}))
    .sort((a,b)=>b.pts-a.pts||b.gd-a.gd||b.gf-a.gf);
  return {pos:r.findIndex(x=>x.team===key)+1, n:r.length};
}
function leagueSuper(){
  const t=DATA.table.filter(x=>x.sp>0);
  if(!t.length) return {maxGf:0,minGa:0,maxGa:0};
  return {maxGf:Math.max(...t.map(x=>x.gf)), minGa:Math.min(...t.map(x=>x.ga)), maxGa:Math.max(...t.map(x=>x.ga))};
}
function teamNote(key){
  const t=tableRow(key);
  if(!t.sp) return "Noch kein Ligaspiel absolviert.";
  const {pos,n}=teamRank(key), pts=t.g*3+t.u, gd=t.gf-t.ga, S=leagueSuper();
  const spW=t.sp===1?"1 Spiel":`${t.sp} Spielen`;
  const lead = pos===1?"Tabellenführer" : pos>=n?"Tabellenschlusslicht" : `Tabellenplatz ${pos}`;
  const bits=[];
  if(t.g===t.sp && t.sp>=2) bits.push("noch ohne Punktverlust");
  else if(t.v===0 && t.sp>=2) bits.push("noch ungeschlagen");
  else if(t.g===0 && t.sp>=2) bits.push("noch ohne Sieg");
  if(t.gf===S.maxGf) bits.push(`stärkste Offensive der Staffel (Ø ${fmt1(t.gf/t.sp)} Tore)`);
  if(t.ga===0) bits.push("noch ohne Gegentor");
  else if(t.ga===S.minGa) bits.push("beste Abwehr der Staffel");
  else if(t.ga===S.maxGa) bits.push(`anfällige Defensive (Ø ${fmt1(t.ga/t.sp)} Gegentore)`);
  const tail = bits.length ? " – "+bits.join(", ")+"." : ".";
  return `${lead} mit ${pts} Punkten aus ${spW} (${t.gf}:${t.ga}, ${gd>=0?"+":""}${gd})${tail}`;
}
function teamKpis(key){
  const t=tableRow(key); if(!t.sp) return "";
  const pts=t.g*3+t.u, gd=t.gf-t.ga;
  return `<div class="section-t">Kennzahlen</div>
    <div class="kv"><span>Bilanz (S/U/N)</span><b>${t.g} / ${t.u} / ${t.v}</b></div>
    <div class="kv"><span>Tordifferenz</span><b>${gd>=0?"+":""}${gd}</b></div>
    <div class="kv"><span>Ø Tore / Spiel</span><b>${fmt1(t.gf/t.sp)}</b></div>
    <div class="kv"><span>Ø Gegentore / Spiel</span><b>${fmt1(t.ga/t.sp)}</b></div>
    <div class="kv"><span>Punkteschnitt</span><b>${fmt1(pts/t.sp)}</b></div>`;
}
const fmt2 = x => (x||0).toFixed(2).replace(".",",");
/* Direkter Kennzahlen-Vergleich Empor ↔ Gegner (bessere Seite hervorgehoben) */
function compareBlock(m){
  const a="empor", b=(m.home==="empor"?m.away:m.home);
  if(!T[b]||b==="empor") return "";
  const ta=tableRow(a), tb=tableRow(b), sa=strengthOf(a), sb=strengthOf(b);
  const ra=teamRank(a).pos, rb=teamRank(b).pos;
  const ptsa=ta.g*3+ta.u, ptsb=tb.g*3+tb.u;
  const gpa=ta.sp?ta.gf/ta.sp:0, gpb=tb.sp?tb.gf/tb.sp:0;
  const gaa=ta.sp?ta.ga/ta.sp:0, gab=tb.sp?tb.ga/tb.sp:0;
  const cmp=(x,y,low)=> x===y?0:((low? x<y : x>y)?1:-1);
  const row=(label,av,bv,better)=>`<div class="cmp-row"><span class="cmp-a ${better===1?'best':''}">${av}</span><span class="cmp-mid">${label}</span><span class="cmp-b ${better===-1?'best':''}">${bv}</span></div>`;
  return `<div class="section-t" style="margin-top:14px">Vergleich</div>
    <div class="cmp">
      <div class="cmp-head"><span class="cmp-a">${logoBadge(a,20)} Empor</span><span class="cmp-mid"></span><span class="cmp-b">${T[b].name} ${logoBadge(b,20)}</span></div>
      ${row("Platz", ra+".", rb+".", cmp(ra,rb,true))}
      ${row("Punkte", ptsa, ptsb, cmp(ptsa,ptsb,false))}
      ${row("Ø Tore", fmt1(gpa), fmt1(gpb), cmp(gpa,gpb,false))}
      ${row("Ø Gegentore", fmt1(gaa), fmt1(gab), cmp(gaa,gab,true))}
      ${row("Angriff", fmt2(sa.att)+"×", fmt2(sb.att)+"×", cmp(sa.att,sb.att,false))}
      ${row("Abwehr", fmt2(sa.def)+"×", fmt2(sb.def)+"×", cmp(sa.def,sb.def,true))}
    </div>`;
}
function teamGames(key){
  const out=[];
  MATCHES.forEach(m=>{ if(m.home===key||m.away===key) out.push({opp:m.home===key?m.away:m.home, home:m.home===key, score:m.score, dt:m.dt, hasDate:true, played:!!m.score}); });
  (DATA.results||[]).forEach(r=>{ if(r&&r.hs!=null&&r.as!=null&&(r.home===key||r.away===key)) out.push({opp:r.home===key?r.away:r.home, home:r.home===key, score:[+r.hs,+r.as], hasDate:false, played:true}); });
  (DATA.fixtures||[]).forEach(f=>{ if(!f||!(f.home===key||f.away===key)) return;
    const opp=f.home===key?f.away:f.home; if(!T[opp]) return;
    out.push({opp, home:f.home===key, score:null, dt:new Date(f.date+"T12:00:00"), hasDate:true, played:false}); });
  return out.sort((a,b)=>(a.hasDate?a.dt.getTime():(a.played?0:9e15))-(b.hasDate?b.dt.getTime():(b.played?0:9e15)));
}
function gamesBlock(key){
  const gs=teamGames(key); if(!gs.length) return "";
  const rows=gs.map(g=>{
    const kg=g.home?g.score?.[0]:g.score?.[1], og=g.home?g.score?.[1]:g.score?.[0];
    const res=g.played?(kg>og?"S":kg<og?"N":"U"):"up";
    const right=g.played?`${kg}:${og}`:(g.hasDate?`${g.dt.getDate()}.${g.dt.getMonth()+1}.`:"—");
    return `<div class="gm" data-team="${g.opp}"><span class="gm-loc">${g.home?"H":"A"}</span>`
      +`<span class="gm-opp">${logoBadge(g.opp,20)} ${T[g.opp].name}</span>`
      +`<span class="gm-res r-${res}">${right}</span></div>`;
  }).join("");
  return `<div class="section-t">Spiele (${gs.length})</div><div class="gmlist">${rows}</div>`;
}
function openTeam(key){
  const t=DATA.table.find(x=>x.team===key)||{sp:0,g:0,u:0,v:0,gf:0,ga:0};
  const meta=T[key];
  const pos=[...DATA.table].map(x=>({...x,pts:x.g*3+x.u,gd:x.gf-x.ga})).sort((a,b)=>b.pts-a.pts||b.gd-a.gd||b.gf-a.gf).findIndex(x=>x.team===key)+1;
  const form=teamForm(key);
  const nextMeet = key==="empor"?null:MATCHES.find(m=>(m.home===key||m.away===key)&&m.home==="empor"||m.away==="empor"?( (m.home===key||m.away===key) && !m.score):false);
  // nächstes Empor-Duell gegen dieses Team
  const duel = key==="empor"?null:MATCHES.filter(m=>(m.home===key||m.away===key)).sort((a,b)=>a.dt-b.dt).find(m=>!m.score) || MATCHES.filter(m=>(m.home===key||m.away===key)).sort((a,b)=>a.dt-b.dt)[0];

  let duelHtml="";
  if(key!=="empor" && duel){
    const ev=emporView(duel); const df=difficulty(ev.win);
    const dd=duel.dt;
    duelHtml=`
      <div class="section-t">Empor gegen ${meta.name}</div>
      <div class="kv"><span>Termin</span><b>${DOW[dd.getDay()]} ${dd.getDate()}.${dd.getMonth()+1}.${dd.getFullYear()} · ${duel.time}</b></div>
      <div class="kv"><span>Ort</span><b>${duel.home==="empor"?"Heim":"Auswärts"} · ${V[duel.venue].name.replace(/\s*\(.*\)/,'')}</b></div>
      ${duel.score?`<div class="kv"><span>Ergebnis</span><b>${duel.score[0]}:${duel.score[1]}</b></div>`:`
      <div class="section-t" style="margin-top:14px">Gewinnchance (Empor)</div>
      <div class="oddsbig">
        <div class="w" style="flex:${Math.max(ev.win,.05)}">${pct(ev.win)}%</div>
        <div class="d" style="flex:${Math.max(ev.draw,.05)}">${pct(ev.draw)}%</div>
        <div class="l" style="flex:${Math.max(ev.loss,.05)}">${pct(ev.loss)}%</div>
      </div>
      <div class="oddskey"><span>Sieg</span><span>Unent.</span><span>Niederlage</span></div>
      <div class="kv"><span>Schwierigkeit</span><b>${DIFF_LABEL[df]} <span class="diff" style="vertical-align:middle">${[1,2,3,4,5].map(n=>`<s class="${n<=df?'on':''}"></s>`).join("")}</span></b></div>
      <div class="kv"><span>Erwartetes Ergebnis</span><b>${ev.exp[0]}:${ev.exp[1]} (Modell)</b></div>
      <div class="kv"><span>Verlässlichkeit</span><b>${confLabel(ev.games)}</b></div>`}`;
  }

  openSheet(`
    <div class="sh">${logoBadge(key,38)}<h3>${meta.name}</h3><button class="cx" onclick="closeOv()">×</button></div>
    <div class="body">
      <div class="statgrid">
        <div class="stat"><div class="v">${pos||"–"}.</div><div class="k">Platz</div></div>
        <div class="stat"><div class="v">${t.g*3+t.u}</div><div class="k">Punkte</div></div>
        <div class="stat"><div class="v">${t.gf}:${t.ga}</div><div class="k">Tore</div></div>
        <div class="stat"><div class="v">${t.sp}</div><div class="k">Spiele</div></div>
      </div>
      <div class="section-t">Form ${form.length?"":"(noch keine Ergebnisse)"}</div>
      <div class="form">${form.length?form.map(f=>`<b class="${f.r}" title="${f.txt}">${f.r}</b>`).join(""):`<b class="x">–</b>`}</div>
      <div class="note">${teamNote(key)}</div>
      ${teamKpis(key)}
      ${strengthBlock(key)}
      ${duelHtml}
      ${key!=="empor"?explainBlock():""}
      ${gamesBlock(key)}
    </div>`);
}
function strengthBlock(key){
  const st=strengthOf(key);
  const fx=x=>x.toFixed(2).replace(".",",");
  const src = st.mg>0 ? `${st.mg} Einzelspiel${st.mg>1?"e":""} gewichtet${st.cover<1?" · Rest aus Tabelle":""}` : "aus Tabellen-Toren";
  return `<div class="section-t">Stärke – gegner-bereinigt</div>
    <div class="kv"><span>Angriff</span><b>${fx(st.att)}× <span style="color:var(--muted);font-weight:500">(1,00 = Ligaschnitt)</span></b></div>
    <div class="kv"><span>Abwehr</span><b>${fx(st.def)}× <span style="color:var(--muted);font-weight:500">(niedriger = weniger Gegentore)</span></b></div>
    <div class="kv"><span>Datenbasis</span><b>${src}</b></div>`;
}
function explainBlock(){
  const R=RAT||computeRatings();
  const hAdv=Math.round((R.H-1)*100);
  return `<details class="explain"><summary>Wie wird die Gewinnchance berechnet?</summary>
  <div class="ex">
   <p>Grundlage ist ein <b>Poisson-Modell</b>, wie es auch bei Sport- und Wettanalysen genutzt wird. Für jedes Team wird eine <b>Angriffs- und Abwehrstärke</b> geschätzt (im Verhältnis zum Ligaschnitt).</p>
   <p><b>Wichtig – der Spielplan zählt mit:</b> die Stärken werden nicht aus reinen Torsummen abgelesen, sondern aus allen bekannten Einzel-Ergebnissen <i>iterativ</i> gelöst – dabei fließt ein, <b>gegen wen</b> die Tore fielen. Ein 5:0 gegen den Tabellenführer zählt also mehr als ein 5:0 gegen das Schlusslicht (Stärke des Spielplans). Das Modell nutzt dafür ${R.ngames} bekannte Liga-Ergebnis${R.ngames===1?"":"se"}.</p>
   <p>Wo noch nicht alle Einzelspiele eines Teams eingetragen sind, wird für dieses Team anteilig auf seine <b>Tabellen-Tore</b> zurückgegriffen. Zu Saisonbeginn werden alle Werte zudem bewusst <b>zum Ligaschnitt gezogen</b> (Shrinkage, ${CFG.pseudoGames} „virtuelle" Spiele). <b>Je mehr echte Ergebnisse</b> eingetragen sind, desto schärfer wird die Prognose.</p>
   <p>Dazu kommt ein aus den Daten geschätzter <b>Heimvorteil</b> (aktuell ≈ +${hAdv}%). Alle Stellschrauben stehen im <code>config</code>-Block der Datei.</p>
  </div></details>`;
}

/* ============================ Spiel-/Prognose-Sheet ============================ */
function openMatchDetail(m){
  if(!m) return;
  const emHome=m.home==="empor", opp=emHome?m.away:m.home;
  const ev=emporView(m), df=difficulty(ev.win);
  const d=m.dt||parseDate(m.date);
  const dir=`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(V[m.venue].address)}`;
  const teamRow=(k)=>`<div class="gm" data-team="${k}"><span class="gm-loc">${(m.home===k)?"H":"A"}</span>`
    +`<span class="gm-opp">${logoBadge(k,20)} ${T[k].name}</span>`
    +`<span class="gm-res r-up">Details ›</span></div>`;
  let mid;
  if(m.score){
    mid=`<div class="kv"><span>Ergebnis</span><b>${m.score[0]}:${m.score[1]}</b></div>`;
  }else{
    mid=`<div class="section-t" style="margin-top:14px">Gewinnchance (Empor)</div>
      <div class="oddsbig">
        <div class="w" style="flex:${Math.max(ev.win,.05)}">${pct(ev.win)}%</div>
        <div class="d" style="flex:${Math.max(ev.draw,.05)}">${pct(ev.draw)}%</div>
        <div class="l" style="flex:${Math.max(ev.loss,.05)}">${pct(ev.loss)}%</div>
      </div>
      <div class="oddskey"><span>Sieg</span><span>Unent.</span><span>Niederlage</span></div>
      <div class="kv"><span>Schwierigkeit</span><b>${DIFF_LABEL[df]} <span class="diff" style="vertical-align:middle">${[1,2,3,4,5].map(n=>`<s class="${n<=df?'on':''}"></s>`).join("")}</span></b></div>
      <div class="kv"><span>Erwartetes Ergebnis</span><b>${ev.exp[0]}:${ev.exp[1]} (Modell)</b></div>
      <div class="kv"><span>Verlässlichkeit</span><b>${confLabel(ev.games)}</b></div>`;
  }
  openSheet(`
    <div class="sh"><h3 style="font-size:15.5px;display:flex;align-items:center;gap:7px;flex-wrap:wrap">${logoBadge(m.home,22)} ${T[m.home].name} <span class="vs-dash">–</span> ${logoBadge(m.away,22)} ${T[m.away].name}</h3><button class="cx" onclick="closeOv()">×</button></div>
    <div class="body">
      <div class="kv"><span>Termin</span><b>${DOW[d.getDay()]} ${d.getDate()}.${d.getMonth()+1}.${d.getFullYear()} · ${m.time}</b></div>
      <div class="kv"><span>Ort</span><b><a class="venuelink" href="${dir}" target="_blank" rel="noopener">${ic('pin',15)} ${V[m.venue].name.replace(/\s*\(.*\)/,'')}</a></b></div>
      ${mid}
      ${compareBlock(m)}
      <div class="section-t" style="margin-top:14px">Mannschaften</div>
      <div class="gmlist">${teamRow(m.home)}${teamRow(m.away)}</div>
      ${explainBlock()}
    </div>`);
}
function showNextDetail(){ const n=MATCHES.find(m=>m.status==="next"); openMatchDetail(n); }

/* ============================ Overlay (mit Sheet-Stack / Zurück) ============================ */
let sheetStack=[];
function openSheet(html){
  if(!$("#ov").classList.contains("on")) sheetStack=[]; // frisch öffnen
  sheetStack.push(html);
  renderSheet();
  $("#ov").classList.add("on");
}
function renderSheet(){
  const sh=$("#sheet");
  sh.innerHTML=sheetStack[sheetStack.length-1]||"";
  sh.scrollTop=0;
  if(sheetStack.length>1){
    const head=$("#sheet .sh");
    if(head){ const b=el("button","backbtn"); b.innerHTML="‹"; b.title="Zurück"; b.setAttribute("aria-label","Zurück"); b.addEventListener("click",sheetBack); head.insertBefore(b,head.firstChild); }
  }
}
function sheetBack(){ sheetStack.pop(); if(!sheetStack.length){ closeOv(); return; } renderSheet(); }
function closeOv(){ $("#ov").classList.remove("on"); sheetStack=[]; }
$("#ov").addEventListener("click",e=>{ if(e.target.id==="ov") closeOv(); });
$("#sheet").addEventListener("click",e=>{ const tn=e.target.closest("[data-team]"); if(tn){ openTeam(tn.dataset.team); } });
document.addEventListener("keydown",e=>{ if(e.key==="Escape") sheetBack(); });

/* ============================ Kopf / Footer / Tools ============================ */
function renderChrome(){
  const played=MATCHES.filter(m=>m.played).length;
  const crest=$("#crestMount"), emLogo=T.empor&&T.empor.logo;
  if(crest&&emLogo){ crest.classList.add("logo"); crest.innerHTML=`<img src="${emLogo}" alt="${DATA.title}">`; }
  const d1ok=leagueAvailable("d1")&&leagueAvailable("d2");
  const tt=$("#teamTitle");
  if(tt){
    if(d1ok){
      const seg=(k,lab)=>`<button class="lseg-btn${activeLeague===k?' active':''}" onclick="setLeague('${k}')" aria-pressed="${activeLeague===k}">${lab}</button>`;
      tt.innerHTML=`SV Empor Berlin <span class="lseg" role="group" aria-label="Mannschaft wählen">${seg('d1','D I')}${seg('d2','D II')}</span>`;
    } else { tt.textContent=DATA.title; }
  }
  const kick=$("#kickLink"); if(kick){ kick.textContent=DATA.kicker; if(DATA.meta.fupa){ kick.href=DATA.meta.fupa; kick.classList.add("link"); } else { kick.removeAttribute("href"); kick.classList.remove("link"); } }
  try{ document.title = DATA.title+" · D-Juniorinnen"; }catch(e){}
  $("#subline").textContent=`Saison ${DATA.meta.season} · Stand ${DATA.meta.updated.split("-").reverse().join(".")}`;
  $("#foot").innerHTML=`Privates, nicht-kommerzielles Projekt für die Mannschaft — keine offizielle Vereinsseite.<br>Prognosen sind ein statistisches Modell, kein Orakel.`;
  $("#themeBtn").innerHTML=ic('theme',17);
}
$("#seg").addEventListener("click",e=>{ if(e.target.dataset.go) showSec(e.target.dataset.go); });
function applyTheme(v){ if(v==="dark"||v==="light") document.documentElement.setAttribute("data-theme",v); else document.documentElement.removeAttribute("data-theme"); }
(function initTheme(){ try{ const v=localStorage.getItem("empor-theme"); if(v) applyTheme(v); }catch(e){} })();
$("#themeBtn").addEventListener("click",()=>{
  // Immer sichtbar umschalten: aktuelle EFFEKTIVE Anzeige (inkl. System) ermitteln, dann kippen.
  let isDark;
  try{
    const attr=document.documentElement.getAttribute("data-theme");
    isDark = attr==="dark" || (!attr && window.matchMedia("(prefers-color-scheme: dark)").matches);
  }catch(e){ isDark=false; }
  const next = isDark?"light":"dark";
  applyTheme(next);
  try{ localStorage.setItem("empor-theme",next); }catch(e){}
});

/* ============================ Liga-Wechsel (Titel-Switcher) ============================ */
function renderAll(){
  renderChrome(); renderSpot(); renderCountdown(); renderList(); renderMap(); renderTable();
  const j=MATCHES.findIndex(m=>m.status==="next"); if(j>=0){ selMatch=j; selVenue=MATCHES[j].venue; renderList(); renderMap(); }
}
function setLeague(key){
  if(key===activeLeague || !leagueAvailable(key)) return;
  loadLeague(key);
  try{ localStorage.setItem("empor-league",activeLeague); }catch(e){}
  renderAll();
}

/* ============================ Init ============================ */
loadLeague((()=>{ try{ return localStorage.getItem("empor-league")||"d2"; }catch(e){ return "d2"; } })());
renderAll();
window.addEventListener("resize",()=>{ renderMap(); });
// Auto-Advance: jede Minute prüfen, ob das "nächste" Spiel gewechselt hat (Anpfiff vorbei)
setInterval(()=>{
  const prevKey = (MATCHES.find(m=>m.status==="next")||{}).url || "";
  MATCHES = decorateMatches();
  const nowKey = (MATCHES.find(m=>m.status==="next")||{}).url || "";
  if(nowKey!==prevKey){ selMatch=null; const j=MATCHES.findIndex(m=>m.status==="next"); if(j>=0){selMatch=j;selVenue=MATCHES[j].venue;} renderSpot(); renderCountdown(); renderList(); renderMap(); }
},6e4);
</script>
</body>
</html>'''

HTML = HTML.replace("__DISTRICTS__", districts)
open("index.html","w").write(HTML)
print("written index.html bytes:", len(HTML))
