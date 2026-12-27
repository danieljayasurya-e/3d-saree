import { expect, test } from "vitest";
import { drag, release, restingWheel, ringAt, spin, threadAt, threadAtNotch, turnTo, type Ring } from "./wheel";

const NOTCHES = { warp: -0.2, weft: 0, zari: 0.4 };
const wheel = restingWheel({ warp: 3, weft: 6, zari: 1 }, NOTCHES);
const settle = (ring: Ring) => {
  let now = ring;
  for (let i = 0; i < 600; i += 1) now = spin(now, 1 / 60);
  return now;
};

test("the chosen threads rest at their notches", () => {
  expect(threadAtNotch("warp", wheel.warp)).toBe(3);
  expect(threadAtNotch("weft", wheel.weft)).toBe(6);
  expect(threadAtNotch("zari", wheel.zari)).toBe(1);
});

test("a ring turns the short way round and comes to a complete stop", () => {
  const sent = turnTo("warp", wheel.warp, 4);
  expect(Math.abs(sent.goal - sent.angle)).toBeCloseTo(Math.PI / 4);
  const rested = settle(sent);
  expect(rested).toMatchObject({ angle: sent.goal, velocity: 0 });
  expect(threadAtNotch("warp", rested)).toBe(4);
  expect(spin(rested, 1 / 60)).toBe(rested);
});

test("a surprise can add whole turns without changing where it lands", () => {
  expect(threadAtNotch("weft", settle(turnTo("weft", wheel.weft, 2, 2)))).toBe(2);
});

test("a slow drag lands on the nearest thread and a flick carries further", () => {
  const nudged = drag(wheel.warp, 0.1, 1);
  expect(nudged.held).toBe(true);
  expect(spin(nudged, 0.1)).toBe(nudged);
  expect(release("warp", nudged).index).toBe(3);
  const flicked = release("warp", drag(wheel.warp, 0.1, 0.01));
  expect(flicked.index).not.toBe(3);
  expect(threadAtNotch("warp", settle(flicked.ring))).toBe(flicked.index);
});

test("a long frame does not throw the ring off", () => {
  const sent = turnTo("warp", wheel.warp, 7);
  expect(Math.abs(spin(sent, 2).angle - sent.goal)).toBeLessThan(0.05);
});

test("finds the ring and the thread under the hand", () => {
  expect([0.2, 0.52, 0.7, 0.9, 1.2].map(ringAt)).toEqual([undefined, "zari", "weft", "warp", undefined]);
  expect(threadAt("warp", wheel.warp, wheel.warp.notch + Math.PI / 4)).toBe(4);
  expect(threadAt("warp", wheel.warp, wheel.warp.notch - Math.PI)).toBe(7);
});
