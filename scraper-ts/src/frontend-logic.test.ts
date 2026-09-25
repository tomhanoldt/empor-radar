// Testet reine, ausgelieferte UI-Logik direkt aus template.html (difficulty/confLabel),
// damit sich die Schwellen nicht unbemerkt verschieben.

import { test, expect, describe } from "bun:test";
import { extractFn, loadTemplate } from "./frontend-extract.ts";
import { modelByKey, SHIPPED_MODEL_KEY } from "./models/adapters.ts";

const html = await loadTemplate();
const difficulty = new Function(`${extractFn(html, "difficulty")}\nreturn difficulty;`)() as (w: number) => number;
const confLabel = new Function(`${extractFn(html, "confLabel")}\nreturn confLabel;`)() as (g: number) => string;
type M = { home: string; away: string; score: [number, number] | null };
const resultClass = new Function(`${extractFn(html, "resultClass")}\nreturn resultClass;`)() as (m: M) => string;

describe("model description in sync with the shipped model", () => {
  test("template.html carries the shipped model's blurb (adapter is the source of truth)", () => {
    const shipped = modelByKey.get(SHIPPED_MODEL_KEY);
    expect(shipped).toBeDefined();
    expect(html).toContain(shipped!.blurb);
  });
});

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

describe("venueLabel / venueDir (shipped)", () => {
  const V = {
    fljs: { name: "Friedrich-Ludwig-Jahn-Sportpark (Nebenplatz)", address: "Cantianstraße 24 10437 Berlin" },
    bare: { name: "Stadion Rehberge", address: "Windhuker Str. 10 13351 Berlin" },
  };
  const venueLabel = new Function("V", `${extractFn(html, "venueLabel")}\nreturn venueLabel;`)(V) as (k: string) => string;
  const venueDir = new Function("V", `${extractFn(html, "venueDir")}\nreturn venueDir;`)(V) as (k: string) => string;

  test("label strips a parenthetical suffix", () => {
    expect(venueLabel("fljs")).toBe("Friedrich-Ludwig-Jahn-Sportpark");
  });
  test("label leaves a clean name and falls back for unknown", () => {
    expect(venueLabel("bare")).toBe("Stadion Rehberge");
    expect(venueLabel("nope")).toBe("Ort noch offen");
  });
  test("dir builds an encoded Google-Maps route", () => {
    const url = venueDir("bare");
    expect(url).toContain("https://www.google.com/maps/dir/?api=1&destination=");
    expect(url).toContain(encodeURIComponent("Windhuker Str. 10 13351 Berlin"));
  });
  test("dir is empty for an unknown venue", () => {
    expect(venueDir("nope")).toBe("");
  });
});

describe("resultClass (shipped, Empor perspective)", () => {
  test("home games: win / draw / loss", () => {
    expect(resultClass({ home: "empor", away: "x", score: [2, 1] })).toBe("win");
    expect(resultClass({ home: "empor", away: "x", score: [1, 1] })).toBe("draw");
    expect(resultClass({ home: "empor", away: "x", score: [0, 2] })).toBe("loss");
  });
  test("away games read the score from Empor's side", () => {
    expect(resultClass({ home: "x", away: "empor", score: [2, 1] })).toBe("loss"); // Empor scored 1
    expect(resultClass({ home: "x", away: "empor", score: [1, 3] })).toBe("win"); // Empor scored 3
  });
  test("no score -> empty class", () => {
    expect(resultClass({ home: "empor", away: "x", score: null })).toBe("");
  });
});
