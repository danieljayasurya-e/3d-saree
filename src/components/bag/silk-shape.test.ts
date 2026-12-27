import { expect, test } from "vitest";
import { centreLine, CLOTH_HEIGHT, createMesh, halved, shapeSilk, type Pose } from "./silk-shape";

const FLAT: Pose = { gather: 0.86, turn: 0, halve: 0, gap: 0.07, billow: 0, pitch: 0, yaw: 0, roll: 0 };
const FOLDED: Pose = { ...FLAT, gather: Math.PI / 2, turn: Math.PI / 2, halve: 1, gap: 0.026 };
const NO_PULL = { gripX: 0, gripY: 0, x: 0, y: 0, droop: 0 };

const extent = (values: Float32Array) => Math.max(...values) - Math.min(...values);
const size = (pose: Pose, pull = NO_PULL) => {
  const mesh = createMesh();
  shapeSilk(mesh, pose, pull, 0);
  const axis = (offset: number) => extent(mesh.points.filter((_, i) => i % 3 === offset));
  return { mesh, width: axis(0), height: axis(1), depth: axis(2) };
};

test("pleating gathers a long cloth into a stack one pleat wide", () => {
  expect(extent(centreLine(FLAT, 0).x)).toBeGreaterThan(4);
  const stack = centreLine(FOLDED, 0);
  expect(extent(stack.x)).toBeGreaterThan(0.95);
  expect(extent(stack.x)).toBeLessThan(1.15);
  expect(extent(stack.z)).toBeLessThan(0.25);
});

test("the front pleat stays in front of the rest", () => {
  const { z } = centreLine(FOLDED, 0);
  expect(z[4]).toBeCloseTo(Math.max(...z), 1);
});

test("the folded saree is about half as tall as the cloth", () => {
  expect(size(FLAT).height).toBeCloseTo(CLOTH_HEIGHT, 0);
  const { height, width } = size(FOLDED);
  expect(height).toBeLessThan(CLOTH_HEIGHT * 0.65);
  expect(height).toBeGreaterThan(width);
});

test("the top half goes round the layers inside it and lies behind them", () => {
  expect(halved(-0.5, 0.1, 1)).toEqual([-0.5, 0.1]);
  const [y, z] = halved(1, 0.1, 1);
  expect(y).toBeLessThan(0);
  expect(z).toBeLessThan(0);
});

test("every point faces somewhere, and pulling bends the cloth without breaking it", () => {
  const { mesh, width } = size(FOLDED, { gripX: 0.4, gripY: 0.4, x: 0.5, y: -0.4, droop: 0.35 });
  expect(mesh.points.every(Number.isFinite)).toBe(true);
  expect(mesh.normals.every(Number.isFinite)).toBe(true);
  expect(width).toBeLessThan(2.2);
});
