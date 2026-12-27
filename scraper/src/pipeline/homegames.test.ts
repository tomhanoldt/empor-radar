import { describe, expect, test } from "bun:test";
import type { HomeGames } from "../../../schema/data-contract.ts";
import type { ClubGame } from "../adapters/clubplan.ts";
import type { ScraperConfig } from "../types.ts";
import { berlinDate, buildHomeGames, pitchLabel, selectHomeGames } from "./homegames.ts";

const KR1 = "Kunstrasenplatz, Friedr-Ludwig-Jahn-Spp KR1, Cantianstr. 24, 10437 Berlin";
const game = (over: Partial<ClubGame> = {}): ClubGame => ({
  date: "2027-01-16", time: "14:00", ageClass: "Herren", comp: "Verbandsliga",
  home: "SV Empor Berlin", away: "Gast", venue: KR1, url: "https://www.fussball.de/spiel/-/spiel/1", ...over,
});
const homeGround = { name: "Friedrich-Ludwig-Jahn-Sportpark", address: "Cantianstraße 24, 10437 Berlin" };
const cfg = { homeGround } as ScraperConfig;

describe("selectHomeGames", () => {
  test("keeps only matches at the ground, whatever the pitch and the spelling of the street", () => {
    const games = [
      game({ home: "NR2", venue: "Rasenplatz, Friedr-Ludwig-Jahn-Spp NR2, Cantianstr. 24, 10437 Berlin" }),
      game({ home: "other", venue: "Kunstrasenplatz, Jahn-Sportplatz, Berliner Straße 18, 15566 Schöneiche" }),
      game({ home: "none", venue: "" }),
      game({ home: "KR1" }),
    ];
    expect(selectHomeGames(games, homeGround.address).map((g) => [g.home, g.pitch])).toEqual([
      ["KR1", "Kunstrasen 1"],
      ["NR2", "Rasen 2"],
    ]);
  });

  test("sorts by kickoff, shortens friendlies and omits an empty url", () => {
    const out = selectHomeGames(
      [game({ time: "16:00" }), game({ time: "11:30", comp: "Landesfreundschaftsspiele", url: "" })],
      homeGround.address,
    );
    expect(out.map((g) => g.time)).toEqual(["11:30", "16:00"]);
    expect(out[0]?.comp).toBe("Freundschaftsspiel");
    expect(out[0]).not.toHaveProperty("url");
  });
});

test("pitchLabel is undefined for an unknown venue format", () => {
  expect(pitchLabel("Sporthalle, Irgendwo")).toBeUndefined();
});

test("berlinDate uses the Berlin calendar day and crosses month ends", () => {
  expect(berlinDate(new Date("2026-12-27T23:30:00Z"))).toBe("2026-12-28");
  expect(berlinDate(new Date("2026-12-27T12:00:00Z"), 28)).toBe("2027-01-24");
});

describe("buildHomeGames", () => {
  const now = new Date("2026-12-27T12:00:00Z");
  const previous: HomeGames = { updated: "2026-12-20T12:00:00.000Z", venue: homeGround, games: [] };

  test("asks for today + 28 days and stamps the block", async () => {
    const asked: string[] = [];
    const out = await buildHomeGames(cfg, async (_, from, to) => { asked.push(from, to); return [game()]; }, previous, now);
    expect(asked).toEqual(["2026-12-27", "2027-01-24"]);
    expect(out?.updated).toBe("2026-12-27T12:00:00.000Z");
    expect(out?.games).toHaveLength(1);
  });

  test("keeps the previous block, with its old timestamp, when the source fails", async () => {
    const fail = async (): Promise<ClubGame[]> => { throw new Error("boom"); };
    expect(await buildHomeGames(cfg, fail, previous, now)).toBe(previous);
    expect(await buildHomeGames(cfg, fail, undefined, now)).toBeUndefined();
  });
});
