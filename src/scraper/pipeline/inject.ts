// Injects the generated leagues as a JSON array into the AUTO:leagues marker in template.html.
// (Alternative later: write a data.json once the app loads self-hosted.)

import type { LeagueData, TeamKey } from "../types.ts";
import { LEAGUES_MARKER, LOGOS_MARKER, leaguesBlockRe, leaguesInnerRe, logosBlockRe } from "./markers.ts";

export function injectLeagues(template: string, leagues: LeagueData[]): string {
  const re = leaguesBlockRe();
  if (!re.test(template)) throw new Error("AUTO:leagues marker not found in template.html.");
  const blob = JSON.stringify(leagues, null, 1);
  const inner = `${blob.slice(1, -1)}\n`; // without the outer [ ]
  return template.replace(re, () => `${LEAGUES_MARKER.start}\n${inner}    ${LEAGUES_MARKER.end}`);
}

/**
 * Injects the shared crest pool (one data: URI per clubSlug) into the AUTO:logos marker.
 * Lives as `const SCRAPED_LOGOS = { … }` outside the leagues so clubs in several leagues carry
 * their base64 crest only ONCE in the artifact. Stable (sorted) order for clean diffs.
 */
export function injectLogos(template: string, logos: Record<TeamKey, string>): string {
  const re = logosBlockRe();
  if (!re.test(template)) throw new Error("AUTO:logos marker not found in template.html.");
  const sorted: Record<TeamKey, string> = {};
  for (const k of Object.keys(logos).sort()) sorted[k] = logos[k]!;
  const blob = JSON.stringify(sorted, null, 1);
  const inner = blob === "{}" ? "" : `${blob.slice(1, -1)}\n`; // without the outer { }
  return template.replace(re, () => `${LOGOS_MARKER.start}\n${inner}  ${LOGOS_MARKER.end}`);
}

/**
 * Regression guard: throws if the injected AUTO:leagues block is missing/empty or is not a valid
 * JSON array. This way a broken template.html is never written.
 */
export function assertInjectedValid(patched: string): void {
  const m = patched.match(leaguesInnerRe());
  if (!m || !m[1] || !m[1].includes('"ready"')) throw new Error("leagues block missing or empty");
  try {
    JSON.parse(`[${m[1].trim().replace(/,\s*$/, "")}]`);
  } catch (e) {
    throw new Error(`leagues block is not valid JSON: ${(e as Error).message}`);
  }
}
