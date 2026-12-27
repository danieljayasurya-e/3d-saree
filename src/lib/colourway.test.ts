import { expect, test } from "vitest";
import { chosenDye, dyeNext, dyeSilk, settledBath, soak } from "./colourway";
import { presets, withThread } from "./mix";

const [peacock, redMix, greenMix] = presets;
const red = { mix: redMix, at: [0.2, 0.8] as const };
const green = { mix: greenMix, at: [0.9, 0.1] as const };

test("a new colour starts where it was dropped and soaks right through", () => {
  let bath = soak(settledBath(peacock), red, 0.016);
  expect(bath).toEqual({ mix: redMix, from: peacock, at: [0.2, 0.8], spread: 0 });
  for (let i = 0; i < 200; i += 1) bath = soak(bath, red, 0.016);
  expect(bath.spread).toBe(1);
});

test("a second choice hurries the first along, then takes its turn", () => {
  const halfway = { ...soak(settledBath(peacock), red, 0), spread: 0.5 };
  expect(soak(halfway, green, 0.1).spread).toBeGreaterThan(soak(halfway, red, 0.1).spread);
  expect(soak({ ...halfway, spread: 1 }, green, 0.1)).toMatchObject({ from: redMix, mix: greenMix, spread: 0 });
});

test("a settled cloth does no work", () => {
  const settled = settledBath(redMix);
  expect(soak(settled, red, 0.016)).toBe(settled);
});

test("remembers the choice and ignores repeats", () => {
  dyeSilk(greenMix, [0.1, 0.1]);
  const first = chosenDye();
  dyeSilk(greenMix, [0.7, 0.7]);
  expect(chosenDye()).toBe(first);
  dyeSilk(peacock, [0.5, 0.5]);
});

test("touching the silk walks through the colourways, and starts again after a visitor's own mix", () => {
  dyeNext([0.5, 0.5]);
  expect(chosenDye().mix).toBe(redMix);
  dyeSilk(withThread(peacock, "zari", 2), [0.5, 0.5]);
  dyeNext([0.5, 0.5]);
  expect(chosenDye().mix).toBe(peacock);
});
