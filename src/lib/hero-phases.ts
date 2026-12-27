export interface HeroPhases {
  /** 0 = silk covers the screen, 1 = gathered into pleats at the side. */
  readonly sweep: number;
  readonly headline: number;
  readonly copy: number;
}

const between = (value: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (value - from) / (to - from)));

const easeInOut = (t: number) => t * t * (3 - 2 * t);

/** Maps hero scroll progress (0–1) to every value the scene and the page animate from. */
export function heroPhases(progress: number): HeroPhases {
  return {
    sweep: easeInOut(between(progress, 0.08, 0.85)),
    headline: 1 - between(progress, 0.04, 0.26),
    copy: between(progress, 0.68, 0.92),
  };
}
