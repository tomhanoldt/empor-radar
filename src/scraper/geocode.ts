// Adresse -> Koordinaten via OpenStreetMap Nominatim (offen, kostenlos). Läuft zur SCRAPE-Zeit;
// die Koordinaten werden fertig ins Artefakt eingebettet (das ausgelieferte Artefakt fetcht nie).
// Nominatim-Policy: max. 1 Anfrage/s, identifizierender User-Agent, Ergebnisse cachen.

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

  /** Gecachtes Geocoding einer Freitext-Adresse; null bei leerer Adresse/keinem Treffer/Fehler. */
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
    await sleep(Math.max(1, this.delaySeconds)); // höflich: mindestens 1 s zwischen Anfragen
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
