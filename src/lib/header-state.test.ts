import { expect, test } from "vitest";
import { nextHeaderState, type HeaderState } from "./header-state";

const top: HeaderState = { hidden: false, compact: false, y: 0 };

test("stays open at the top of the page", () => {
  expect(nextHeaderState(top, 0)).toEqual(top);
});

test("hides when scrolling down past the first stretch", () => {
  expect(nextHeaderState({ hidden: false, compact: true, y: 300 }, 340)).toEqual({ hidden: true, compact: true, y: 340 });
});

test("returns as soon as the visitor scrolls up", () => {
  expect(nextHeaderState({ hidden: true, compact: true, y: 900 }, 880).hidden).toBe(false);
});

test("ignores tiny jitters and keeps measuring from the old position", () => {
  const state: HeaderState = { hidden: true, compact: true, y: 900 };
  expect(nextHeaderState(state, 898)).toBe(state);
});

test("always shows near the top, even while moving down", () => {
  expect(nextHeaderState({ hidden: false, compact: false, y: 20 }, 60).hidden).toBe(false);
});
