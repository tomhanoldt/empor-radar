import { test, expect, describe } from "bun:test";
import { LEAGUES_MARKER, leaguesBlockRe, leaguesInnerRe } from "./markers.ts";

const doc = `before\n${LEAGUES_MARKER.start}\n{"ready":true}\n    ${LEAGUES_MARKER.end}\nafter`;

describe("leaguesBlockRe", () => {
  test("matches the full marker block including markers", () => {
    const m = doc.match(leaguesBlockRe());
    expect(m).not.toBeNull();
    expect(m![0].startsWith(LEAGUES_MARKER.start)).toBe(true);
    expect(m![0].endsWith(LEAGUES_MARKER.end)).toBe(true);
  });
  test("does not match when a marker is missing", () => {
    expect(leaguesBlockRe().test("no markers here")).toBe(false);
  });
});

describe("leaguesInnerRe", () => {
  test("captures the content between the markers", () => {
    const m = doc.match(leaguesInnerRe());
    expect(m).not.toBeNull();
    expect(m![1]).toContain('"ready":true');
    expect(m![1]).not.toContain(LEAGUES_MARKER.start);
  });
});
