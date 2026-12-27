import { stepFrom } from "./motion";
import { expect, test } from "vitest";
import { occasions, passage, ribbon, wall } from "@/content/looks";
import { findMix } from "@/lib/mix";
import { damp, wrap } from "./motion";
import { bendAt, bestDepth, hangPhoto, nearestPhoto, progressTo, travelAt } from "./passage-layout";
import { besidePallu, drawnAt, palluAt, progressFor, swayAt } from "./pallu";
import { shuttleShape } from "@/components/film/shuttle";
import { cellAt, scrollShare } from "./ribbon-layout";
import { wallPlan } from "./wall-layout";

test.each([true, false])("each photo in the passage can be walked to, and is then the nearest (tall screen: %s)", (tall) => {
  passage.looks.forEach((_, i) => {
    const travel = travelAt(progressTo(i, 12, tall), 12, tall);
    expect(nearestPhoto(travel, 12, tall)).toBe(i);
    expect(hangPhoto(i, travel, tall).depth).toBeCloseTo(bestDepth(tall));
  });
  expect(progressTo(0, 12, tall)).toBeGreaterThan(0);
  expect(progressTo(11, 12, tall)).toBeLessThan(1);
});

test("the passage starts straight ahead of the visitor wherever they stand", () => {
  expect(Math.hypot(bendAt(0, 9).x, bendAt(0, 9).y)).toBeCloseTo(0);
  expect(Math.abs(bendAt(0.1, 9).x)).toBeLessThan(0.001);
});

test("a day rests, is drawn past without jumping, and can be scrolled back to", () => {
  expect(drawnAt(0, 5)).toBe(0);
  expect(drawnAt(1, 5)).toBe(4);
  for (const drawn of [0, 0.4, 1, 2.75, 4]) expect(drawnAt(progressFor(drawn, 5), 5)).toBeCloseTo(drawn);
  for (let p = 0; p < 1; p += 0.002) expect(drawnAt(p + 0.002, 5) - drawnAt(p, 5)).toBeLessThan(0.02);
});

test.each([[1440, 900], [390, 844], [2560, 1080]])("the pallu starts beyond one side of a %i by %i screen and ends beyond the other, however it sways", (width, height) => {
  for (const time of [0, 1.7, 4.2, 9]) {
    for (const swing of [-1, 0, 1]) {
      const [start, end] = [0, 1].map((part) => palluAt(part, width, height, { peek: 0, time, swing }));
      for (let along = -start.pull.y * width; along <= start.pull.x * height; along += 20) {
        expect(start.front + swayAt(start, along, height)).toBeGreaterThan(width * start.pull.x + height * start.pull.y - 1);
        expect(end.back + end.fringe + swayAt(end, along, height)).toBeLessThan(1);
      }
    }
  }
});

test("the waiting pallu shows its edge, and words are clipped along both sides of it", () => {
  const still = { time: 0, swing: 0 };
  expect(palluAt(0, 1440, 900, { ...still, peek: 1 }).front).toBeLessThan(palluAt(0, 1440, 900, { ...still, peek: 0 }).front - 100);
  const pallu = { pull: { x: 1, y: 0 }, front: 500, back: 900, fringe: 50, ...still };
  const corners = (side: "before" | "after") => besidePallu(pallu, side, 1440, 900).match(/-?[\d.]+px -?[\d.]+px/g)!.map((pair) => pair.split(" ").map(parseFloat));
  const [before, after] = [corners("before"), corners("after")];
  expect(before.slice(0, -2).every(([x]) => x > 460 && x < 540)).toBe(true);
  expect(after.slice(0, -2).every(([x]) => x > 890 && x < 970)).toBe(true);
  expect([before.at(-1)![0], after.at(-1)![0]]).toEqual([-6000, 6000]);
});

test("wrap keeps a tile inside its band without losing its place", () => {
  expect(wrap(30, 100)).toBe(30);
  expect(wrap(80, 100)).toBe(-20);
  expect(wrap(-260, 100)).toBe(40);
});

test("damp lands in the same place at any frame rate", () => {
  expect(damp(damp(0, 1, 5, 0.02), 1, 5, 0.02)).toBeCloseTo(damp(0, 1, 5, 0.04));
});

test.each([[1440, 900], [1920, 1080], [2560, 1080], [390, 640], [1024, 1366]])("the wall repeats only out of sight at %ix%i", (width, height) => {
  const { tile, band } = wallPlan(width, height);
  expect(band.x).toBeGreaterThanOrEqual(width + tile.width);
  expect(band.y).toBeGreaterThanOrEqual(height + tile.height);
});

test("a press on the ribbon finds the photo under it, and none on the plain ends", () => {
  expect(cellAt(700, 1400, 300, 3, 8)).toBe(3);
  expect(cellAt(1000, 1400, 300, 3, 8)).toBe(4);
  expect(cellAt(200, 1400, 300, 0, 8)).toBeUndefined();
  expect(scrollShare(7, 8)).toBe(1);
  expect(scrollShare(-4, 8)).toBe(0);
});

test("the shuttle is pointed when shut and a full rectangle when open", () => {
  expect(shuttleShape(0)).toMatch(/^polygon\(33\.00% 50\.00%/);
  expect(shuttleShape(1)).toMatch(/^polygon\(0\.00% 0\.00%.*100\.00% 100\.00%/);
});

test("every occasion can be tried on, and no photo is used twice", () => {
  occasions.days.forEach((day) => expect(findMix(day.mix)).toBeDefined());
  const files = [...ribbon.looks, ...passage.looks, ...wall.looks, ...occasions.days.map((day) => day.look)].map((look) => look.file);
  expect(new Set(files).size).toBe(files.length);
});

test("quick presses of Next add up, and an old request is forgotten", () => {
  const once = stepFrom(null, 2, 1, 12, 1000);
  expect(once.index).toBe(3);
  expect(stepFrom(once, 2, 1, 12, 1200).index).toBe(4);
  expect(stepFrom(once, 7, 1, 12, 9000).index).toBe(8);
  expect(stepFrom(null, 11, 1, 12, 0).index).toBe(11);
});
