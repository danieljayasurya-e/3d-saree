/** The wheel of wound silk behind her: where its rings are and how they turn. Angles grow clockwise from 3 o'clock. */
import { threads } from "@/content/site";
import { PARTS, type Part } from "@/lib/mix";

const TURN = Math.PI * 2;

/** Inner and outer edge of each ring, as fractions of the wheel's radius. */
export const RINGS: Record<Part, readonly [number, number]> = {
  warp: [0.795, 1],
  weft: [0.6, 0.77],
  zari: [0.485, 0.575],
};

/** Where the chosen thread of each ring comes to rest: beside her shoulder, clear of her and in the order of the words. */
export const NOTCHES: Readonly<Record<Part, number>> = { warp: -0.46, weft: -0.32, zari: -0.15 };

export interface Ring {
  readonly angle: number;
  readonly velocity: number;
  /** Where the chosen thread should come to rest. */
  readonly notch: number;
  readonly held: boolean;
  /** Whole extra turns still to be made before settling. */
  readonly goal: number;
}
export type Wheel = Readonly<Record<Part, Ring>>;

const stepOf = (part: Part) => TURN / threads[part].length;
const wrap = (angle: number) => angle - TURN * Math.round(angle / TURN);

/** The ring angle that brings a thread to the notch, by the shortest way round. */
const goalFor = (part: Part, index: number, notch: number, near: number) => near + wrap(notch - index * stepOf(part) - near);

export function restingWheel(picks: Readonly<Record<Part, number>>, notches: Readonly<Record<Part, number>>): Wheel {
  const ring = (part: Part): Ring => {
    const angle = goalFor(part, picks[part], notches[part], 0);
    return { angle, velocity: 0, notch: notches[part], held: false, goal: angle };
  };
  return { warp: ring("warp"), weft: ring("weft"), zari: ring("zari") };
}

/** The thread sitting at a given angle on the ring. */
export function threadAt(part: Part, ring: Ring, angle: number): number {
  const count = threads[part].length;
  return ((Math.round((angle - ring.angle) / stepOf(part)) % count) + count) % count;
}
export const threadAtNotch = (part: Part, ring: Ring): number => threadAt(part, ring, ring.notch);

/** Which ring a point is on; `distance` is in wheel radiuses from the centre. */
export const ringAt = (distance: number): Part | undefined => PARTS.find((part) => distance >= RINGS[part][0] - 0.012 && distance <= RINGS[part][1] + 0.012);

/** Sends the ring to a thread, with whole extra turns for show. */
export function turnTo(part: Part, ring: Ring, index: number, turns = 0): Ring {
  return { ...ring, held: false, goal: goalFor(part, index, ring.notch, ring.angle) + turns * TURN };
}

export function drag(ring: Ring, by: number, seconds: number): Ring {
  const speed = by / Math.max(seconds, 0.008);
  return { ...ring, held: true, angle: ring.angle + by, velocity: ring.velocity * 0.6 + speed * 0.4 };
}

/** How far a flick carries, in seconds of its speed. */
const CARRY = 0.22;
const FASTEST = 14;

/** Lets go: the thread nearest to where the flick would carry the ring. */
export function release(part: Part, ring: Ring): { readonly ring: Ring; readonly index: number } {
  const velocity = Math.min(FASTEST, Math.max(-FASTEST, ring.velocity));
  const landing = ring.angle + velocity * CARRY;
  const index = threadAtNotch(part, { ...ring, angle: landing });
  return { index, ring: { ...ring, velocity, held: false, goal: goalFor(part, index, ring.notch, landing) } };
}

const STIFFNESS = 46;
const DAMPING = 11.5;
const LONGEST_STEP = 1 / 60;

/** One frame of a slightly underdamped spring, so a ring settles with a small overshoot. */
export function spin(ring: Ring, seconds: number): Ring {
  if (ring.held || (ring.angle === ring.goal && ring.velocity === 0)) return ring;
  let { angle, velocity } = ring;
  for (let left = seconds; left > 0; left -= LONGEST_STEP) {
    const step = Math.min(left, LONGEST_STEP);
    velocity += ((ring.goal - angle) * STIFFNESS - velocity * DAMPING) * step;
    angle += velocity * step;
  }
  const settled = Math.abs(ring.goal - angle) < 0.0004 && Math.abs(velocity) < 0.002;
  return settled ? { ...ring, angle: ring.goal, velocity: 0 } : { ...ring, angle, velocity };
}
