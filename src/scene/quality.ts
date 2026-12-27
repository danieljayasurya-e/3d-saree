/** Device tier -> cloth detail. Adapted from the real-estate project's scene/perf/quality.ts. */
export type QualityTier = "low" | "standard" | "high";

export interface QualitySettings {
  readonly maxDpr: number;
  readonly segments: readonly [number, number];
}

const SETTINGS: Record<QualityTier, QualitySettings> = {
  low: { maxDpr: 1.25, segments: [180, 70] },
  standard: { maxDpr: 1.75, segments: [240, 95] },
  // Finer than this looks the same, and tiny triangles make the graphics card shade every pixel several times.
  high: { maxDpr: 2, segments: [280, 110] },
};

const FEW_CORES = 4;

export const qualitySettings = (tier: QualityTier): QualitySettings => SETTINGS[tier];

export const lowerTier = (tier: QualityTier): QualityTier => (tier === "high" ? "standard" : "low");

export function initialTier(device: { cores: number; coarsePointer: boolean }): QualityTier {
  if (device.cores <= FEW_CORES) return "low";
  return device.coarsePointer ? "standard" : "high";
}
