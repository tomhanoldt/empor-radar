// Static preview server for dist/. Run: bun run src/serve.ts [port]   (CWD = repo root)

const port = Number(Bun.argv[2] ?? 8137);
Bun.serve({
  port,
  hostname: "0.0.0.0",
  fetch(req) {
    let p = new URL(req.url).pathname;
    if (p === "/") p = "/index.html";
    return new Response(Bun.file(`dist${p}`));
  },
});
console.log(`Preview: http://127.0.0.1:${port}/index.html  (Ctrl+C to stop)`);
