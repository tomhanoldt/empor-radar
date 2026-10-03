// Builds dist/index.html from src/template.html + districts.json (__DISTRICTS__) + the transpiled
// client (src/client/app.ts -> __CLIENT__). The client's types are stripped with Bun.Transpiler (no
// bundling, no module/IIFE wrapping), so the inlined code keeps the exact global classic-script
// structure the page relies on (inline on* handlers, shared data-block globals). No network needed.
// Run (CWD = repo root): bun run src/build.ts.

const html = await Bun.file("src/template.html").text();
const districts = await Bun.file("public/districts.json").text();
const clientTs = await Bun.file("src/client/app.ts").text();
const clientJs = new Bun.Transpiler({ loader: "ts", target: "browser" }).transformSync(clientTs);
const out = html
  .replace("__DISTRICTS__", () => districts) // function replacer: no $ special chars
  .replace("__CLIENT__", () => clientJs);
await Bun.write("dist/index.html", out);
console.log("written dist/index.html bytes:", new TextEncoder().encode(out).length);

export {};
