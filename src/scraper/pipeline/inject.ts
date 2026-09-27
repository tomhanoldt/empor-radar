// Injiziert die generierten Ligen als JSON-Array in den Marker AUTO:leagues in template.html.
// (Später alternativ: als data.json schreiben, wenn die App self-hosted lädt.)

import type { LeagueData, TeamKey } from "../types.ts";
import { LEAGUES_MARKER, LOGOS_MARKER, leaguesBlockRe, leaguesInnerRe, logosBlockRe } from "./markers.ts";

export function injectLeagues(template: string, leagues: LeagueData[]): string {
  const re = leaguesBlockRe();
  if (!re.test(template)) throw new Error("Marker AUTO:leagues nicht in template.html gefunden.");
  const blob = JSON.stringify(leagues, null, 1);
  const inner = `${blob.slice(1, -1)}\n`; // ohne die äußeren [ ]
  return template.replace(re, () => `${LEAGUES_MARKER.start}\n${inner}    ${LEAGUES_MARKER.end}`);
}

/**
 * Injiziert den geteilten Wappen-Pool (eine data:-URI je clubSlug) in den Marker AUTO:logos.
 * Steht als `const SCRAPED_LOGOS = { … }` außerhalb der Ligen, damit Clubs in mehreren Ligen
 * ihr base64-Logo nur EINMAL im Artefakt tragen. Reihenfolge stabil (sortiert) für saubere Diffs.
 */
export function injectLogos(template: string, logos: Record<TeamKey, string>): string {
  const re = logosBlockRe();
  if (!re.test(template)) throw new Error("Marker AUTO:logos nicht in template.html gefunden.");
  const sorted: Record<TeamKey, string> = {};
  for (const k of Object.keys(logos).sort()) sorted[k] = logos[k]!;
  const blob = JSON.stringify(sorted, null, 1);
  const inner = blob === "{}" ? "" : `${blob.slice(1, -1)}\n`; // ohne die äußeren { }
  return template.replace(re, () => `${LOGOS_MARKER.start}\n${inner}  ${LOGOS_MARKER.end}`);
}

/**
 * Regressions-Guard: wirft, wenn der injizierte AUTO:leagues-Block fehlt/leer ist oder kein
 * valides JSON-Array bildet. So wird nie ein kaputtes template.html geschrieben.
 */
export function assertInjectedValid(patched: string): void {
  const m = patched.match(leaguesInnerRe());
  if (!m || !m[1] || !m[1].includes('"ready"')) throw new Error("leagues-Block fehlt oder ist leer");
  try {
    JSON.parse(`[${m[1].trim().replace(/,\s*$/, "")}]`);
  } catch (e) {
    throw new Error(`leagues-Block ist kein valides JSON: ${(e as Error).message}`);
  }
}
