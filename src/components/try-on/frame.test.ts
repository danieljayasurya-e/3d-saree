import { expect, test } from "vitest";
import { frameFigure, isOnHer } from "./frame";

test.each([
  ["a wide screen", 1440, 900, 0.31],
  ["a phone", 390, 470, 0.5],
  ["a very narrow canvas", 200, 900, 0.5],
])("she and the wheel fit on %s, head to hem, with floor under her", (_, width, height, centre) => {
  const { top, height: tall, width: broad, wheel } = frameFigure(width, height, centre);
  expect(top).toBeGreaterThan(0);
  expect(top + tall).toBeLessThan(height);
  expect(top + tall).toBeGreaterThan(height * 0.95);
  expect(broad / tall).toBeCloseTo(1080 / 3863);
  expect(wheel.x).toBeCloseTo(width * centre);
  // The whole wheel, with air above it, or the section before looks as if it were lying on top.
  expect(wheel.y - wheel.radius).toBeGreaterThan(height * 0.03);
  expect(wheel.radius * 2).toBeLessThan(width);
});

test("tells her apart from the wheel behind her", () => {
  const frame = frameFigure(1440, 900, 0.31);
  const { x, y, radius } = frame.wheel;
  expect(isOnHer(frame, x, y + radius * 0.5)).toBe(true);
  expect(isOnHer(frame, x + radius * 0.9, y)).toBe(false);
  expect(isOnHer(frame, x - radius * 0.68, y)).toBe(false);
});
