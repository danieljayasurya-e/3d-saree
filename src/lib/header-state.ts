export interface HeaderState {
  readonly hidden: boolean;
  readonly compact: boolean;
  readonly y: number;
}

const COMPACT_AFTER_PX = 80;
const HIDE_AFTER_PX = 160;
const JITTER_PX = 6;

/** Returns the same object when nothing changed, so React can skip the render. */
export function nextHeaderState(state: HeaderState, y: number): HeaderState {
  if (Math.abs(y - state.y) < JITTER_PX) return state;
  return { hidden: y > state.y && y > HIDE_AFTER_PX, compact: y > COMPACT_AFTER_PX, y };
}
