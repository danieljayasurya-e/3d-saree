/** How the folded saree moves: following a hand, being thrown, and finding the mouth of the bag. */

export interface Point {
  readonly x: number;
  readonly y: number;
}
export interface Sample extends Point {
  /** Milliseconds. */
  readonly time: number;
}
/** Something with a place and a speed, in pixels and seconds. */
export interface Body extends Point {
  readonly vx: number;
  readonly vy: number;
}

/** Slower than this is putting it down, not throwing it. */
const THROW_SPEED = 380;
/** Dropped this close to the mouth, it goes in. */
const CATCH_REACH = 130;
/** Only the last moments before letting go count towards a throw. */
const THROW_WINDOW_MS = 140;
/** The part of the flight after which it only falls. */
const STRAIGHT_FROM = 0.78;

/** One step of a spring. The damping never overshoots zero, so a slow frame cannot make it explode. */
export function spring(body: Body, to: Point, stiffness: number, damping: number, seconds: number): Body {
  const slow = 1 / (1 + damping * seconds);
  const vx = (body.vx + (to.x - body.x) * stiffness * seconds) * slow;
  const vy = (body.vy + (to.y - body.y) * stiffness * seconds) * slow;
  return { x: body.x + vx * seconds, y: body.y + vy * seconds, vx, vy };
}

export function throwSpeed(samples: readonly Sample[], now: number): Point {
  const recent = samples.filter(({ time }) => now - time <= THROW_WINDOW_MS);
  const last = recent[recent.length - 1];
  // A busy page reports few moves, so the one just before the window counts too.
  const first = samples[Math.max(0, samples.length - recent.length - 1)];
  if (!last || first === last) return { x: 0, y: 0 };
  const seconds = Math.max(0.008, (last.time - first.time) / 1000);
  return { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds };
}

/** True if it was dropped at the bag, or thrown roughly towards it. */
export function isAimed(from: Point, speed: Point, mouth: Point): boolean {
  const [dx, dy] = [mouth.x - from.x, mouth.y - from.y];
  const distance = Math.hypot(dx, dy);
  if (distance < CATCH_REACH) return true;
  const pace = Math.hypot(speed.x, speed.y);
  if (pace < THROW_SPEED) return false;
  const straight = (dx * speed.x + dy * speed.y) / (distance * pace);
  // About 40 degrees either way: a throw by thumb is rarely straight.
  return straight > 0.76;
}

/** Leaves with the speed it was given, rises over the mouth and drops in. */
export function pathPoint(from: Point, speed: Point, over: Point, goal: Point, seconds: number, t: number): Point {
  const curve = (at: number, a: number, push: number, b: number, c: number) => {
    const u = 1 - at;
    return u ** 3 * a + 3 * u * u * at * (a + (push * seconds) / 3) + 3 * u * at * at * b + at ** 3 * c;
  };
  // Sideways movement is over first, so it comes down straight between the two sides of the bag.
  const across = Math.min(1, t / STRAIGHT_FROM);
  return { x: curve(across, from.x, speed.x * STRAIGHT_FROM, over.x, goal.x), y: curve(t, from.y, speed.y, over.y, goal.y) };
}

export function flightSeconds(from: Point, goal: Point, speed: Point): number {
  const distance = Math.hypot(goal.x - from.x, goal.y - from.y);
  const calm = Math.min(0.75, 0.5 + distance / 3600);
  return Math.max(0.42, calm - Math.hypot(speed.x, speed.y) / 14000);
}
