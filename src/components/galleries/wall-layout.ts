export const COLUMNS = 5;
export const ROWS = 3;
const GAP = 14;

/** A wall big enough that a tile only jumps to the other side while it is out of sight. */
export function wallPlan(width: number, height: number) {
  const tall = Math.max(width * 0.35, height * 0.49);
  // Narrower on a phone, so that a whole photo and its neighbours fit.
  const tile = { width: tall * (width < height ? 0.64 : 0.75), height: tall };
  return { tile, gap: GAP, band: { x: COLUMNS * (tile.width + GAP), y: ROWS * (tile.height + GAP) } };
}

/** Resting centre of a tile. Every other column hangs half a tile lower. */
export function tileCentre(index: number, { tile, gap }: ReturnType<typeof wallPlan>): readonly [number, number] {
  const column = index % COLUMNS;
  const row = Math.floor(index / COLUMNS);
  return [(column - 2) * (tile.width + gap), (row - 1 + (column % 2) / 2) * (tile.height + gap)];
}
