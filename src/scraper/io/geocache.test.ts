import { test, expect, describe, afterEach } from "bun:test";
import { GeoCache } from "./geocache.ts";
import { Geocoder } from "./geocode.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("GeoCache · additive, never deletes", () => {
  test("set adds an entry and marks the cache dirty", () => {
    const c = new GeoCache();
    expect(c.dirty).toBe(false);
    c.set("a", { lat: 1, lng: 2 });
    expect(c.dirty).toBe(true);
    expect(c.get("a")).toEqual({ lat: 1, lng: 2 });
  });

  test("setting an identical entry is a no-op (keeps the file stable)", () => {
    const c = new GeoCache({ a: { lat: 1, lng: 2 } });
    expect(c.dirty).toBe(false);
    c.set("a", { lat: 1, lng: 2 });
    expect(c.dirty).toBe(false);
  });

  test("a changed coordinate updates the entry and marks dirty", () => {
    const c = new GeoCache({ a: { lat: 1, lng: 2 } });
    c.set("a", { lat: 9, lng: 9 });
    expect(c.get("a")).toEqual({ lat: 9, lng: 9 });
    expect(c.dirty).toBe(true);
  });

  test("toJSON keeps every loaded key (never drops one) and sorts them", () => {
    const c = new GeoCache({ b: { lat: 2, lng: 2 }, a: { lat: 1, lng: 1 } });
    c.set("c", { lat: 3, lng: 3 });
    expect(Object.keys(c.toJSON())).toEqual(["a", "b", "c"]); // b and a survive, order sorted
  });

  test("save round-trips through the file and only writes when dirty", async () => {
    const path = `/tmp/geocache-test-${crypto.randomUUID()}.json`;
    const c = new GeoCache({ a: { lat: 1, lng: 2 } });
    expect(await c.save(path)).toBe(false); // nothing changed -> not written
    c.set("b", { lat: 3, lng: 4 });
    expect(await c.save(path)).toBe(true);
    const reloaded = await GeoCache.load(path);
    expect(reloaded.get("a")).toEqual({ lat: 1, lng: 2 });
    expect(reloaded.get("b")).toEqual({ lat: 3, lng: 4 });
  });

  test("load of a missing file yields an empty but usable cache", async () => {
    const c = await GeoCache.load(`/tmp/does-not-exist-${crypto.randomUUID()}.json`);
    expect(c.size).toBe(0);
  });
});

describe("Geocoder · cache-first (no network for a known address)", () => {
  test("a cached address is returned without any fetch", async () => {
    globalThis.fetch = (() => {
      throw new Error("Nominatim must not be called for a cached address");
    }) as unknown as typeof fetch;
    const cache = new GeoCache({ "cantianstr. 24, 10437 berlin": { lat: 52.5435005, lng: 13.4078817 } });
    const geo = new Geocoder("ua", 0, cache);
    expect(await geo.geocode("Cantianstr. 24, 10437 Berlin")).toEqual({ lat: 52.5435005, lng: 13.4078817 });
  });

  test("a newly geocoded address is written into the shared cache", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify([{ lat: "52.5", lon: "13.4" }]), {
        status: 200,
        headers: { "content-type": "application/json" },
      })) as unknown as typeof fetch;
    const cache = new GeoCache();
    const geo = new Geocoder("ua", 0, cache);
    expect(await geo.geocode("Somewhere New 1, 10115 Berlin")).toEqual({ lat: 52.5, lng: 13.4 });
    expect(cache.get("somewhere new 1, 10115 berlin")).toEqual({ lat: 52.5, lng: 13.4 });
    expect(cache.dirty).toBe(true);
  });
});
