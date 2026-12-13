import { test, expect, describe } from "bun:test";
import { deriveLabels, matchKeyByName, dedupLegs, isRueck, splitLeagueGames, crossCheckTable, type KeyedGame } from "./generate.ts";
import type { TeamKey, RawLeagueGame, ResultGame, Match, Team, OfficialStanding } from "../types.ts";

describe("deriveLabels", () => {
  test("derives leagueLabel + kicker from a competition name", () => {
    const r = deriveLabels({ name: "D-Juniorinnen Landesliga St. 1 Hinrunde", region: "Berlin" });
    expect(r.leagueLabel).toBe("Landesliga");
    expect(r.kicker).toBe("D-Juniorinnen · Landesliga Berlin · Staffel 1");
  });
  test("handles Bezirksliga and no region", () => {
    const r = deriveLabels({ name: "D-Juniorinnen Bezirksliga St. 1", region: "" });
    expect(r.leagueLabel).toBe("Bezirksliga");
    expect(r.kicker).toBe("D-Juniorinnen · Bezirksliga · Staffel 1");
  });
  test("empty object when it cannot parse", () => {
    expect(deriveLabels({ name: "Etwas ganz anderes", region: "Berlin" })).toEqual({});
    expect(deriveLabels(null)).toEqual({});
  });
});

describe("matchKeyByName", () => {
  const nameOf = new Map<TeamKey, string>([
    ["empor", "SV Empor Berlin"],
    ["fc-concordia", "FC Concordia Wilhelmsruh 1895"],
    ["pfeffersport", "Pfeffersport"],
  ]);

  test("exact (normalized) name match", () => {
    expect(matchKeyByName("SV Empor Berlin", {}, nameOf)).toBe("empor");
  });
  test("override wins over fuzzy matching", () => {
    expect(matchKeyByName("Pfeffer", { Pfeffer: "pfeffersport" }, nameOf)).toBe("pfeffersport");
  });
  test("unique substring match", () => {
    expect(matchKeyByName("Concordia", {}, nameOf)).toBe("fc-concordia");
  });
  test("null when nothing matches", () => {
    expect(matchKeyByName("Hertha BSC", {}, nameOf)).toBeNull();
  });
  test("null on empty input", () => {
    expect(matchKeyByName("", {}, nameOf)).toBeNull();
  });
  test("null when substring is ambiguous (tie)", () => {
    const amb = new Map<TeamKey, string>([
      ["a", "Berlin A"],
      ["b", "Berlin B"],
    ]);
    expect(matchKeyByName("Berlin", {}, amb)).toBeNull();
  });
  test("ignores an override pointing at an unknown key", () => {
    expect(matchKeyByName("Empor", { Empor: "does-not-exist" }, nameOf)).toBe("empor");
  });
});

describe("isRueck", () => {
  test("true for a Rückrunde competition header", () => {
    expect(isRueck("D-Juniorinnen Landesliga St.1 Rück")).toBe(true);
    expect(isRueck("D-Juniorinnen Bezirksliga St.1 Rück")).toBe(true);
    expect(isRueck("... Rückrunde")).toBe(true);
    expect(isRueck("Landesliga St.1 Rueck")).toBe(true); // ü written as ue
  });
  test("false for a Hinrunde header or anything else", () => {
    expect(isRueck("D-Juniorinnen Landesliga St.1 Hin")).toBe(false);
    expect(isRueck("Hinrunde")).toBe(false);
    expect(isRueck("")).toBe(false);
  });
});

describe("dedupLegs", () => {
  const g = (oppKey: string, empHome: boolean, score: [number, number] | null, date = "d", rueck = false): KeyedGame => ({
    date,
    time: "",
    oppKey,
    empHome,
    score,
    venue: null,
    rueck,
  });

  test("prefers the scored game over an unscored duplicate leg", () => {
    const out = dedupLegs([g("x", true, null, "d1"), g("x", true, [2, 1], "d2")]);
    expect(out.length).toBe(1);
    expect(out[0]!.score).toEqual([2, 1]);
  });
  test("keeps home and away legs of the same opponent separate", () => {
    const out = dedupLegs([g("x", true, [1, 0]), g("x", false, [0, 1])]);
    expect(out.length).toBe(2);
  });
  test("keeps the Hinrunde and Rückrunde game of the same side separate", () => {
    // Defensive: should the schedule ever pair the same side twice, the round keeps them apart.
    const out = dedupLegs([g("x", true, [1, 0], "d1", false), g("x", true, [0, 2], "d2", true)]);
    expect(out.length).toBe(2);
  });
  test("keeps the first when neither duplicate is scored", () => {
    const out = dedupLegs([g("x", true, null, "d1"), g("x", true, null, "d2")]);
    expect(out.length).toBe(1);
    expect(out[0]!.date).toBe("d1");
  });
  test("does not downgrade a scored leg to a later unscored one", () => {
    const out = dedupLegs([g("x", true, [3, 0], "d1"), g("x", true, null, "d2")]);
    expect(out[0]!.score).toEqual([3, 0]);
  });
});

