import { test, expect, describe, afterEach } from "bun:test";
import { Geocoder } from "./geocode.ts";

// Regression: a Nominatim rate-limit (HTTP 429) or outage must NOT be swallowed into `null` - that
// used to return null for every address and silently wipe every venue from the scrape. It has to
// throw so the run aborts and the last good data.json is kept. A genuine "no match" ([]) stays null.

const realFetch = globalThis.fetch;
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("Geocoder · errors are not silently swallowed", () => {
  test("throws on an HTTP error (429 rate-limit) instead of returning null", async () => {
    globalThis.fetch = (async () => new Response("Too Many Requests", { status: 429 })) as unknown as typeof fetch;
    const geo = new Geocoder("ua", 0);
    await expect(geo.geocode("Cantianstr. 24, 10437 Berlin")).rejects.toThrow(/geocode request failed/);
  });

  test("returns null when Nominatim answers with no match (genuine unknown address)", async () => {
    globalThis.fetch = (async () => jsonResponse([])) as unknown as typeof fetch;
    const geo = new Geocoder("ua", 0);
    expect(await geo.geocode("a place that does not exist")).toBeNull();
  });

  test("returns coordinates on a hit", async () => {
    globalThis.fetch = (async () => jsonResponse([{ lat: "52.5435005", lon: "13.4078817" }])) as unknown as typeof fetch;
    const geo = new Geocoder("ua", 0);
    expect(await geo.geocode("Cantianstr. 24, 10437 Berlin")).toEqual({ lat: 52.5435005, lng: 13.4078817 });
  });

  test("empty address short-circuits to null without a request", async () => {
    globalThis.fetch = (() => {
      throw new Error("must not be called for an empty address");
    }) as unknown as typeof fetch;
    const geo = new Geocoder("ua", 0);
    expect(await geo.geocode("   ")).toBeNull();
  });
});
