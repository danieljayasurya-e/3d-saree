import { describe, expect, test } from "vitest";
import { clothState, SECTIONS, stagePosition, stepAt, toneAt, type SectionId, type StagePosition } from "./silk-director";

const at = (section: SectionId, pinned: number, exit = 0): StagePosition => ({
  section: SECTIONS.indexOf(section),
  pinned,
  exit,
});

describe("stagePosition", () => {
  const boxes = [
    { top: 0, height: 3000 },
    { top: 3000, height: 1200 },
    { top: 4200, height: 2000 },
  ];

  test("measures progress while a section is pinned", () => {
    expect(stagePosition(boxes, 1000, 1000)).toEqual({ section: 0, pinned: 0.5, exit: 0 });
  });

  test("measures the hand-over while the next section scrolls in", () => {
    expect(stagePosition(boxes, 2500, 1000)).toEqual({ section: 0, pinned: 1, exit: 0.5 });
    expect(stagePosition(boxes, 3000, 1000)).toEqual({ section: 1, pinned: 0, exit: 0 });
  });

  test("handles a section shorter than the screen", () => {
    expect(stagePosition([{ top: 0, height: 500 }, { top: 500, height: 500 }], 250, 1000)).toEqual({ section: 0, pinned: 1, exit: 0.5 });
  });

  test("holds still before anything is measured and above the page", () => {
    expect(stagePosition([], 400, 1000)).toEqual({ section: 0, pinned: 0, exit: 0 });
    expect(stagePosition(boxes, -80, 1000)).toEqual({ section: 0, pinned: 0, exit: 0 });
  });
});

describe("stepAt", () => {
  test("rests on each step, then blends into the next", () => {
    expect(stepAt(0, 4)).toEqual({ from: 0, to: 1, blend: 0, active: 0 });
    expect(stepAt(0.3, 4)).toMatchObject({ from: 1, blend: 0, active: 1 });
    expect(stepAt(0.24, 4)).toMatchObject({ from: 0, to: 1, active: 1 });
  });

  test("ends settled on the last step", () => {
    expect(stepAt(1, 4)).toEqual({ from: 3, to: 3, blend: 0, active: 3 });
  });
});

describe("clothState", () => {
  test("covers the screen at the start and hangs at the side by the end of the hero", () => {
    expect(clothState(at("hero", 0), false).pose).toMatchObject({ sweep: 0, lift: 0 });
    expect(clothState(at("hero", 1), false).pose).toMatchObject({ sweep: 1, lift: 0 });
  });

  test.each([false, true])("never jumps between one section and the next (portrait: %s)", (portrait) => {
    SECTIONS.slice(0, -1).forEach((id, index) => {
      const leaving = clothState(at(id, 1, 1), portrait).pose;
      const arriving = clothState(at(SECTIONS[index + 1], 0), portrait).pose;
      expect(leaving).toEqual(arriving);
    });
  });

  test("re-weaves through all four styles, one at a time", () => {
    expect(clothState(at("weaves", 0), false).weave.from).toBe(0);
    expect(clothState(at("weaves", 1), false).weave).toEqual({ from: 3, to: 3, wipe: 0 });
  });

  test("returns to the first weave directly instead of passing through the others", () => {
    expect(clothState(at("weaves", 1, 0.5), false).weave).toMatchObject({ from: 3, to: 0 });
  });

  test("is threads at the start of the craft section and whole cloth at the end", () => {
    expect(clothState(at("craft", 0), false).pose.loom).toBe(0);
    expect(clothState(at("craft", 1), false).pose.loom).toBe(1);
  });

  test("waits as a curtain beside the try-on, then goes up and out of sight for the finale", () => {
    expect(clothState(at("tryon", 0.5), false).pose.sweep).toBeGreaterThan(0.5);
    expect(clothState(at("finale", 0), false).pose.lift).toBe(0);
    for (const portrait of [true, false]) expect(clothState(at("finale", 0.2), portrait).pose.lift).toBeGreaterThan(2.6);
  });
});

describe("toneAt", () => {
  test("is light on both sides while the silk covers the hero", () => {
    expect(toneAt(at("hero", 0), false)).toEqual({ start: "mist", middle: "mist", end: "mist" });
  });

  test("splits when only the right side of the header is over silk", () => {
    expect(toneAt(at("hero", 0.6), false)).toEqual({ start: "ink", middle: "ink", end: "mist" });
    expect(toneAt(at("hero", 1), true)).toEqual({ start: "ink", middle: "ink", end: "mist" });
  });

  test("is light again where the loom's silk hangs behind the name", () => {
    expect(toneAt(at("hero", 1), false)).toEqual({ start: "mist", middle: "ink", end: "mist" });
    // An upright tablet has the wide layout too.
    expect(toneAt(at("hero", 1), true, true)).toEqual({ start: "mist", middle: "ink", end: "mist" });
  });

  test.each(["lookbook"] as const)("is dark over the pale %s", (id) => {
    expect(toneAt(at(id, 0.5), false)).toEqual({ start: "ink", middle: "ink", end: "ink" });
  });

  test.each(["film", "passage", "wall", "occasions"] as const)("is light over the dark %s", (id) => {
    expect(toneAt(at(id, 0.5), false)).toEqual({ start: "mist", middle: "mist", end: "mist" });
  });

  test("follows the studio's own light beside the try-on, on both sides on a phone", () => {
    expect(toneAt(at("tryon", 0.5), false)).toEqual({ start: "studio", middle: "studio", end: "mist" });
    expect(toneAt(at("tryon", 0.5), true)).toEqual({ start: "studio", middle: "studio", end: "studio" });
  });
});
