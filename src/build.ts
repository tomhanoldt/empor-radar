// Baut dist/index.html aus src/template.html + districts.json (ersetzt __DISTRICTS__).
// Ersetzt das alte build.py – kein Python mehr. Aufruf (CWD = Repo-Root): bun run src/build.ts
// (kein Netz nötig; reine lokale Transformation).

const html = await Bun.file("src/template.html").text();
const districts = await Bun.file("public/districts.json").text();
const out = html.replace("__DISTRICTS__", () => districts); // Funktions-Replacer: keine $-Sonderzeichen
await Bun.write("dist/index.html", out);
console.log("written dist/index.html bytes:", new TextEncoder().encode(out).length);

export {};
