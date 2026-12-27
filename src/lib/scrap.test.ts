import { expect, test } from "vitest";
import { presets } from "./mix";
import { dyePixels } from "./scrap";

/** One unit of thread, coded as sqrt(amount / 4). */
const FULL = 128;
const BODY = [FULL, 0, 0, 255];
const EDGING = [0, FULL, 0, 255];
const ZARI = [0, 0, FULL, 255];
const dye = (pixel: number[], silk = presets[0].silk) => Array.from(dyePixels(Uint8ClampedArray.from(pixel), silk));

test("the body takes the warp colour and the edging takes the weft", () => {
  const [r, g, b] = dye(BODY);
  expect(b).toBeGreaterThan(r);
  expect(g).toBeGreaterThan(r);
  const edging = dye(EDGING);
  expect(edging[0]).toBeGreaterThan(edging[1]);
  expect(edging[0]).toBeGreaterThan(edging[2]);
});

test("metal thread turns gold or silver", () => {
  const gold = dye(ZARI);
  expect(gold[0] - gold[2]).toBeGreaterThan(60);
  const silver = dye(ZARI, presets[5].silk);
  expect(Math.abs(silver[0] - silver[2])).toBeLessThan(40);
});

test("leaves the original pixels alone and keeps their transparency", () => {
  const pixels = Uint8ClampedArray.from([...BODY.slice(0, 3), 90]);
  expect(dyePixels(pixels, presets[0].silk)[3]).toBe(90);
  expect(Array.from(pixels)).toEqual([FULL, 0, 0, 90]);
});
