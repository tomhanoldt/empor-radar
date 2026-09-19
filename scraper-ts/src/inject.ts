// Injiziert die generierten Ligen als JSON-Array in den Marker AUTO:leagues in template.html.
// (Später alternativ: als data.json schreiben, wenn die App self-hosted lädt.)

import type { LeagueData } from "./types.ts";

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function injectLeagues(template: string, leagues: LeagueData[]): string {
  const start = "// >>> AUTO:leagues";
  const end = "// <<< AUTO:leagues";
  const re = new RegExp(`${escapeRe(start)}[\\s\\S]*?${escapeRe(end)}`);
  if (!re.test(template)) throw new Error("Marker AUTO:leagues nicht in template.html gefunden.");
  const blob = JSON.stringify(leagues, null, 1);
  const inner = blob.slice(1, -1) + "\n"; // ohne die äußeren [ ]
  return template.replace(re, () => `${start}\n${inner}    ${end}`);
}
