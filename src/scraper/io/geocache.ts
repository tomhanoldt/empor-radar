// Persistent address -> coordinates cache, kept in its own JSON file and committed. The scrape is
// cache-first: a known address is served from here and never re-fetched, so a Nominatim outage or
// rate-limit (HTTP 429) can neither block an update nor wipe the map - only a brand-new venue needs
// the network. The file is additive: entries are added or updated, NEVER deleted, so a pitch that
// drops out of one scrape keeps its coordinates. Keys are the geocoder's normalized address
// (trimmed, lower-cased).

import type { Geo } from "./geocode.ts";

export class GeoCache {
  private readonly map = new Map<string, Geo>();
  private changed = 0;

  constructor(entries: Record<string, Geo> = {}) {
    for (const [k, v] of Object.entries(entries)) this.map.set(k, v);
  }

  /** Load the cache file; a missing or unreadable file starts an empty (but valid) cache. */
  static async load(path: string): Promise<GeoCache> {
    try {
      const raw = JSON.parse(await Bun.file(path).text()) as Record<string, Geo>;
      return new GeoCache(raw);
    } catch {
      return new GeoCache();
    }
  }

  get(key: string): Geo | undefined {
    return this.map.get(key);
  }

  /** Add or update an entry. Updating with identical coordinates is a no-op (keeps the file stable). */
  set(key: string, geo: Geo): void {
    const prev = this.map.get(key);
    if (prev && prev.lat === geo.lat && prev.lng === geo.lng) return;
    this.map.set(key, geo);
    this.changed++;
  }

  /** True if any entry was added or changed since load (nothing is ever removed). */
  get dirty(): boolean {
    return this.changed > 0;
  }

  get size(): number {
    return this.map.size;
  }

  /** Stable, key-sorted object for a clean git diff. Never drops a loaded key. */
  toJSON(): Record<string, Geo> {
    const out: Record<string, Geo> = {};
    for (const k of [...this.map.keys()].sort()) out[k] = this.map.get(k) as Geo;
    return out;
  }

  /** Write the cache back, but only when something changed - never deletes the file's old entries. */
  async save(path: string): Promise<boolean> {
    if (!this.dirty) return false;
    await Bun.write(path, `${JSON.stringify(this.toJSON(), null, 2)}\n`);
    this.changed = 0;
    return true;
  }
}
