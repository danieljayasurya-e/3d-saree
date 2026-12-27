import { expect, test } from "vitest";
import { colourways, threads } from "@/content/site";
import { findMix, PARTS, presets, surprise, threadName, withThread } from "./mix";

test("every colourway at the top of the page is a mix that can be woven", () => {
  expect(presets).toHaveLength(colourways.length);
  expect(presets.every(Boolean)).toBe(true);
  expect(presets[0]).toMatchObject({ id: "peacock.magenta.gold", name: "Peacock and magenta, gold zari" });
});

test("changing one thread keeps the other two, and the price follows the zari", () => {
  const silver = withThread(presets[0], "zari", 1);
  expect(silver).toMatchObject({ id: "peacock.magenta.silver", price: 24500 });
  expect(threadName(silver, "warp")).toBe("peacock");
  expect(withThread(silver, "zari", 0)).toBe(presets[0]);
});

test("a surprise changes every thread, whatever the dice say", () => {
  for (const roll of [0, 0.5, 0.999999]) {
    const next = surprise(presets[0], () => roll);
    for (const part of PARTS) {
      expect(next.picks[part]).not.toBe(presets[0].picks[part]);
      expect(next.picks[part]).toBeLessThan(threads[part].length);
    }
  }
});

test("only real mixes can be found", () => {
  expect(findMix("peacock.magenta.gold")).toBe(presets[0]);
  for (const id of ["peacock", "peacock.magenta.tin", 4, null, undefined]) expect(findMix(id)).toBeUndefined();
});
