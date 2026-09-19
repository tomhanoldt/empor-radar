// Testet reine, ausgelieferte UI-Logik direkt aus template.html (difficulty/confLabel),
// damit sich die Schwellen nicht unbemerkt verschieben.

import { test, expect, describe } from "bun:test";
import { extractFn, loadTemplate } from "./frontend-extract.ts";

const html = await loadTemplate();
const difficulty = new Function(`${extractFn(html, "difficulty")}\nreturn difficulty;`)() as (w: number) => number;
const confLabel = new Function(`${extractFn(html, "confLabel")}\nreturn confLabel;`)() as (g: number) => string;

describe("difficulty (shipped)", () => {
  test("maps win probability to 1 (easy) .. 5 (hard)", () => {
    expect(difficulty(0.6)).toBe(1);
    expect(difficulty(0.55)).toBe(1);
    expect(difficulty(0.5)).toBe(2);
    expect(difficulty(0.42)).toBe(2);
    expect(difficulty(0.35)).toBe(3);
    expect(difficulty(0.25)).toBe(4);
    expect(difficulty(0.1)).toBe(5);
  });
  test("is monotonically non-increasing in win probability", () => {
    let prev = 5;
    for (let w = 0; w <= 1.0001; w += 0.05) {
      const d = difficulty(w);
      expect(d).toBeLessThanOrEqual(prev);
      prev = d;
    }
  });
});

describe("confLabel (shipped)", () => {
  test("maps games played to a confidence label", () => {
    expect(confLabel(0)).toBe("niedrig");
    expect(confLabel(1)).toBe("niedrig");
    expect(confLabel(2)).toBe("mittel");
    expect(confLabel(3)).toBe("mittel");
    expect(confLabel(4)).toBe("hoch");
    expect(confLabel(9)).toBe("hoch");
  });
});
