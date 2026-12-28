// Parser tests on markup trimmed from real club match plan responses (network-free).
import { describe, expect, test } from "bun:test";
import { parseClubMatchplan, readScoreCell } from "./clubplan.ts";

const KR1 = "Kunstrasenplatz, Friedr-Ludwig-Jahn-Spp KR1, Cantianstr. 24, 10437 Berlin";
const club = (name: string): string => `<a href="#" class="club-wrapper"><div class="club-name">
  ${name}
</div></a>`;
const SCORE = '<span data-obfuscation="ojbrr7x5" class="score-left">&#xE6B7;</span><span class="colon">:</span>';

interface Row { head: string; home: string; away?: string; score?: string; venue?: string; detail?: string }
const row = (r: Row): string => `
<tr class="row-headline visible-small"><td colspan="6">${r.head}</td></tr>
<tr class="odd row-competition hidden-small"><td class="column-date">x</td><td colspan="3" class="column-team"><a>x</a></td></tr>
<tr class="odd"><td class="hidden-small"></td>
<td class="column-club">${club(r.home)}</td><td class="column-colon">:</td>
<td class="column-club no-border">${r.away ? club(r.away) : '<span class="info-text">spielfrei</span>'}</td>
<td class="column-score"><a href="#">${r.score ?? SCORE}</a></td>
<td class="column-detail">${r.detail ? `<a href="${r.detail}">Zum Spiel</a>` : ""}</td></tr>
${r.venue ? `<tr class="odd row-venue hidden-small"><td></td><td colspan="3">\n${r.venue}\n</td><td></td></tr>` : ""}`;
const plan = (...rows: Row[]): string => `<table class="table club-matchplan-table"><tbody>${rows.map(row).join("")}</tbody></table>`;

describe("parseClubMatchplan", () => {
  test("reads date, time, age class, competition, both teams, venue and link", () => {
    const html = plan({
      head: "Freitag, 12.03.2027 - 18:35 Uhr | Herren Ü50 | Landesliga",
      home: "SV Empor Berlin",
      away: "1.FC Lübars",
      venue: KR1,
      detail: "https://www.fussball.de/spiel/a-b/-/spiel/0332VEKGQG000000VS5489BTVUE3G84H",
    });
    expect(parseClubMatchplan(html)).toEqual([
      {
        date: "2027-03-12",
        time: "18:35",
        ageClass: "Herren Ü50",
        comp: "Landesliga",
        home: "SV Empor Berlin",
        away: "1.FC Lübars",
        venue: KR1,
        url: "https://www.fussball.de/spiel/-/spiel/0332VEKGQG000000VS5489BTVUE3G84H",
        scoreCell: "&#xE6B7;:",
      },
    ]);
  });

  test("drops byes, called off matches and the old date of a moved match", () => {
    const head = "Samstag, 05.09.2026 - 10:00 Uhr | C-Junioren | Verbandsliga";
    const games = parseClubMatchplan(
      plan(
        { head, home: "SV Empor Berlin III (U15)" },
        { head, home: "SV Empor Berlin", away: "A", score: '<span class="info-text">Absetzung</span>', venue: KR1 },
        { head, home: "SV Empor Berlin", away: "B", score: '<span class="info-text">16.09.2026 17:30</span>', venue: KR1 },
        { head, home: "SV Empor Berlin", away: "C", venue: KR1 },
      ),
    );
    expect(games.map((g) => g.away)).toEqual(["C"]);
  });

  test("a match without a kickoff time keeps its own date", () => {
    const games = parseClubMatchplan(
      plan(
        { head: "Samstag, 12.09.2026 - 09:00 Uhr | Herren | Bezirksliga", home: "SV Empor Berlin II", away: "A" },
        { head: "Freitag, 18.09.2026 -  Uhr | Herren Ü40 | Verbandsliga", home: "SV Empor Berlin 7er", away: "B" },
      ),
    );
    expect(games[1]).toMatchObject({ date: "2026-09-18", time: "", ageClass: "Herren Ü40", venue: "", url: "" });
  });

  test("a children's festival has no opponent; zero-width spaces are removed", () => {
    const detail = "https://www.fussball.de/spieltag/x/-/staffel/031HJIOQL0-G";
    const [g] = parseClubMatchplan(
      plan({
        head: "Samstag, 05.09.2026 - 17:00 Uhr | G-Junioren | Kinderfußball",
        home: "SV Empor Berlin U6/&#8203;U7 (2) - Kinderfestival",
        away: "SV Empor Berlin U6/&#8203;U7 (2)",
        venue: KR1,
        detail,
      }),
    );
    expect(g).toMatchObject({ home: "SV Empor Berlin U6/U7 (2)", away: null, url: detail, scoreCell: "" });
  });

  test("an empty plan is valid, but a wrong club id (empty body) throws", () => {
    expect(parseClubMatchplan(plan())).toEqual([]);
    expect(() => parseClubMatchplan("")).toThrow(/unexpected response/);
  });

  test("throws on a truncated response and when no row can be read", () => {
    expect(() => parseClubMatchplan(`${plan()}<a class="load-more-button">`)).toThrow(/truncated/);
    expect(() => parseClubMatchplan(plan({ head: "new format", home: "A", away: "B" }))).toThrow(/no row/);
  });
});

test("readScoreCell reads a score and its suffix, and nothing it does not know", () => {
  expect(readScoreCell("10:0")).toEqual({ score: [10, 0] });
  expect(readScoreCell("5:4 nE")).toEqual({ score: [5, 4], scoreNote: "n. E." });
  expect(readScoreCell("0:6 W ")).toEqual({ score: [0, 6], scoreNote: "gewertet" });
  for (const cell of ["", ":", "-:-", "1:2 X", "1:2 W 0:6"]) expect(readScoreCell(cell)).toEqual({});
});
