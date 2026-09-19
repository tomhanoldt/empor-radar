// Der Marker-Block in template.html, zwischen den die generierten Ligen injiziert werden.
// Eine Quelle für inject.ts (Ersetzen) und main.ts (Regressions-Guard).

export const LEAGUES_MARKER = {
  start: "// >>> AUTO:leagues",
  end: "// <<< AUTO:leagues",
} as const;

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matcht den kompletten Marker-Block inklusive der Marker selbst. */
export const leaguesBlockRe = (): RegExp =>
  new RegExp(`${esc(LEAGUES_MARKER.start)}[\\s\\S]*?${esc(LEAGUES_MARKER.end)}`);

/** Matcht den Inhalt ZWISCHEN den Markern (Gruppe 1) – für den JSON-Guard. */
export const leaguesInnerRe = (): RegExp =>
  new RegExp(`${esc(LEAGUES_MARKER.start)}\\n([\\s\\S]*?)\\n\\s*${esc(LEAGUES_MARKER.end)}`);
