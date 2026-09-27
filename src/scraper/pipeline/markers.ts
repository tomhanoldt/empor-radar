// The marker block in template.html between which the generated leagues are injected.
// Single source for inject.ts (replacing) and main.ts (regression guard).

export const LEAGUES_MARKER = {
  start: "// >>> AUTO:leagues",
  end: "// <<< AUTO:leagues",
} as const;

// Shared club-crest pool (SCRAPED_LOGOS): one data: URI per clubSlug, shared across all leagues,
// so clubs in several leagues don't duplicate their base64 crests.
export const LOGOS_MARKER = {
  start: "// >>> AUTO:logos",
  end: "// <<< AUTO:logos",
} as const;

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches the whole marker block including the markers themselves. */
export const leaguesBlockRe = (): RegExp =>
  new RegExp(`${esc(LEAGUES_MARKER.start)}[\\s\\S]*?${esc(LEAGUES_MARKER.end)}`);

/** Matches the content BETWEEN the markers (group 1) - for the JSON guard. */
export const leaguesInnerRe = (): RegExp =>
  new RegExp(`${esc(LEAGUES_MARKER.start)}\\n([\\s\\S]*?)\\n\\s*${esc(LEAGUES_MARKER.end)}`);

/** Matches the whole AUTO:logos block including the markers themselves. */
export const logosBlockRe = (): RegExp =>
  new RegExp(`${esc(LOGOS_MARKER.start)}[\\s\\S]*?${esc(LOGOS_MARKER.end)}`);
