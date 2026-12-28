// "Heimspiele": last week's and the upcoming matches of all club teams at the home ground (config.homeGround),
// written to the top-level `homeGames` of public/data.json.

import type { HomeGame, HomeGames } from "../../../schema/data-contract.ts";
import type { ClubGame } from "../adapters/clubplan.ts";
import type { ScraperConfig } from "../types.ts";

/**
 * Days to scrape ahead. The app shows the next 14 days, counted from the moment it is opened, and
 * the scheduled scrape only runs twice a week - so there has to be enough data for a page opened days
 * later, even if a run or two fails.
 */
export const LOOKAHEAD_DAYS = 28;

/** Days to scrape back: the app lists the results of the last 7 days. */
export const LOOKBACK_DAYS = 7;

/** Today in Berlin (YYYY-MM-DD) plus `days`. */
export function berlinDate(now: Date, days = 0): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Address comparison key: "Cantianstr. 24" equals "Cantianstraße 24". */
const addressKey = (s: string): string =>
  s.toLowerCase().replace(/stra(ße|sse)|str\.?/g, "strasse").replace(/[^a-z0-9äöüß]/g, "");

/** "Kunstrasenplatz, … KR1, …" -> "Kunstrasen 1", "Rasenplatz, … NR2, …" -> "Rasen 2". */
export function pitchLabel(venue: string): string | undefined {
  const type = venue.match(/^(Kunstrasen|Rasen)(?:platz)?\b/i)?.[1];
  const no = venue.match(/\b[KN]R(\d+)\b/)?.[1];
  return type ? `${type}${no ? ` ${no}` : ""}` : undefined;
}

/** "Landesfreundschaftsspiele" / "Kreisfreundschaftsspiele" -> "Freundschaftsspiel". */
const compLabel = (comp: string): string => (/freundschaft/i.test(comp) ? "Freundschaftsspiel" : comp);

/** Pure: keeps the matches at the home ground, sorted by kickoff. The ground is recognised by its
 *  address, because the name in the plan carries a changing pitch code. */
export function selectHomeGames(games: ClubGame[], groundAddress: string): HomeGame[] {
  const ground = addressKey(groundAddress);
  return games
    .filter((g) => addressKey(g.venue).includes(ground))
    .map((g) => {
      const out: HomeGame = { date: g.date, time: g.time, ageClass: g.ageClass, comp: compLabel(g.comp), home: g.home, away: g.away };
      const pitch = pitchLabel(g.venue);
      if (pitch) out.pitch = pitch;
      if (g.url) out.url = g.url;
      if (g.score) out.score = g.score;
      if (g.scoreNote) out.scoreNote = g.scoreNote;
      return out;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.home.localeCompare(b.home));
}

/**
 * Builds `homeGames`. If the source fails, the `previous` block is kept (with its own, older
 * `updated`), so a broken club plan neither blocks the league update nor empties the view.
 */
export async function buildHomeGames(
  cfg: ScraperConfig,
  fetchPlan: (cfg: ScraperConfig, from: string, to: string) => Promise<ClubGame[]>,
  previous: HomeGames | undefined,
  now: Date = new Date(),
): Promise<HomeGames | undefined> {
  try {
    const plan = await fetchPlan(cfg, berlinDate(now, -LOOKBACK_DAYS), berlinDate(now, LOOKAHEAD_DAYS));
    const games = selectHomeGames(plan, cfg.homeGround.address);
    console.log(`· home games: ${games.length} at the home ground (${plan.length} club matches from -${LOOKBACK_DAYS} to +${LOOKAHEAD_DAYS} days)`);
    return { updated: now.toISOString(), venue: { ...cfg.homeGround }, games };
  } catch (e) {
    console.warn(`  ! home games failed, keeping the previous ones: ${(e as Error).message}`);
    return previous;
  }
}
