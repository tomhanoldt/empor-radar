// Injiziert die generierten Ligen als JSON-Array in den Marker AUTO:leagues in template.html.
// (Später alternativ: als data.json schreiben, wenn die App self-hosted lädt.)

import type { LeagueData } from "./types.ts";
import { LEAGUES_MARKER, leaguesBlockRe } from "./markers.ts";

export function injectLeagues(template: string, leagues: LeagueData[]): string {
  const re = leaguesBlockRe();
  if (!re.test(template)) throw new Error("Marker AUTO:leagues nicht in template.html gefunden.");
  const blob = JSON.stringify(leagues, null, 1);
  const inner = blob.slice(1, -1) + "\n"; // ohne die äußeren [ ]
  return template.replace(re, () => `${LEAGUES_MARKER.start}\n${inner}    ${LEAGUES_MARKER.end}`);
}
