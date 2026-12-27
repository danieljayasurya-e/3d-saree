import { describe, expect, test } from "vitest";
import { beat, edgeAt, PICKS, scrolledAt, wovenAt, wovenByDrag, yardsAt } from "./weaving";

describe("weaving", () => {
  test("is whole before the section ends, and scroll and cloth agree both ways", () => {
    expect(wovenAt(0)).toBe(0);
    expect(wovenAt(0.9)).toBe(1);
    expect(wovenAt(scrolledAt(0.4))).toBeCloseTo(0.4);
    expect([yardsAt(-1), yardsAt(0.5), yardsAt(2)]).toEqual([0, 3, 6]);
  });

  test("the cloth's edge ends above the top of the picture on every screen", () => {
    for (const tall of [true, false]) expect(edgeAt(1, tall)).toBeGreaterThan(1.1);
  });

  test("dragging the reed keeps the edge under the hand and stops at both ends", () => {
    const next = wovenByDrag(0.2, 0.3, false);
    expect(edgeAt(next, false) - edgeAt(0.2, false)).toBeCloseTo(0.3);
    expect(wovenByDrag(0.2, -5, false)).toBe(0);
    expect(wovenByDrag(0.2, 5, true)).toBe(1);
  });

  test("the shuttle crosses while the reed is up, and comes back the other way", () => {
    expect(beat(0.4 / PICKS).lift).toBe(1);
    expect(beat(0.68 / PICKS)).toMatchObject({ across: 1, leftToRight: true });
    expect(beat(1.5 / PICKS).leftToRight).toBe(false);
    expect(beat(1).lift).toBe(0);
  });
});
