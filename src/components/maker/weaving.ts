/** The sums behind the weaver's picture. `woven` runs from 0, all loose thread, to 1, whole cloth. */
export const YARDS = 6;
/** Throws of the shuttle from the first row to the last. */
export const PICKS = 26;
/** The picture is whole a little before the section lets go, so it can be looked at. */
const WOVEN_BY = 0.86;
/** One press of the reed, or of an arrow key. */
export const PRESS = 0.2;
export const NUDGE = 1 / 24;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export const wovenAt = (scrolled: number) => clamp(scrolled / WOVEN_BY);
export const scrolledAt = (woven: number) => clamp(woven) * WOVEN_BY;

export const yardsAt = (woven: number) => Math.round(clamp(woven) * YARDS * 10) / 10;

/** Height of the cloth's edge as a fraction of the picture. On tall screens the words start on finished cloth. */
export function edgeAt(woven: number, tall: boolean): number {
  const start = tall ? 0.44 : 0.07;
  return start + (1.16 - start) * clamp(woven);
}

/** How far the cloth moves when the reed is dragged across part of the picture. */
export const wovenByDrag = (from: number, dragged: number, tall: boolean) => clamp(from + dragged / (edgeAt(1, tall) - edgeAt(0, tall)));

/** Each throw: the shuttle crosses while the reed is up, then the reed beats the row home. */
export function beat(woven: number): { across: number; lift: number; leftToRight: boolean } {
  const throws = clamp(woven) * PICKS;
  const pick = Math.min(PICKS - 1, Math.floor(throws));
  const part = throws - pick;
  const crossing = clamp(part / 0.66);
  const beating = clamp((part - 0.7) / 0.3);
  return { across: crossing, lift: clamp(part / 0.2) * (1 - beating ** 2), leftToRight: pick % 2 === 0 };
}
