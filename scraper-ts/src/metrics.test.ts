import { test, expect, describe } from "bun:test";
import { outcome, rps, brier, logloss } from "./metrics.ts";

describe("outcome", () => {
  test("home win / draw / away win", () => {
    expect(outcome(2, 1)).toBe(0);
    expect(outcome(1, 1)).toBe(1);
    expect(outcome(0, 3)).toBe(2);
  });
});

describe("rps", () => {
  test("perfect prediction scores 0", () => {
    expect(rps([1, 0, 0], 0)).toBe(0);
    expect(rps([0, 0, 1], 2)).toBe(0);
  });
  test("worst prediction scores 1", () => {
    expect(rps([0, 0, 1], 0)).toBeCloseTo(1, 10);
    expect(rps([1, 0, 0], 2)).toBeCloseTo(1, 10);
  });
  test("uniform prediction = 5/18 for any outcome", () => {
    // c1p=1/3, c2p=2/3; y=0: c1y=c2y=1 -> 0.5*((1/3-1)^2+(2/3-1)^2)=5/18
    expect(rps([1 / 3, 1 / 3, 1 / 3], 0)).toBeCloseTo(5 / 18, 10);
  });
});

describe("brier", () => {
  test("perfect is 0, worst is 2", () => {
    expect(brier([1, 0, 0], 0)).toBe(0);
    expect(brier([0, 0, 1], 0)).toBe(2);
  });
});

describe("logloss", () => {
  test("perfect is ~0", () => {
    // -Math.log(1) === -0; toBe(0) would fail on Object.is(-0, 0)
    expect(logloss([1, 0, 0], 0)).toBeCloseTo(0, 12);
  });
  test("confident-wrong is clamped, not Infinity", () => {
    expect(logloss([1, 0, 0], 2)).toBeCloseTo(-Math.log(1e-12), 6);
    expect(Number.isFinite(logloss([1, 0, 0], 2))).toBe(true);
  });
});
