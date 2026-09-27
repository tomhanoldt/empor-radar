import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { rm } from "node:fs/promises";
import { loadLogoPool } from "./logos.ts";

// Kleiner isolierter Store im Temp-Verzeichnis (netzfrei, keine fupa-Abhängigkeit).
const dir = `${import.meta.dir}/.tmp-logos-test`;
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); // PNG-Signatur

beforeAll(async () => {
  await Bun.write(`${dir}/empor.png`, PNG);
  await Bun.write(`${dir}/pfeffersport.png`, PNG);
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("loadLogoPool", () => {
  test("liest vorhandene Wappen als data:-URIs", async () => {
    const { logos } = await loadLogoPool(dir, ["empor", "pfeffersport"]);
    expect(logos.empor).toStartWith("data:image/png;base64,");
    expect(logos.empor).toBe(`data:image/png;base64,${Buffer.from(PNG).toString("base64")}`);
    expect(Object.keys(logos).sort()).toEqual(["empor", "pfeffersport"]);
  });
  test("meldet fehlende Keys, ohne zu werfen", async () => {
    const { logos, missing } = await loadLogoPool(dir, ["empor", "unbekannt-fc"]);
    expect(Object.keys(logos)).toEqual(["empor"]);
    expect(missing).toEqual(["unbekannt-fc"]);
  });
  test("dedupliziert angefragte Keys", async () => {
    const { logos } = await loadLogoPool(dir, ["empor", "empor"]);
    expect(Object.keys(logos)).toEqual(["empor"]);
  });
});
