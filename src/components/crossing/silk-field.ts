/** The silk as a coarse grid: how far each strand is pushed aside, and where the second colour has been woven in. */
export const COLS = 72;
export const ROWS = 40;
const CELLS = COLS * ROWS;

/** Positions are fractions of the loom: `u` from left to right, `v` from the top to the loose ends. */
export interface Place {
  readonly u: number;
  readonly v: number;
}

/** Changed in place: thousands of numbers, sixty times a second. Only this file writes to them. */
export interface SilkField {
  /** Sideways push of the strands, in loom widths. */
  readonly bend: Float32Array;
  readonly speed: Float32Array;
  /** 0 = loose strands, 1 = finished cloth. */
  readonly woven: Float32Array;
  /** How recently the hand was here. */
  readonly fresh: Float32Array;
}

const layer = () => new Float32Array(CELLS);
export const newField = (): SilkField => ({ bend: layer(), speed: layer(), woven: layer(), fresh: layer() });

/** Half the height of the band one pass of the shuttle weaves. */
export const REACH = 0.13;
/** How much cloth a hand makes for each brush-width it travels sideways. */
const YIELD = 1.5;
const DRAG = 0.55;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Draws the weft from one place to another. Only sideways travel weaves; every movement stirs the strands. */
export function stroke(field: SilkField, from: Place, to: Place, aspect: number, seconds: number): void {
  const [du, dv] = [(to.u - from.u) * aspect, to.v - from.v];
  const length = du * du + dv * dv;
  if (length === 0) return;
  const push = Math.min(4, Math.max(-4, (to.u - from.u) / Math.max(seconds, 0.008))) * DRAG;
  for (let i = 0; i < CELLS; i += 1) {
    const x = ((i % COLS) + 0.5) / COLS;
    const y = (Math.floor(i / COLS) + 0.5) / ROWS;
    const [px, py] = [(x - from.u) * aspect, y - from.v];
    const t = clamp((px * du + py * dv) / length);
    const distance = Math.hypot(px - du * t, py - dv * t) / REACH;
    if (distance > 1.7) continue;
    const near = clamp(1.7 - distance);
    field.woven[i] = Math.min(1, field.woven[i] + ((near * Math.abs(du)) / REACH) * YIELD);
    field.fresh[i] = Math.max(field.fresh[i], near * clamp((Math.abs(du) / REACH) * 4));
    field.speed[i] += push * near * (1 - 0.75 * field.woven[i]) * 0.5;
  }
}

const STEP = 1 / 120;
const [HOME, ALONG, BESIDE, CALM] = [26, 2100, 260, 3.4];

/** Strands hang from the top, so they swing like a curtain; cloth moves as one and settles sooner. */
export function swing(field: SilkField, seconds: number): void {
  const { bend, speed, woven, fresh } = field;
  // Whole steps no longer than STEP, so every screen, fast or slow, sees the same swing.
  const steps = Math.ceil(seconds / STEP);
  const step = seconds / steps;
  for (let s = steps; s > 0; s -= 1) {
    for (let i = 0; i < CELLS; i += 1) {
      const col = i % COLS;
      const here = bend[i];
      const above = i >= COLS ? bend[i - COLS] : 0;
      const below = i < CELLS - COLS ? bend[i + COLS] : here;
      const left = col > 0 ? bend[i - 1] : here;
      const right = col < COLS - 1 ? bend[i + 1] : here;
      const pull = (above + below - 2 * here) * ALONG + (left + right - 2 * here) * BESIDE * (1 + 5 * woven[i]) - here * HOME;
      speed[i] = (speed[i] + pull * step) * (1 - (CALM + 5 * woven[i]) * step);
    }
    for (let i = 0; i < CELLS; i += 1) bend[i] += speed[i] * step;
  }
  const fading = Math.exp(-seconds * 1.5);
  for (let i = 0; i < CELLS; i += 1) fresh[i] *= fading;
}

/** Closes the last gaps, spreading out from one place. `progress` runs from 0 to 1. */
export function complete(field: SilkField, from: Place, aspect: number, progress: number): void {
  const reached = progress * (Math.hypot(aspect, 1) + 0.2);
  for (let i = 0; i < CELLS; i += 1) {
    const away = Math.hypot((((i % COLS) + 0.5) / COLS - from.u) * aspect, (Math.floor(i / COLS) + 0.5) / ROWS - from.v);
    field.woven[i] = Math.max(field.woven[i], clamp((reached - away) * 6));
    field.fresh[i] = Math.max(field.fresh[i], Math.exp(-(((reached - away) * 7) ** 2)));
  }
}

export const BANDS = 5;
const bandOf = (row: number) => Math.min(BANDS - 1, Math.floor((row / ROWS) * BANDS));

/** Draws the weft back out, neighbouring bands in opposite directions. `progress` runs from 0 to 1. */
export function unravel(field: SilkField, progress: number): void {
  for (let i = 0; i < CELLS; i += 1) {
    const across = ((i % COLS) + 0.5) / COLS;
    const along = bandOf(Math.floor(i / COLS)) % 2 ? 1 - across : across;
    field.woven[i] = Math.min(field.woven[i], clamp((along - progress * 1.2 + 0.2) * 6));
  }
}

/** The share of each band that is cloth, from the top down. */
export function coverage(field: SilkField): readonly number[] {
  const done = Array.from({ length: BANDS }, () => 0);
  field.woven.forEach((woven, i) => (done[bandOf(Math.floor(i / COLS))] += woven > 0.5 ? 1 : 0));
  return done.map((count) => count / (CELLS / BANDS));
}
