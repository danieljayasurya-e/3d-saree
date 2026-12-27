/** Where things are in the cut-out portrait, as fractions of it. */
const PHOTO_ASPECT = 1080 / 3863;
/** How much of the canvas height she fills, from the top of her hair to her hem, and the floor left under it. */
const TALL = 0.86;
const FLOOR = 0.03;
/** The wheel rises behind her head and shoulders, where every ring can be seen. */
const WHEEL = { x: 0.5, y: 0.32, radius: 0.4 } as const;
/** How much of the canvas the wheel may span before she shrinks to fit it. */
const WIDEST = 0.97;
/** Her outline, loosely: enough to tell whether a hand is on her or on the wheel behind. */
const HER = [[0.35, 0.06], [0.42, 0.02], [0.50, 0.01], [0.65, 0.01], [0.73, 0.05], [0.74, 0.08], [0.68, 0.12], [0.68, 0.15], [0.79, 0.17], [0.92, 0.19], [0.98, 0.25], [0.93, 0.38], [0.90, 0.50], [0.82, 0.60], [0.76, 0.66], [0.77, 0.78], [0.74, 0.87], [0.70, 0.93], [0.65, 0.97], [0.45, 0.99], [0.22, 0.99], [0.03, 0.97], [0.10, 0.90], [0.11, 0.80], [0.14, 0.67], [0.09, 0.60], [0.10, 0.48], [0.05, 0.46], [0.09, 0.40], [0.15, 0.36], [0.02, 0.33], [0.05, 0.30], [0.15, 0.26], [0.20, 0.20], [0.35, 0.16], [0.41, 0.14], [0.35, 0.12]] as const;

export interface Frame {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly wheel: { readonly x: number; readonly y: number; readonly radius: number };
}

/** Fits her and the wheel inside the canvas, with the wheel's centre at `centre` (0 to 1) across it. */
export function frameFigure(width: number, height: number, centre: number): Frame {
  const photoHeight = Math.min(height * TALL, (width * WIDEST) / (2 * WHEEL.radius));
  const photoWidth = photoHeight * PHOTO_ASPECT;
  const left = width * centre - photoWidth * WHEEL.x;
  const top = height * (1 - FLOOR) - photoHeight;
  return {
    left,
    top,
    width: photoWidth,
    height: photoHeight,
    wheel: { x: width * centre, y: top + photoHeight * WHEEL.y, radius: photoHeight * WHEEL.radius },
  };
}

/** Whether a point on the canvas is on her rather than on the set behind. */
export function isOnHer(frame: Frame, x: number, y: number): boolean {
  const [px, py] = [(x - frame.left) / frame.width, (y - frame.top) / frame.height];
  return HER.reduce((hit, [x1, y1], i) => {
    const [x2, y2] = HER[(i + 1) % HER.length];
    return y1 > py !== y2 > py && px < ((x2 - x1) * (py - y1)) / (y2 - y1) + x1 ? !hit : hit;
  }, false);
}
