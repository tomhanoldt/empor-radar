import { test, expect, describe } from "bun:test";
import { parseMatchplan, parseScore } from "./fussball.ts";

const html = `
<div data-obfuscation="FontXYZ">
<table>
<tr><td>Sa, 12.09.2026 - 11:30 Uhr | D-Juniorinnen Bezirksliga St. 1</td></tr>
<tr><td><span class="club-name"> SV Empor Berlin </span></td><td><span class="club-name"> FC Concordia </span></td><td class="column-score">3:0</td></tr>
<tr><td>Mi, 16.09.2026 - 17:30 Uhr | D-Juniorinnen Bezirksliga St. 1</td></tr>
<tr><td><span class="club-name"> Pfeffersport </span></td><td><span class="club-name"> SV Empor Berlin </span></td><td class="column-score">-:-</td></tr>
<tr><td>Sa, 20.09.2026 - 10:00 Uhr | D-Juniorinnen Landesliga St. 2</td></tr>
<tr><td><span class="club-name"> Foreign A </span></td><td><span class="club-name"> Foreign B </span></td><td class="column-score">1:1</td></tr>
</table></div>`;

describe("parseMatchplan", () => {
  const { font, rows } = parseMatchplan(html, "Bezirksliga");

  test("reads the obfuscation font id", () => {
    expect(font).toBe("FontXYZ");
  });
  test("keeps only Empor games of the requested league", () => {
    expect(rows.length).toBe(2); // Concordia (home) + Pfeffersport (away); Landesliga row dropped
    expect(rows.every((r) => /empor/i.test(r.oppName) === false)).toBe(true);
  });
  test("first row: Empor at home vs Concordia, dated", () => {
    const r = rows[0]!;
    expect(r.date).toBe("2026-09-12");
    expect(r.time).toBe("11:30");
    expect(r.empHome).toBe(true);
    expect(r.oppName).toBe("FC Concordia");
    expect(r.scoreCell).toBe("3:0");
  });
  test("second row: Empor away at Pfeffersport", () => {
    const r = rows[1]!;
    expect(r.empHome).toBe(false);
    expect(r.oppName).toBe("Pfeffersport");
  });
  test("no games when league label matches nothing", () => {
    expect(parseMatchplan(html, "Kreisliga").rows.length).toBe(0);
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
