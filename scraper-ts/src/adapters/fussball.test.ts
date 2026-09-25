import { test, expect, describe } from "bun:test";
import { parseMatchplan, parseScore, parseLocation, cleanVenueName } from "./fussball.ts";

const html = `
<div data-obfuscation="FontXYZ">
<table>
<tr><td>Sa, 12.09.2026 - 11:30 Uhr | D-Juniorinnen Bezirksliga St. 1</td></tr>
<tr><td><span class="club-name"> SV Empor Berlin </span></td><td><span class="club-name"> FC Concordia </span></td><td class="column-score"><a href="https://www.fussball.de/spiel/x/-/spiel/ABC123DEF456">3:0</a></td></tr>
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
  test("first row: Empor at home vs Concordia, dated, with spielId", () => {
    const r = rows[0]!;
    expect(r.date).toBe("2026-09-12");
    expect(r.time).toBe("11:30");
    expect(r.empHome).toBe(true);
    expect(r.oppName).toBe("FC Concordia");
    expect(r.scoreCell).toBe("3:0"); // Tags entfernt
    expect(r.spielId).toBe("ABC123DEF456"); // aus dem /-/spiel/{id}-Link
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

describe("parseLocation", () => {
  // fussball.de-Detailseite: href VOR class, Name + Adresse als Text.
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
