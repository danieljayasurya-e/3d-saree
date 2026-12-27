import { clamp } from "./motion";

/** The share of the scroll between two days on which nothing moves, so each one can be looked at. */
const REST = 0.34;
/** The pallu is drawn towards the left and a little upwards. */
const LEAN = 0.16;
const LENGTH = Math.hypot(1, LEAN);
const PULL = { x: 1 / LENGTH, y: LEAN / LENGTH } as const;

/** How many days have been drawn past, from the scroll through the scene. */
export function drawnAt(progress: number, count: number): number {
  const q = clamp((progress - 0.02) / 0.94) * (count - 1);
  const whole = Math.min(count - 2, Math.floor(q));
  return whole + clamp((q - whole - REST / 2) / (1 - REST));
}

/** The scroll at which this many days have been drawn past. */
export function progressFor(drawn: number, count: number): number {
  const whole = Math.floor(drawn);
  const part = drawn - whole;
  const q = part === 0 ? whole : whole + REST / 2 + part * (1 - REST);
  return 0.02 + (q / (count - 1)) * 0.94;
}

/** The loose end of a saree on its way across the screen. Lengths are CSS pixels from the top left. */
export interface Pallu {
  /** The direction from its leading edge to its fringe. */
  readonly pull: { readonly x: number; readonly y: number };
  /** Its leading edge and its woven end, measured along `pull` before it sways. */
  readonly front: number;
  readonly back: number;
  readonly fringe: number;
  readonly time: number;
  /** How far the hem trails behind the top, from -1 to 1. */
  readonly swing: number;
}

const WAVES = { slow: 0.024, quick: 0.01, swing: 0.26 } as const;

/** How far the cloth's edges stand off a straight line, `along` pixels down it. `sway` in cloth-shader.ts is the same sum. */
export function swayAt({ time, swing }: Pick<Pallu, "time" | "swing">, along: number, height: number): number {
  const l = along / height;
  return height * (WAVES.slow * Math.sin(l * 2.6 + time * 0.9) + WAVES.quick * Math.sin(l * 6.1 - time * 1.3) + WAVES.swing * swing * (l - 0.3));
}

/** `part` runs from 0, off one side, to 1, off the other. `peek` brings its edge into view while it waits. */
export function palluAt(part: number, width: number, height: number, moving: { peek: number; time: number; swing: number }): Pallu {
  const { peek, time, swing } = moving;
  const far = width * PULL.x + height * PULL.y;
  const size = Math.min(width, height * 1.4);
  const across = size * 0.56;
  const fringe = size * 0.1;
  const slack = height * (WAVES.slow + WAVES.quick + WAVES.swing * Math.abs(swing)) + size * 0.04;
  const start = far + slack - peek * (slack + size * 0.1) * (1 - clamp(part * 8));
  const end = -(across + fringe + slack);
  const front = start + (end - start) * part;
  return { pull: PULL, front, back: front + across, fringe, time, swing };
}

/** A clip-path for the part of the screen on one side of the pallu, following its edge. */
export function besidePallu(pallu: Pallu, side: "before" | "after", width: number, height: number): string {
  const { pull, front, back, fringe } = pallu;
  const edge = side === "before" ? front + 4 : back + fringe * 0.6;
  const away = side === "before" ? -6000 : 6000;
  const [from, to] = [-pull.y * width - 40, pull.x * height + 40];
  const point = (across: number, along: number) => `${(pull.x * across - pull.y * along).toFixed(1)}px ${(pull.y * across + pull.x * along).toFixed(1)}px`;
  const steps = 16;
  const hem = Array.from({ length: steps + 1 }, (_, i) => {
    const along = from + ((to - from) * i) / steps;
    return point(edge + swayAt(pallu, along, height), along);
  });
  return `polygon(${[...hem, point(away, to), point(away, from)].join(", ")})`;
}
