// Builds dist/index.html from src/template.html + districts.json (replaces __DISTRICTS__).
// Run (CWD = repo root): bun run src/build.ts — no network needed, pure local transform.

const html = await Bun.file("src/template.html").text();
const districts = await Bun.file("public/districts.json").text();
const out = html.replace("__DISTRICTS__", () => districts); // function replacer: no $ special chars
await Bun.write("dist/index.html", out);
console.log("written dist/index.html bytes:", new TextEncoder().encode(out).length);

export {};
