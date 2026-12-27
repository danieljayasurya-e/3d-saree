/** Building a 3D scene holds the page up for a moment, so scenes are built one at a time, and never while the page is moving. */
interface Turn {
  readonly build: () => void;
}

/** The page counts as resting this long after its last movement. */
export const REST_MS = 250;
/** A scene that never reports back, on a slow line or after a failure, must not hold up the others. */
export const LONGEST_MS = 4000;

let waiting: readonly Turn[] = [];
let current: Turn | null = null;
let moved = -REST_MS;
let watching = false;

function watchScroll(): void {
  if (watching) return;
  watching = true;
  window.addEventListener("scroll", () => (moved = performance.now()), { passive: true });
}

const LOOK_AGAIN_MS = 60;
/** Waits for the page to rest, for work that would hold up a frame. A scene that is about to be seen cannot wait. */
export async function pageRests(cannotWait: () => boolean): Promise<void> {
  watchScroll();
  while (performance.now() < moved + REST_MS && !cannotWait()) await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_MS));
}

function finish(turn: Turn): void {
  waiting = waiting.filter((other) => other !== turn);
  if (current !== turn) return;
  current = null;
  next();
}

function begin(turn: Turn): void {
  if (current !== turn) return;
  const rest = moved + REST_MS - performance.now();
  if (rest > 0) {
    window.setTimeout(() => begin(turn), rest);
    return;
  }
  turn.build();
  window.setTimeout(() => finish(turn), LONGEST_MS);
}

function next(): void {
  if (current || waiting.length === 0) return;
  const [turn, ...others] = waiting;
  current = turn;
  waiting = others;
  window.setTimeout(() => begin(turn));
}

/** Calls `build` when it is this scene's turn. Call what it returns once the scene is built, or no longer wanted. */
export function takeTurn(build: () => void): () => void {
  watchScroll();
  const turn = { build };
  waiting = [...waiting, turn];
  next();
  return () => finish(turn);
}
