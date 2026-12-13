import { test, expect, describe } from "bun:test";
import { applyDigitMap } from "./fontdecode.ts";

// Example cmap: two PUA code points stand (per their glyph names) for "2" and "1".
const map = new Map<number, string>([
  [0xe601, "2"],
  [0xe602, "1"],
]);

describe("applyDigitMap", () => {
  test("maps obfuscated hex entities and keeps the colon", () => {
    expect(applyDigitMap(map, "&#xE601;:&#xE602;")).toBe("2:1");
  });
  test("resolves decimal entities too", () => {
    expect(applyDigitMap(map, "&#58881;")).toBe("2"); // 0xE601
  });
  test("keeps ASCII and whitespace", () => {
    expect(applyDigitMap(map, "&#xE602; : &#xE601;")).toBe("1 : 2");
  });
  test("drops unknown private-use characters", () => {
    expect(applyDigitMap(map, "&#xE699;")).toBe("");
  });
  test("passes plain text through unchanged", () => {
    expect(applyDigitMap(map, "abc:def")).toBe("abc:def");
  });
});