describe("splitLeagueGames", () => {
  const nameOf = new Map<TeamKey, string>([
    ["empor", "SV Empor Berlin"],
    ["pandas", "Berlin Pandas"],
    ["pfeffer", "Pfeffersport"],
    ["buchholz", "SV Buchholz"],
  ]);
  const ctx = {
    nameToKey: {},
    nameOf,
    empor: "empor" as TeamKey,
    teams: new Set<TeamKey>(["empor", "pandas", "pfeffer", "buchholz"]),
    today: "2026-09-27",
  };
  const lg = (homeName: string, awayName: string, date: string, score: [number, number] | null, time = ""): RawLeagueGame => ({
    date,
    time,
    homeName,
    awayName,
    score,
    spielId: "",
  });

  test("played game -> results, unplayed future -> fixtures (with time)", () => {
    const { results, fixtures } = splitLeagueGames(
      [
        lg("Berlin Pandas", "Pfeffersport", "2026-09-20", [5, 3]),
        lg("SV Buchholz", "Berlin Pandas", "2026-10-04", null, "11:00"),
      ],
      ctx,
    );
    expect(results).toEqual([{ home: "pandas", away: "pfeffer", hs: 5, as: 3, date: "2026-09-20" }]);
    expect(fixtures).toEqual([{ home: "buchholz", away: "pandas", date: "2026-10-04", time: "11:00" }]);
  });
  test("drops Empor games (they come from matches[])", () => {
    const { results, fixtures } = splitLeagueGames(
      [lg("SV Empor Berlin", "Pfeffersport", "2026-09-20", [2, 1]), lg("Berlin Pandas", "SV Empor Berlin", "2026-10-04", null)],
      ctx,
    );
    expect(results).toEqual([]);
    expect(fixtures).toEqual([]);
  });
  test("drops unknown teams", () => {
    const { results } = splitLeagueGames([lg("Berlin Pandas", "Hertha BSC", "2026-09-20", [1, 0])], ctx);
    expect(results).toEqual([]);
  });
  test("drops an unplayed game dated in the past (unreported result)", () => {
    const { fixtures } = splitLeagueGames([lg("Berlin Pandas", "Pfeffersport", "2026-09-05", null, "10:00")], ctx);
    expect(fixtures).toEqual([]);
  });
  test("drops a 'played' game dated in the future (implausible)", () => {
    const { results } = splitLeagueGames([lg("Berlin Pandas", "Pfeffersport", "2026-12-01", [3, 0])], ctx);
    expect(results).toEqual([]);
  });
  test("a game today with no result is a fixture (kept)", () => {
    const { fixtures } = splitLeagueGames([lg("Berlin Pandas", "SV Buchholz", "2026-09-27", null, "09:45")], ctx);
    expect(fixtures).toEqual([{ home: "pandas", away: "buchholz", date: "2026-09-27", time: "09:45" }]);
  });
  test("carries the fussball match URL from the match id", () => {
    const played = { ...lg("Berlin Pandas", "Pfeffersport", "2026-09-20", [1, 0]), spielId: "SP1" };
    const upcoming = { ...lg("SV Buchholz", "Berlin Pandas", "2026-10-04", null, "11:00"), spielId: "SP2" };
    const { results, fixtures } = splitLeagueGames([played, upcoming], ctx);
    expect(results[0]!.url).toBe("https://www.fussball.de/spiel/-/spiel/SP1");
    expect(fixtures[0]!.url).toBe("https://www.fussball.de/spiel/-/spiel/SP2");
  });
});

describe("crossCheckTable", () => {
  const nameOf = new Map<TeamKey, string>([
    ["empor", "SV Empor Berlin"],
    ["pandas", "Berlin Pandas"],
    ["pfeffer", "Pfeffersport"],
  ]);
  const teams: Record<TeamKey, Team> = {
    empor: { name: "SV Empor Berlin", short: "EMP", color: "#1" },
    pandas: { name: "Berlin Pandas", short: "PAN", color: "#2" },
    pfeffer: { name: "Pfeffersport", short: "PFE", color: "#3" },
  };
  // Empor 3:0 Pfeffer (Empor 3 pts), Pandas 1:1 Pfeffer (1 pt each).
  const matches: Match[] = [{ date: "2026-09-20", time: "", home: "empor", away: "pfeffer", venue: null, score: [3, 0], st: null, url: "" }];
  const results: ResultGame[] = [{ home: "pandas", away: "pfeffer", hs: 1, as: 1, date: "2026-09-20" }];
  const call = (official: OfficialStanding[] | null) => crossCheckTable(official, results, matches, teams, {}, nameOf, "2026-09-27");

  test("no warning when computed points match the official table", () => {
    const official = [
      { rank: 1, name: "SV Empor Berlin", points: 3 },
      { rank: 2, name: "Berlin Pandas", points: 1 },
      { rank: 3, name: "Pfeffersport", points: 1 },
    ];
    expect(call(official)).toBeUndefined();
  });
  test("warns and names the team when points differ", () => {
    const official = [{ rank: 1, name: "SV Empor Berlin", points: 6 }]; // wir: 3
    const msg = call(official)!;
    expect(msg).toContain("fussball.de");
    expect(msg).toContain("EMP 3≠6");
  });
  test("flags 'not verified' when the official table is null or empty", () => {
    expect(call(null)).toContain("konnte nicht gegen fussball.de geprüft werden");
    expect(call([])).toContain("konnte nicht gegen fussball.de geprüft werden");
  });
  test("skips official rows that cannot be mapped to a team (no false alarm)", () => {
    expect(call([{ rank: 1, name: "Hertha BSC", points: 99 }])).toBeUndefined();
  });
});
