import { clamp } from "./motion";

/** The ribbon's height as a share of the screen, and one photo's width with its share of the gold edge, as a share of that. */
export const RIBBON_TALL = 0.66;
export const CELL_WIDE = 0.6;
/** Where the ribbon's middle hangs, down from the top. */
export const RIBBON_MIDDLE = 0.525;

/** Which photo is under a point `x` across the room, or none when it is plain silk. */
export function cellAt(x: number, room: number, cell: number, current: number, count: number): number | undefined {
  const index = Math.round(current + (x - room / 2) / cell);
  return index >= 0 && index < count ? index : undefined;
}

/** How far through the scene a photo comes to the middle. */
export const scrollShare = (index: number, count: number) => clamp(index / (count - 1));

export const ribbonSize = (width: number, height: number) => {
  const tall = Math.min(height * RIBBON_TALL, width * 1.18);
  return { tall, cell: tall * CELL_WIDE };
};
