// Der Marker-Block in template.html, zwischen den die generierten Ligen injiziert werden.
// Eine Quelle für inject.ts (Ersetzen) und main.ts (Regressions-Guard).

export const LEAGUES_MARKER = {
  start: "// >>> AUTO:leagues",
  end: "// <<< AUTO:leagues",
} as const;

// Geteilter Vereinswappen-Pool (SCRAPED_LOGOS): eine data:-URI je clubSlug, über alle Ligen
// geteilt – so doppeln Clubs in mehreren Ligen ihre base64-Logos nicht.
export const LOGOS_MARKER = {
  start: "// >>> AUTO:logos",
  end: "// <<< AUTO:logos",
} as const;

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matcht den kompletten Marker-Block inklusive der Marker selbst. */
export const leaguesBlockRe = (): RegExp =>
  new RegExp(`${esc(LEAGUES_MARKER.start)}[\\s\\S]*?${esc(LEAGUES_MARKER.end)}`);

/** Matcht den Inhalt ZWISCHEN den Markern (Gruppe 1) – für den JSON-Guard. */
export const leaguesInnerRe = (): RegExp =>
  new RegExp(`${esc(LEAGUES_MARKER.start)}\\n([\\s\\S]*?)\\n\\s*${esc(LEAGUES_MARKER.end)}`);

/** Matcht den kompletten AUTO:logos-Block inklusive der Marker selbst. */
export const logosBlockRe = (): RegExp =>
  new RegExp(`${esc(LOGOS_MARKER.start)}[\\s\\S]*?${esc(LOGOS_MARKER.end)}`);
