import { test, expect, describe } from "bun:test";
import { parseMatchplan, parseMatchplanGames, extractTeamIds, parseScore, parseLocation, cleanVenueName, parseTeamLinks, spielUrl, parseStandings, dedupBySpielId } from "./fussball.ts";
import type { RawLeagueGame } from "../types.ts";

const html = `
<div data-obfuscation="FontXYZ">
<table>
<tr><td>Sa, 12.09.2026 - 11:30 Uhr | D-Juniorinnen Bezirksliga St. 1</td></tr>
<tr><td><span class="club-name"> SV Empor Berlin </span></td><td><span class="club-name"> FC Concordia </span></td><td class="column-score"><a href="https://www.fussball.de/spiel/x/-/spiel/ABC123DEF456">3:0</a></td></tr>
<tr><td>Mi, 16.09.2026 - 17:30 Uhr | D-Juniorinnen Bezirksliga St. 1</td></tr>
<tr><td><span class="club-name"> Pfeffersport </span></td><td><span class="club-name"> SV Empor Berlin </span></td><td class="column-score">-:-</td></tr>
<tr><td>Sa, 17.10.2026 - 09:00 Uhr | Berlin-Pokal</td></tr>
<tr><td><span class="club-name"> SV Buchholz </span></td><td><span class="club-name"> SV Empor Berlin </span></td><td class="column-score">-:-</td></tr>
<tr><td>Sa, 20.09.2026 - 10:00 Uhr | D-Juniorinnen Landesliga St. 2</td></tr>
<tr><td><span class="club-name"> Foreign A </span></td><td><span class="club-name"> Foreign B </span></td><td class="column-score">1:1</td></tr>
</table></div>`;

describe("parseMatchplan", () => {
  const { font, rows, leagueName } = parseMatchplan(html, "Bezirksliga");

  test("reads the obfuscation font id", () => {
    expect(font).toBe("FontXYZ");
  });
  test("keeps all Empor games (league + non-league), drops non-Empor games", () => {
    expect(rows.length).toBe(3); // Concordia + Pfeffersport (league) + Buchholz cup; the Foreign-only row dropped
    expect(rows.every((r) => /empor/i.test(r.oppName) === false)).toBe(true);
  });
  test("leagueName is the first league row's full header", () => {
    expect(leagueName).toBe("D-Juniorinnen Bezirksliga St. 1");
  });
  test("first row: Empor at home vs Concordia, league, dated, with spielId", () => {
    const r = rows[0]!;
    expect(r.date).toBe("2026-09-12");
    expect(r.time).toBe("11:30");
    expect(r.empHome).toBe(true);
    expect(r.oppName).toBe("FC Concordia");
    expect(r.scoreCell).toBe("3:0"); // tags removed
    expect(r.spielId).toBe("ABC123DEF456"); // from the /-/spiel/{id} link
    expect(r.isLeague).toBe(true);
    expect(r.comp).toBe("D-Juniorinnen Bezirksliga St. 1");
  });
  test("second row: Empor away at Pfeffersport (league)", () => {
    const r = rows[1]!;
    expect(r.empHome).toBe(false);
    expect(r.oppName).toBe("Pfeffersport");
    expect(r.isLeague).toBe(true);
  });
  test("non-league Empor game (cup) is kept but flagged isLeague=false with its competition", () => {
    const cup = rows.find((r) => r.oppName === "SV Buchholz")!;
    expect(cup).toBeDefined();
    expect(cup.empHome).toBe(false);
    expect(cup.isLeague).toBe(false);
    expect(cup.comp).toBe("Berlin-Pokal");
  });
  test("label matching nothing: all Empor rows kept but none flagged league", () => {
    const r = parseMatchplan(html, "Kreisliga");
    expect(r.rows.length).toBe(3);
    expect(r.rows.every((x) => x.isLeague === false)).toBe(true);
    expect(r.leagueName).toBe("");
  });
});

