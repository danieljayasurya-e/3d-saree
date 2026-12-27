import { expect, test } from "vitest";
import { flightSeconds, isAimed, pathPoint, spring, throwSpeed } from "./flight-path";

const mouth = { x: 1000, y: 100 };
const hand = { x: 300, y: 500 };

test("a throw towards the bag counts, one away from it or a slow one does not", () => {
  expect(isAimed(hand, { x: 1400, y: -900 }, mouth)).toBe(true);
  expect(isAimed(hand, { x: -1400, y: 300 }, mouth)).toBe(false);
  expect(isAimed(hand, { x: 100, y: -60 }, mouth)).toBe(false);
});

test("letting go beside the bag counts without any speed", () => {
  expect(isAimed({ x: 960, y: 160 }, { x: 0, y: 0 }, mouth)).toBe(true);
});

test("measures a throw from its last moments only", () => {
  const samples = [
    { x: 0, y: 0, time: 0 },
    { x: 100, y: 0, time: 900 },
    { x: 140, y: -20, time: 940 },
    { x: 180, y: -40, time: 980 },
  ];
  const speed = throwSpeed(samples, 985);
  expect(speed.x).toBeGreaterThan(0);
  expect(speed.y).toBeLessThan(0);
});

test("still measures a throw when a busy page reported only two moves", () => {
  const speed = throwSpeed([{ x: 0, y: 0, time: 0 }, { x: 50, y: 0, time: 100 }], 180);
  expect(speed.x).toBeCloseTo(500);
});

test("a hand that stopped before letting go is not throwing", () => {
  expect(throwSpeed([{ x: 0, y: 0, time: 0 }, { x: 300, y: 0, time: 100 }], 700)).toEqual({ x: 0, y: 0 });
  expect(throwSpeed([], 0)).toEqual({ x: 0, y: 0 });
});

test("flies from the hand, over the mouth, straight down into the bag", () => {
  const [over, inside, speed] = [{ x: 1000, y: -200 }, { x: 1000, y: 200 }, { x: 900, y: -900 }];
  const at = (t: number) => pathPoint(hand, speed, over, inside, 0.6, t);
  expect(at(0)).toEqual(hand);
  expect(at(1).x).toBeCloseTo(inside.x);
  expect(at(1).y).toBeCloseTo(inside.y);
  expect(at(0.8).x).toBeCloseTo(inside.x);
  expect(at(0.8).y).toBeLessThan(mouth.y);
});

test("a harder throw arrives sooner, within limits", () => {
  const calm = flightSeconds(hand, mouth, { x: 0, y: 0 });
  const hard = flightSeconds(hand, mouth, { x: 9000, y: 0 });
  expect(calm).toBeLessThanOrEqual(0.75);
  expect(hard).toBeLessThan(calm);
  expect(hard).toBeGreaterThanOrEqual(0.42);
});

test("the spring settles on its target, even with slow frames", () => {
  let body = { x: 0, y: 0, vx: 4000, vy: 0 };
  for (let i = 0; i < 80; i += 1) body = spring(body, mouth, 520, 34, 0.1);
  expect(body.x).toBeCloseTo(mouth.x, 0);
  expect(body.y).toBeCloseTo(mouth.y, 0);
});
