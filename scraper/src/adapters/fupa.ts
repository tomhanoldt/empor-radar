// fupa adapter: team identity (names/short/crests/links) + a results/fixtures fallback.
// Source: the public fupa.net API (clean JSON, goals NOT font-obfuscated). Labels and venues no
// longer come from here - they are read from fussball.de (matchplan header + per-match details).

import type {
  StructureAdapter,
  RawGame,
  RawTeam,
  ScraperConfig,
  TeamKey,
} from "../types.ts";
import { getJson, getBytes } from "../io/http.ts";

interface FupaSide {
  clubSlug?: string;
  name?: { full?: string; short?: string };
  image?: { path?: string };
  linkUrl?: string;
}
interface FupaMatch {
  id?: string;
  homeTeam?: FupaSide;
  awayTeam?: FupaSide;
  section?: string; // "POST" = played, "PRE" = scheduled
  homeGoal?: number | null;
  awayGoal?: number | null;
  kickoff?: string; // ISO
}
// -------------------------------------------------- pure helpers (testable) -------

/** fupa club slug -> internal key; our club -> emporKey. */
export function resolveTeamKey(clubSlug: string | undefined, emporClubSlug: string, emporKey: string): TeamKey {
  const slug = clubSlug ?? "";
  return slug === emporClubSlug ? emporKey : slug;
}

/**
 * fupa match fields -> RawGame. `played` = section "POST" with both goals set; date/time from the
 * ISO kickoff. null if a team key is missing. Pure - testable without the API.
 */
export function toRawGame(
  home: TeamKey,
  away: TeamKey,
  section: string | undefined,
  homeGoal: number | null | undefined,
  awayGoal: number | null | undefined,
  kickoff: string | undefined,
): RawGame | null {
  if (!home || !away) return null;
  const played = section === "POST" && homeGoal != null && awayGoal != null;
  const k = kickoff ?? "";
  return {
    date: k.slice(0, 10),
    time: k.slice(11, 16),
    home,
    away,
    homeGoals: played ? Number(homeGoal) : null,
    awayGoals: played ? Number(awayGoal) : null,
    played,
  };
}

export class FupaAdapter implements StructureAdapter {
  private cache = new Map<string, Promise<FupaMatch[]>>();

  constructor(private readonly cfg: ScraperConfig) {}

  private keyOf(side: FupaSide | undefined): TeamKey {
    return resolveTeamKey(side?.clubSlug, this.cfg.emporClubSlug, this.cfg.emporKey);
  }

  /** One fetch per competition, shared between fetchGames/fetchTeams/fetchVenueMap. */
  private matches(slug: string): Promise<FupaMatch[]> {
    let p = this.cache.get(slug);
    if (!p) {
      const url = this.cfg.apiBase + this.cfg.matchesPath.replace("{slug}", slug);
      p = getJson<FupaMatch[]>(url, this.cfg.browserUserAgent);
      this.cache.set(slug, p);
    }
    return p;
  }

  async fetchGames(slug: string): Promise<RawGame[]> {
    const ms = await this.matches(slug);
    const out: RawGame[] = [];
    for (const m of ms) {
      const g = toRawGame(this.keyOf(m.homeTeam), this.keyOf(m.awayTeam), m.section, m.homeGoal, m.awayGoal, m.kickoff);
      if (g) out.push(g);
    }
    return out;
  }

  async fetchTeams(slug: string): Promise<RawTeam[]> {
    const ms = await this.matches(slug);
    const seen = new Map<TeamKey, RawTeam>();
    for (const m of ms) {
      for (const side of [m.homeTeam, m.awayTeam]) {
        const key = this.keyOf(side);
        if (!side?.clubSlug || seen.has(key)) continue;
        let link = side.linkUrl ?? "";
        if (link && !link.startsWith("http")) link = `https://www.fupa.net${link}`;
        seen.set(key, {
          key,
          name: side.name?.full ?? key,
          short: (side.name?.short ?? key.slice(0, 3)).toUpperCase(),
          logoBase: (side.image?.path ?? "").replace(/\/+$/, ""),
          link,
        });
      }
    }
    return [...seen.values()];
  }

  /** Club crest as raw PNG bytes (fupa image). null on error/missing path. */
  async fetchLogoBytes(logoBase: string): Promise<Uint8Array | null> {
    if (!logoBase) return null;
    try {
      return await getBytes(`${logoBase}/${this.cfg.logoSize}.png`, this.cfg.browserUserAgent);
    } catch {
      return null;
    }
  }
}
