import { describe, expect, test } from "vitest";
import { heroPhases } from "./hero-phases";

describe("heroPhases", () => {
  test("starts with the silk covering the screen and the headline readable", () => {
    expect(heroPhases(0)).toEqual({ sweep: 0, headline: 1, copy: 0 });
  });

  test("ends with the silk swept aside and the copy readable", () => {
    expect(heroPhases(1)).toEqual({ sweep: 1, headline: 0, copy: 1 });
  });

  test("clears the headline before the silk has uncovered the page behind it", () => {
    expect(heroPhases(0.3).headline).toBe(0);
    expect(heroPhases(0.3).sweep).toBeLessThan(0.5);
  });

  test("clamps overscroll instead of extrapolating", () => {
    expect(heroPhases(-0.4)).toEqual(heroPhases(0));
    expect(heroPhases(1.7)).toEqual(heroPhases(1));
  });

  test("sweep never moves backwards while scrolling forwards", () => {
    const sweeps = Array.from({ length: 101 }, (_, i) => heroPhases(i / 100).sweep);
    expect(sweeps.every((s, i) => i === 0 || s >= sweeps[i - 1])).toBe(true);
  });
});