describe("parseMatchplanGames", () => {
  const h = `<div data-obfuscation="F">
<tr><td>Sa, 12.09.2026 - 11:30 Uhr | D-Juniorinnen Bezirksliga St. 1</td></tr>
<tr><td><a href="/mannschaft/a/-/saison/2627/team-id/AAA111"><span class="club-name"> Team A </span></a></td><td><a href="/mannschaft/b/-/saison/2627/team-id/BBB222"><span class="club-name"> Team B </span></a></td><td class="column-score"><a href="/spiel/-/spiel/G1">2:1</a></td></tr>
<tr><td>Sa, 20.09.2026 - 10:00 Uhr | D-Juniorinnen Landesliga St. 2</td></tr>
<tr><td><span class="club-name"> Other </span></td><td><span class="club-name"> Team </span></td><td class="column-score">1:1</td></tr>
</div>`;
  test("returns ALL games tagged with their competition (no league filter)", () => {
    const { font, games } = parseMatchplanGames(h);
    expect(font).toBe("F");
    expect(games.length).toBe(2);
    expect(games[0]!.homeName).toBe("Team A");
    expect(games[0]!.awayName).toBe("Team B");
    expect(games[0]!.spielId).toBe("G1");
    expect(games[0]!.scoreCell).toBe("2:1");
    expect(games[0]!.comp).toBe("D-Juniorinnen Bezirksliga St. 1");
    expect(games[1]!.comp).toBe("D-Juniorinnen Landesliga St. 2");
  });
});

describe("extractTeamIds", () => {
  test("returns unique team ids from the matchplan club links", () => {
    const h = `<a href="/x/team-id/AAA111">a</a><a href="/y/team-id/BBB222">b</a><a href="/z/team-id/AAA111">c</a>`;
    expect(extractTeamIds(h).sort()).toEqual(["AAA111", "BBB222"]);
  });
  test("empty when there are no team links", () => {
    expect(extractTeamIds("<div>nix</div>")).toEqual([]);
  });
});

describe("parseScore", () => {
  test("parses a played score", () => {
    expect(parseScore("3:0")).toEqual([3, 0]);
    expect(parseScore(" 2 : 1 ")).toEqual([2, 1]);
  });
  test("null for unplayed / malformed", () => {
    expect(parseScore("-:-")).toBeNull();
    expect(parseScore("")).toBeNull();
    expect(parseScore("abc")).toBeNull();
  });
});

describe("parseLocation", () => {
  // fussball.de detail page: href BEFORE class, name + address as text.
  const detail = `<div><a href="https://www.google.de/maps?q=Rennbahnstr.+45%2C+13086+Berlin" class="location" target="_blank"> Kunstrasenplatz, Rennbahnstraße KR1, Rennbahnstr. 45, 13086 Berlin <span class="icon-location"></span> </a></div>`;

  test("splits name and address, showing the street (not the pitch type)", () => {
    const v = parseLocation(detail)!;
    expect(v.name).toBe("Rennbahnstraße"); // "Kunstrasenplatz, … KR1" -> "Rennbahnstraße"
    expect(v.address).toBe("Rennbahnstr. 45, 13086 Berlin");
  });
  test("null when no location link is present", () => {
    expect(parseLocation("<div>kein Ort</div>")).toBeNull();
  });
  test("falls back to the full text as name when address is not a suffix", () => {
    const d = `<a class="location" href="https://maps?q=Foo"> Sportplatz XY </a>`;
    const v = parseLocation(d)!;
    expect(v.name).toBe("Sportplatz XY");
  });
});

describe("cleanVenueName", () => {
  test("drops the pitch-type prefix and the court code", () => {
    expect(cleanVenueName("Kunstrasenplatz, Rennbahnstraße KR1")).toBe("Rennbahnstraße");
    expect(cleanVenueName("Rasenplatz, Buchhorster Straße KR2")).toBe("Buchhorster Straße");
  });
  test("keeps a plain name unchanged", () => {
    expect(cleanVenueName("Stadion Rehberge")).toBe("Stadion Rehberge");
  });
  test("keeps descriptive words like Stadion", () => {
    expect(cleanVenueName("Kunstrasenplatz, Rennbahnstraße Stadion KR1")).toBe("Rennbahnstraße Stadion");
  });
});

