// Test fixtures for the data.json contract + cross-checks. Each call returns a FRESH, deep-copied
// valid DataFile so a test can mutate it to trip exactly one guard. Not a test file itself.

import type { DataFile } from "../../../schema/data-contract.ts";

/** A minimal but fully valid DataFile (two teams, one venue, one match, passes all cross-checks). */
export function validDataFile(): DataFile {
  const data: DataFile = {
    generatedAt: "2026-10-10T00:00:00Z",
    leagues: [
      {
        ready: true,
        key: "d1",
        switchLabel: "D I",
        title: "SV Empor Berlin D I",
        kicker: "D-Juniorinnen · Landesliga · Staffel 1",
        meta: { updated: "2026-10-10", season: "2026/27", fupa: "https://www.fupa.net/league/x" },
        config: { pseudoGames: 4, iters: 40, homeAdvFallback: 1.15, maxGoals: 8 },
        teams: {
          empor: { name: "SV Empor Berlin", short: "EMP", color: "#1b4fd8", us: true, logo: "empor.png" },
          rival: { name: "FC Rival", short: "RIV", color: "#666", logo: "rival.png" },
        },
        venues: {
          v1: { name: "Sportplatz", address: "Beispielstr. 1, 10000 Berlin", lat: 52.5, lng: 13.4 },
        },
        teamVenues: { empor: "v1" },
        matches: [
          { date: "2026-10-10", time: "10:00", home: "empor", away: "rival", venue: "v1", score: [1, 2], st: null, url: "" },
        ],
        extra: [],
        results: [{ home: "rival", away: "empor", hs: 2, as: 1, date: "2026-10-10" }],
        fixtures: [{ home: "empor", away: "rival", date: "2026-11-01" }],
        links: {},
        fussball: {},
      },
    ],
  };
  return structuredClone(data);
}

/** The set of crest filenames the happy-path fixture references (for a fs-free `logoExists`). */
export const FIXTURE_LOGOS = new Set(["empor.png", "rival.png"]);
