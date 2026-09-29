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

  /** Cached geocoding of a free-text address; null on empty address / no hit / error. */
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
    try {
      const r = await getJson<Array<{ lat: string; lon: string }>>(NOMINATIM + encodeURIComponent(address), this.ua);
      const first = r[0];
      if (!first) return null;
      const lat = Number(first.lat);
      const lng = Number(first.lon);
      return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
    } catch {
      return null;
    }
  }
}