describe("parseTeamLinks", () => {
  const html = `
    <a href="https://www.fussball.de/mannschaft/sv-empor-berlin/-/saison/2627/team-id/AAA" class="club-wrapper">
      <div class="club-logo"></div><div class="club-name">SV Empor Berlin</div></a>
    <a class="club-wrapper" href="https://www.fussball.de/mannschaft/pfeffersport/-/saison/2627/team-id/BBB">
      <span class="club-name"> Pfeffersport </span></a>
    <a href="https://www.fussball.de/mannschaft/sv-empor-berlin/-/saison/2627/team-id/AAA" class="club-wrapper">
      <div class="club-name">SV Empor Berlin</div></a>`;
  test("extracts unique name -> team-page URL pairs (both attribute orders)", () => {
    const links = parseTeamLinks(html);
    expect(links).toEqual([
      { name: "SV Empor Berlin", url: "https://www.fussball.de/mannschaft/sv-empor-berlin/-/saison/2627/team-id/AAA" },
      { name: "Pfeffersport", url: "https://www.fussball.de/mannschaft/pfeffersport/-/saison/2627/team-id/BBB" },
    ]);
  });
  test("empty when there are no club-wrapper links", () => {
    expect(parseTeamLinks("<div>nichts</div>")).toEqual([]);
  });
});

describe("spielUrl", () => {
  test("builds the fussball.de match detail URL from a match id", () => {
    expect(spielUrl("02XABC")).toBe("https://www.fussball.de/spiel/-/spiel/02XABC");
  });
});

describe("dedupBySpielId", () => {
  const g = (spielId: string, date: string, score: [number, number] | null): RawLeagueGame => ({
    date,
    time: "",
    homeName: "A",
    awayName: "B",
    score,
    spielId,
  });
  test("prefers the scored entry over an empty reschedule pointer (same spielId)", () => {
    // rescheduled game: old date without a result, new date with a result
    const out = dedupBySpielId([g("S1", "2026-09-12", null), g("S1", "2026-09-21", [5, 3])]);
    expect(out).toHaveLength(1);
    expect(out[0]!.date).toBe("2026-09-21");
    expect(out[0]!.score).toEqual([5, 3]);
  });
  test("does not downgrade a scored entry seen first", () => {
    const out = dedupBySpielId([g("S1", "2026-09-21", [5, 3]), g("S1", "2026-09-12", null)]);
    expect(out[0]!.score).toEqual([5, 3]);
  });
  test("keeps distinct games and drops entries without a spielId", () => {
    const out = dedupBySpielId([g("S1", "2026-09-21", [1, 0]), g("S2", "2026-09-21", [2, 2]), g("", "2026-09-21", [9, 9])]);
    expect(out.map((x) => x.spielId).sort()).toEqual(["S1", "S2"]);
  });
});

describe("parseStandings", () => {
  const html = `
    <tr><td class="column-icon"></td><td class="column-rank">1.</td>
      <td class="column-club"><span class="club-name">SV Empor Berlin</span></td>
      <td class="column-points">12</td></tr>
    <tr><td class="column-icon"></td><td class="column-rank">2.</td>
      <td class="column-club"><span class="club-name">Borussia Pankow</span></td>
      <td class="column-points">7</td></tr>`;
  test("parses rank / club / points per row", () => {
    expect(parseStandings(html)).toEqual([
      { rank: 1, name: "SV Empor Berlin", points: 12 },
      { rank: 2, name: "Borussia Pankow", points: 7 },
    ]);
  });
  test("empty when there is no table", () => {
    expect(parseStandings("<div>keine Tabelle</div>")).toEqual([]);
  });
});
