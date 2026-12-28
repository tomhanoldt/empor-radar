// fussball.de club match plan: every match of EVERY team of the club in one response, venue included.
// It backs the "Heimspiele" view. New teams show up on their own - only the club id is configured,
// never the individual team ids. Scores are font-obfuscated here too (one font per response).

import type { ScraperConfig } from "../types.ts";
import { FontDecoder } from "../io/fontdecode.ts";
import { getText } from "../io/http.ts";
import { parseScore, spielUrl } from "./fussball.ts";

/** One row of the club match plan (any team, any venue). */
export interface ClubGame {
  date: string; // YYYY-MM-DD
  time: string; // "HH:MM" or "" (kickoff not set yet)
  ageClass: string; // "Herren", "C-Juniorinnen", "Herren Ü40", …
  comp: string; // "Landesliga", "Berlin-Pokal", …
  home: string;
  away: string | null; // null = children's festival (a group event without a single opponent)
  venue: string; // raw "<pitch type>, <ground> <pitch code>, <street>, <zip city>"; "" if none is set
  url: string; // "" if the row has no detail page
  scoreCell: string; // still font-obfuscated, tags removed; "" for a festival
  score?: [number, number]; // set by fetchClubMatchplan
  scoreNote?: string; // "n. E.", "n. V.", "gewertet"
}

/** Decodes the entities the widget uses in text; zero-width spaces (&#8203;) are dropped. */
const text = (html: string): string =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number.parseInt(d, 10)))
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\u200b/g, "")
    .replace(/\s+/g, " ")
    .trim();

const FESTIVAL = /\s+-\s+Kinderfestival$/i;

/**
 * Pure: all matches that actually take place. Dropped are byes ("spielfrei", only one club), called
 * off matches ("Absetzung") and the pointer row a moved match leaves at its OLD date (its score cell
 * holds the new date) - the moved match has its own row at the new date.
 *
 * Throws when the response is not a match plan or none of its rows can be read. fussball.de answers
 * an unknown club id with HTTP 200 and an empty body, which must not pass as "no matches".
 */
export function parseClubMatchplan(html: string): ClubGame[] {
  if (!html.includes("club-matchplan-table")) throw new Error("club match plan: unexpected response (wrong club id?)");
  if (html.includes("load-more-button")) throw new Error("club match plan: response is truncated");

  const blocks = html.split(/(?=<tr[^>]*\brow-headline\b)/).slice(1);
  const games: ClubGame[] = [];
  let read = 0;
  for (const block of blocks) {
    const headline = text(block.match(/<td[^>]*>([\s\S]*?)<\/td>/)?.[1] ?? "");
    const h = headline.match(/(\d{2})\.(\d{2})\.(\d{4}) -\s*(\d{2}:\d{2})?\s*Uhr \| ([^|]+?) \| (.+)$/);
    if (!h) continue;
    read++;

    const [home, away] = [...block.matchAll(/class="club-name">([\s\S]*?)<\/div>/g)].map((m) => text(m[1] ?? ""));
    if (!home || !away) continue; // spielfrei
    const scoreCell = block.match(/class="column-score">([\s\S]*?)<\/td>/)?.[1] ?? "";
    const info = text(scoreCell.match(/class="info-text">([\s\S]*?)<\/span>/)?.[1] ?? "");
    if (/absetzung|\d{2}\.\d{2}\.\d{4}/i.test(info)) continue; // called off / moved away

    const festival = FESTIVAL.test(home);
    const spielId = block.match(/\/-\/spiel\/([0-9A-Z]+)/)?.[1];
    const detail = block.match(/class="column-detail">\s*<a href="(https:\/\/www\.fussball\.de\/[^"]+)"/)?.[1];
    games.push({
      date: `${h[3]}-${h[2]}-${h[1]}`,
      time: h[4] ?? "",
      ageClass: h[5]!,
      comp: h[6]!,
      home: home.replace(FESTIVAL, ""),
      away: festival ? null : away,
      venue: text(block.match(/\brow-venue\b[\s\S]*?<td colspan[^>]*>([\s\S]*?)<\/td>/)?.[1] ?? ""),
      url: spielId ? spielUrl(spielId) : (detail ?? ""),
      scoreCell: festival ? "" : scoreCell.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim(),
    });
  }
  if (blocks.length > 0 && read === 0) throw new Error("club match plan: no row could be read (markup changed?)");
  return games;
}

/** Suffixes of a score cell. W/U/V mark a result set by the association instead of played out. */
const SCORE_NOTE: Record<string, string> = { nE: "n. E.", nV: "n. V.", W: "gewertet", U: "gewertet", V: "gewertet" };

/** Pure: a decoded score cell ("3:1", "5:4 nE", "0:6 W"). Anything else, such as the digit-less ":" of
 *  an open match or an unknown suffix, is no score. */
export function readScoreCell(decoded: string): Pick<ClubGame, "score" | "scoreNote"> {
  const m = decoded.trim().match(/^(\d+\s*:\s*\d+)\s*([A-Za-z]+)?$/);
  const score = parseScore(m?.[1] ?? "");
  if (!score) return {};
  if (!m?.[2]) return { score };
  const scoreNote = SCORE_NOTE[m[2]];
  return scoreNote ? { score, scoreNote } : {};
}

/** Adds the decoded scores. A font that cannot be loaded only costs the scores, not the matches. */
async function withScores(games: ClubGame[], html: string, dec: FontDecoder): Promise<ClubGame[]> {
  const font = html.match(/data-obfuscation="([^"]+)"/)?.[1];
  if (!font) return games;
  try {
    return await Promise.all(games.map(async (g) => ({ ...g, ...readScoreCell(await dec.decode(font, g.scoreCell)) })));
  } catch (e) {
    console.warn(`  ! club match plan: scores not decoded: ${(e as Error).message}`);
    return games;
  }
}

/** "2026-12-27" -> "27.12.2026" (the date format of the endpoint). */
const deDate = (iso: string): string => iso.split("-").reverse().join(".");

/** Fetches the club match plan for a date range (YYYY-MM-DD, both ends included). */
export async function fetchClubMatchplan(cfg: ScraperConfig, from: string, to: string): Promise<ClubGame[]> {
  const url = cfg.fussballClubMatchplan
    .replace("{id}", cfg.fussballClubId)
    .replace("{von}", deDate(from))
    .replace("{bis}", deDate(to));
  const html = await getText(url, cfg.browserUserAgent, { "X-Requested-With": "XMLHttpRequest" });
  return withScores(parseClubMatchplan(html), html, new FontDecoder(cfg.browserUserAgent));
}
