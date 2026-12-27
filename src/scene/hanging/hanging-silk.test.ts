import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { hanging } from "@/lib/hanging";
import { HangingSilk, type HangingView } from "./hanging-silk";

const VIEW: HangingView = { lowered: 1, half: [3.8, 2.14], eye: 8, clear: true };
let silk: HangingSilk;
const run = (seconds: number, view: Partial<HangingView> = {}) => {
  let there = false;
  for (let t = 0; t < seconds; t += 1 / 60) there = silk.update(1 / 60, { ...VIEW, ...view });
  return there;
};

beforeEach(() => {
  silk = new HangingSilk();
});
afterEach(() => {
  silk.dispose();
  Object.assign(hanging, { weave: 0, foot: 0.72, pressed: null, onPulled: null, onCovered: null, hand: { x: 0, y: 0, present: false, down: false } });
});

test("it waits until the page's other silk has gone, comes down with the scroll and leaves with it", () => {
  const covered = vi.fn();
  hanging.onCovered = covered;
  expect(run(0.2, { clear: false })).toBe(false);
  expect(run(2.5)).toBe(true);
  expect(covered.mock.calls).toEqual([[true]]);
  expect(run(3, { lowered: 0 })).toBe(false);
  expect(covered.mock.calls).toEqual([[true], [false]]);
  expect(silk.frame).toBeNull();
});

test("choosing another weave lets this one fall, then hangs the new one", () => {
  run(2);
  const pulled = vi.fn();
  hanging.onPulled = pulled;
  hanging.weave = 2;
  run(0.3);
  expect(silk.cloth!.slipped).toBe(true);
  expect(silk.weave).toBe(0);
  run(3);
  expect(silk.weave).toBe(2);
  expect(silk.cloth!.slipped).toBe(false);
  expect(pulled).not.toHaveBeenCalled();
});

test("pulling it off its hooks asks for the next weave once", () => {
  run(2);
  const pulled = vi.fn(() => void (hanging.weave = 1));
  hanging.onPulled = pulled;
  hanging.hand = { x: 0, y: 0.2, present: true, down: true };
  run(0.1);
  hanging.hand = { x: 0.1, y: -1, present: true, down: true };
  run(1);
  expect(pulled).toHaveBeenCalledTimes(1);
  expect(silk.weave).toBe(0);
  hanging.hand = { x: 0, y: 0, present: false, down: false };
  run(2.5);
  expect(silk.weave).toBe(1);
});

test("a pull that begins and ends while the page is busy still takes hold where it was pressed", () => {
  run(2);
  const pulled = vi.fn();
  hanging.onPulled = pulled;
  hanging.pressed = { x: 0, y: 0.2 };
  hanging.hand = { x: 0, y: -1.2, present: true, down: true };
  run(1);
  expect(pulled).toHaveBeenCalledTimes(1);
  expect(hanging.pressed).toBeNull();
});

test("a new screen size cuts a new cloth, but a phone's address bar does not", () => {
  run(1);
  const first = silk.cloth;
  run(0.1, { half: [3.82, 2.14] });
  expect(silk.cloth).toBe(first);
  run(0.1, { half: [1, 2.14] });
  expect(silk.cloth).not.toBe(first);
  expect(silk.size[0]).toBeLessThan(3);
});

test("a screen too low for the silk goes without it", () => {
  run(1);
  hanging.foot = 0.2;
  expect(run(0.1)).toBe(false);
  expect(silk.frame).toBeNull();
});
