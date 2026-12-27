import { expect, test } from "vitest";
import { initialTier, lowerTier, qualitySettings } from "./quality";

test("phones start on the standard tier", () => {
  expect(initialTier({ cores: 8, coarsePointer: true })).toBe("standard");
});

test("machines with few cores start on the low tier", () => {
  expect(initialTier({ cores: 4, coarsePointer: false })).toBe("low");
});

test("desktops start on the high tier", () => {
  expect(initialTier({ cores: 12, coarsePointer: false })).toBe("high");
});

test("stepping down stops at low", () => {
  expect(lowerTier("high")).toBe("standard");
  expect(lowerTier("standard")).toBe("low");
  expect(lowerTier("low")).toBe("low");
});

test("each lower tier draws less", () => {
  const [high, standard, low] = (["high", "standard", "low"] as const).map(qualitySettings);
  expect(high.maxDpr).toBeGreaterThan(standard.maxDpr);
  expect(standard.maxDpr).toBeGreaterThan(low.maxDpr);
  expect(high.segments[0]).toBeGreaterThan(standard.segments[0]);
  expect(standard.segments[0]).toBeGreaterThan(low.segments[0]);
});
