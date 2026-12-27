import { expect, test } from "vitest";
import { HangingCloth, type ClothHand } from "./hanging-cloth";

const SIZE = { width: 7, height: 3, eye: 8 };
const HOOKS = 2.2;
const FLOOR = -2.4;
const AWAY: ClothHand = { x: 0, y: 0, vx: 0, vy: 0, present: false, down: false };
const at = (x: number, y: number, more: Partial<ClothHand> = {}): ClothHand => ({ ...AWAY, x, y, present: true, ...more });

const hung = () => {
  const cloth = new HangingCloth(SIZE);
  cloth.hang(HOOKS);
  return cloth;
};
const run = (cloth: HangingCloth, seconds: number, hand = AWAY, fps = 60) => {
  for (let t = 0; t < seconds; t += 1 / fps) cloth.step(1 / fps, HOOKS, hand);
};
const middle = (cloth: HangingCloth) => cloth.pointAt(0.5, 0.5);
const hem = (cloth: HangingCloth) => cloth.pointAt(0.5, 1);

test("it hangs to its full length and comes to rest, with its tassels below the hem", () => {
  const cloth = hung();
  run(cloth, 4);
  expect(hem(cloth)[1]).toBeGreaterThan(HOOKS - SIZE.height * 1.06);
  expect(hem(cloth)[1]).toBeLessThan(HOOKS - SIZE.height * 0.9);
  const before = middle(cloth);
  run(cloth, 0.1);
  expect(Math.hypot(...middle(cloth).map((v, i) => v - before[i]))).toBeLessThan(0.06);
  const { count, roots, tips } = cloth.tassels;
  expect(count).toBeGreaterThan(30);
  for (let i = 0; i < count; i++) expect(tips[i * 3 + 1]).toBeLessThan(roots[i * 3 + 1] - 0.2);
});

test("it follows a hand that takes hold of it, and swings back when let go", () => {
  const cloth = hung();
  run(cloth, 2);
  const [x, y] = middle(cloth);
  run(cloth, 0.05, at(x, y, { down: true }));
  run(cloth, 0.8, at(x + 0.5, y + 0.4, { down: true }));
  expect(cloth.held).toBe(true);
  expect(middle(cloth)[0]).toBeGreaterThan(x + 0.3);
  run(cloth, 4);
  expect(cloth.held).toBe(false);
  expect(cloth.slipped).toBe(false);
  expect(middle(cloth)[0]).toBeCloseTo(x, 0);
});

test("a press beside the cloth takes hold of nothing", () => {
  const cloth = hung();
  run(cloth, 0.2, at(4.4, 0, { down: true }));
  run(cloth, 0.2, at(0, 0, { down: true }));
  expect(cloth.held).toBe(false);
});

test("pulled hard it slips off its hooks, and once let go it falls out of sight", () => {
  const cloth = hung();
  run(cloth, 1);
  const [x, y] = middle(cloth);
  run(cloth, 0.05, at(x, y, { down: true }));
  run(cloth, 1.2, at(x, y - 1.9, { down: true }));
  expect(cloth.slipped).toBe(true);
  run(cloth, 1.6);
  expect(cloth.highest).toBeLessThan(FLOOR);
});

test("let go of from the keyboard, it falls without a hand", () => {
  const cloth = hung();
  cloth.letGo();
  run(cloth, 1.8);
  expect(cloth.slipped).toBe(true);
  expect(cloth.highest).toBeLessThan(FLOOR);
});

test("a new one unrolls from the hooks", () => {
  const cloth = new HangingCloth(SIZE);
  cloth.drop(HOOKS);
  expect(hem(cloth)[1]).toBeGreaterThan(HOOKS - 0.5);
  run(cloth, 2);
  expect(cloth.slipped).toBe(false);
  expect(hem(cloth)[1]).toBeLessThan(HOOKS - SIZE.height * 0.85);
});

test.each([[1.95, 3.3], [3.4, 3], [8.5, 2.6]])("a cloth %d wide and %d tall never stays twisted, after opening or after being pulled about", (width, height) => {
  const cloth = new HangingCloth({ ...SIZE, width, height });
  const furthestOut = () => {
    const steps = Array.from({ length: 21 }, (_, i) => i / 20);
    return Math.max(...steps.flatMap((across) => [0.5, 1].map((down) => Math.abs(cloth.pointAt(across, down)[0] - cloth.pointAt(across, 0)[0]))));
  };
  cloth.drop(HOOKS);
  run(cloth, 2.5);
  expect(furthestOut()).toBeLessThan(0.16);
  const [x, y] = cloth.pointAt(0.5, 0.6);
  const reach = 0.3 * Math.min(1, width / 4);
  for (let t = 0; t < 70; t++) cloth.step(1 / 60, HOOKS, at(x + Math.sin(t / 9) * reach, y + Math.sin(t / 13) * 0.25, { down: true }));
  run(cloth, 3.5);
  expect(cloth.slipped).toBe(false);
  expect(furthestOut()).toBeLessThan(0.16);
});

test("a hand brushing past moves it", () => {
  const [still, brushed] = [hung(), hung()];
  run(still, 0.4);
  run(brushed, 0.4, at(0, HOOKS - 1.5, { vx: 5 }));
  expect(middle(brushed)[0]).toBeGreaterThan(middle(still)[0] + 0.02);
});

test("it behaves the same on slow and fast screens, and survives a long pause", () => {
  const [slow, fast] = [hung(), hung()];
  slow.letGo();
  fast.letGo();
  run(slow, 0.5, AWAY, 30);
  run(fast, 0.5, AWAY, 120);
  expect(middle(slow)[1]).toBeCloseTo(middle(fast)[1], 0);
  const cloth = hung();
  cloth.step(30, HOOKS, AWAY);
  run(cloth, 1);
  expect(middle(cloth).every(Number.isFinite)).toBe(true);
});

test("the points for the graphics card carry one extra row and column on every side", () => {
  const cloth = hung();
  const { grid, points } = cloth;
  expect(points).toHaveLength(grid[0] * grid[1] * 4);
  const x = (col: number) => points[(grid[0] + col) * 4];
  expect(x(0)).toBeCloseTo(2 * x(1) - x(2), 4);
});
