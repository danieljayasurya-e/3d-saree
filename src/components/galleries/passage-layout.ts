import { clamp } from "./motion";

/** Lengths are in the passage's own units; the roll of silk is 6 across. */
export const ROLL_RADIUS = 3;
export const PHOTO_TALL = 2.3;
const FIRST = 6;
const GAP = 1.85;
/** Silk still to come after the last photo has been seen. */
const TAIL = 1.9;

/** How far ahead a photo is when it is seen best. A tall screen is narrow, so there it is further away. */
export const bestDepth = (tall: boolean) => (tall ? 4.1 : 2.75);

const travelTo = (index: number, tall: boolean) => FIRST + index * GAP - bestDepth(tall);
const wholeWay = (count: number, tall: boolean) => travelTo(count - 1, tall) + TAIL;

export const travelAt = (progress: number, count: number, tall: boolean) => progress * wholeWay(count, tall);
/** How far through the scene a photo is seen best. */
export const progressTo = (index: number, count: number, tall: boolean) => travelTo(index, tall) / wholeWay(count, tall);
export const nearestPhoto = (travel: number, count: number, tall: boolean) =>
  clamp(Math.round((travel + bestDepth(tall) - FIRST) / GAP), 0, count - 1);

/** The roll is not straight: where its middle lies at a depth, seen from someone facing along it. Kept in step with the shader. */
export function bendAt(depth: number, travel: number): { x: number; y: number } {
  const here = travel;
  const there = travel + depth;
  return {
    x: 1.7 * (Math.sin(there * 0.15) - Math.sin(here * 0.15) - depth * 0.15 * Math.cos(here * 0.15)),
    y: 0.8 * (Math.sin(there * 0.11 + 1) - Math.sin(here * 0.11 + 1) - depth * 0.11 * Math.cos(here * 0.11 + 1)),
  };
}

const HEIGHTS = [0.14, -0.12, -0.02, 0.18, -0.16, 0.06];

/** Photos hang on both sides, turned to whoever is coming, and swing out of the way as they are passed. */
export function hangPhoto(index: number, travel: number, tall: boolean) {
  const side = index % 2 === 0 ? 1 : -1;
  const depth = FIRST + index * GAP - travel;
  const bend = bendAt(depth, travel);
  const passing = 1 - clamp((depth - 0.5) / (bestDepth(tall) - 0.5));
  const away = clamp((depth - 2.4) / 8);
  return {
    depth,
    x: side * ((tall ? 0.36 : 1.62) + passing * passing * (tall ? 2.6 : 1.5)) + bend.x,
    y: (tall ? side * 0.62 : HEIGHTS[index % HEIGHTS.length]) + bend.y,
    turn: -side * (tall ? 0.1 + away * 0.5 : 0.3 + away * 0.75) - side * passing * 0.5,
  };
}
