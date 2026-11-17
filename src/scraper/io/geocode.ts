// Address -> coordinates via OpenStreetMap Nominatim (open, free). Runs at SCRAPE time; the
// coordinates are embedded into the artifact (the shipped artifact never fetches).
// Nominatim policy: at most 1 request/s, cache results. We send the configured (browser-like)
// User-Agent, the same one used for the fussball.de/fupa requests.

import { getJson, sleep } from "./http.ts";

export interface Geo {
  lat: number;
  lng: number;
}

const NOMINATIM = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=";

export class Geocoder {
  private cache = new Map<string, Promise<Geo | null>>();

  constructor(
    private readonly ua: string,
    private readonly delaySeconds: number,
  ) {}

  /**
   * Cached geocoding of a free-text address. Returns null only for an empty address or a genuine
   * "no such place" (Nominatim answered but had no match). A network/HTTP error (e.g. a 429
   * rate-limit or an outage) is THROWN, not swallowed: swallowing it used to return null for every
   * address and silently wipe every venue from the output. The caller should let that abort the run.
   */
  geocode(address: string): Promise<Geo | null> {
    const key = address.trim().toLowerCase();
    if (!key) return Promise.resolve(null);
    let p = this.cache.get(key);
    if (!p) {
      p = this.lookup(address);
      this.cache.set(key, p);
    }
    return p;
  }

  private async lookup(address: string): Promise<Geo | null> {
    await sleep(Math.max(1, this.delaySeconds)); // polite: at least 1 s between requests
    let r: Array<{ lat: string; lon: string }>;
    try {
      r = await getJson<Array<{ lat: string; lon: string }>>(NOMINATIM + encodeURIComponent(address), this.ua);
    } catch (cause) {
      // Network / HTTP failure (429 rate-limit, 5xx, DNS, …). NOT "address unknown" - fail loud so
      // the scrape aborts instead of emitting a venue-less map.
      throw new Error(`geocode request failed for ${JSON.stringify(address)}: ${(cause as Error).message}`, {
        cause,
      });
    }
    const first = r[0];
    if (!first) return null; // Nominatim answered but has no match -> genuinely unknown (rare)
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new Error(`geocode returned malformed coordinates for ${JSON.stringify(address)}: ${JSON.stringify(first)}`);
    }
    return { lat, lng };
  }
}
