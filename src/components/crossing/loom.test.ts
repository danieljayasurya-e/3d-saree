import { describe, expect, test, vi } from "vitest";
import { createLoom } from "./loom";
import { BANDS, COLS, coverage, newField, stroke, swing } from "./silk-field";

const ASPECT = 1.5;
const FRAME = 1 / 60;
const run = (loom: ReturnType<typeof createLoom>, seconds: number) => {
  let view = loom.advance(FRAME, ASPECT);
  for (let t = FRAME; t < seconds; t += FRAME) view = loom.advance(FRAME, ASPECT);
  return view;
};
const total = (field: ReturnType<typeof newField>) => coverage(field).reduce((sum, share) => sum + share, 0) / BANDS;

describe("the silk", () => {
  test("a hand going sideways weaves; one going up and down only stirs", () => {
    const [across, down] = [newField(), newField()];
    stroke(across, { u: 0, v: 0.5 }, { u: 1, v: 0.5 }, ASPECT, 0.3);
    stroke(down, { u: 0.5, v: 0 }, { u: 0.5, v: 1 }, ASPECT, 0.3);
    expect(coverage(across)[2]).toBe(1);
    expect(coverage(across)[0]).toBe(0);
    expect(total(down)).toBe(0);
  });

  test("swings alike on slow and very fast screens", () => {
    const [slow, fast] = [30, 360].map((rate) => {
      const field = newField();
      field.speed.fill(1);
      for (let i = 0; i < rate / 5; i += 1) swing(field, 1 / rate);
      return field.bend[COLS * 20 + 30];
    });
    expect(fast).toBeGreaterThan(0.02);
    expect(Math.abs(fast - slow) / slow).toBeLessThan(0.15);
  });

  test("strands swing after the hand has gone and come to rest", () => {
    const field = newField();
    stroke(field, { u: 0.4, v: 0.6 }, { u: 0.5, v: 0.6 }, ASPECT, 0.05);
    const widest = () => Math.max(...field.bend.map(Math.abs));
    swing(field, 0.1);
    const early = widest();
    expect(early).toBeGreaterThan(0.005);
    expect(early).toBeLessThan(0.3);
    swing(field, 6);
    expect(widest()).toBeLessThan(early / 50);
  });
});

describe("the loom", () => {
  test("each throw fills the next empty band, and enough of them finish the cloth", () => {
    const onStage = vi.fn();
    const loom = createLoom(onStage);
    loom.throwShuttle();
    const first = run(loom, 1);
    expect(coverage(first.field)[0]).toBeGreaterThan(0.9);
    expect(first.stage).toBe("weaving");
    for (let i = 1; i < BANDS; i += 1) {
      loom.throwShuttle();
      run(loom, 1);
    }
    const last = run(loom, 4);
    expect(last.stage).toBe("finished");
    expect(total(last.field)).toBe(1);
    expect(last.free).toBeGreaterThan(0.95);
    expect(onStage.mock.calls.flat()).toEqual(["finishing", "finished"]);
  });

  test("quick presses are not lost", () => {
    const loom = createLoom(() => {});
    for (let i = 0; i < BANDS; i += 1) loom.throwShuttle();
    expect(run(loom, 3).stage).toBe("finished");
  });

  test("the shuttle follows a hand and weaves where it goes, then leaves with it", () => {
    const loom = createLoom(() => {});
    loom.hand({ u: 0.1, v: 0.5 });
    run(loom, 0.2);
    loom.hand({ u: 0.9, v: 0.5 });
    const view = run(loom, 0.6);
    expect(view.shuttle.u).toBeCloseTo(0.9, 1);
    expect(view.shuttle.shown).toBeGreaterThan(0.9);
    expect(coverage(view.field)[2]).toBeGreaterThan(0.6);
    loom.hand(null);
    expect(run(loom, 1.5).shuttle.shown).toBeLessThan(0.05);
  });

  test("starting again draws the weft out, but only from finished cloth", () => {
    const loom = createLoom(() => {});
    loom.throwShuttle();
    run(loom, 1);
    loom.restart();
    expect(run(loom, 0.1).stage).toBe("weaving");
    for (let i = 1; i < BANDS; i += 1) loom.throwShuttle();
    run(loom, 3);
    loom.restart();
    const view = run(loom, 2);
    expect(view.stage).toBe("weaving");
    expect(total(view.field)).toBe(0);
  });

  test("answers a press at any moment: the next colour while closing, a throw while unravelling", () => {
    const onStage = vi.fn();
    const loom = createLoom(onStage);
    for (let i = 0; i < 5; i += 1) loom.throwShuttle();
    while (onStage.mock.lastCall?.[0] !== "finishing") loom.advance(FRAME, ASPECT);
    loom.restart();
    expect(onStage).toHaveBeenLastCalledWith("unravelling");
    loom.throwShuttle();
    expect(total(run(loom, 2.4).field)).toBeGreaterThan(0.12);
  });
});
