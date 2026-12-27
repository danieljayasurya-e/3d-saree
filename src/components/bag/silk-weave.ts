/**
 * The pattern on the folding saree, drawn as amounts of thread: red is the silk, green the edging, blue the zari.
 * It follows the photographed saree: flowering zari vines on silk, temple points in the edging colour, a gold band, then the edging.
 */

/** One square holds two pieces side by side: a pleat of the body, and the richer end that hangs from the shoulder. */
export const WEAVE_SIZE = 1024;
const WIDE = WEAVE_SIZE / 2;

const SILK = "rgb(205 0 0)";
const EDGING = "rgb(0 205 0)";
const ZARI = "rgb(0 0 225)";

type Paint = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

function band(paint: Paint, colour: string, x: number, y: number, width: number, height: number): void {
  paint.fillStyle = colour;
  paint.fillRect(x, y, width, height);
}

/** Stepped spires, as a shuttle weaves them. `up` is -1 for points that climb. */
function temples(paint: Paint, colour: string, x: number, base: number, tall: number, count: number, up: number): void {
  const [wide, rows] = [WIDE / count, 14];
  paint.fillStyle = colour;
  for (let i = 0; i < count; i += 1) {
    const height = tall * (i % 2 ? 0.86 : 1);
    for (let row = 0; row < rows; row += 1) {
      const half = (wide / 2) * (1 - row / rows) ** 1.35;
      paint.fillRect(x + (i + 0.5) * wide - half, base + (up * row * height) / rows - (up < 0 ? height / rows : 0), half * 2, height / rows + 1);
    }
  }
}

function diamonds(paint: Paint, colour: string, x: number, y: number, width: number, size: number): void {
  paint.fillStyle = colour;
  const count = Math.round(width / (size * 1.5));
  for (let i = 0; i < count; i += 1) {
    const middle = x + ((i + 0.5) * width) / count;
    paint.beginPath();
    paint.moveTo(middle, y - size / 2);
    paint.lineTo(middle + size / 2, y);
    paint.lineTo(middle, y + size / 2);
    paint.lineTo(middle - size / 2, y);
    paint.fill();
  }
}

function leaf(paint: Paint, x: number, y: number, angle: number, length: number): void {
  paint.save();
  paint.translate(x, y);
  paint.rotate(angle);
  paint.beginPath();
  paint.moveTo(0, 0);
  paint.quadraticCurveTo(length * 0.45, -length * 0.34, length, 0);
  paint.quadraticCurveTo(length * 0.45, length * 0.34, 0, 0);
  paint.fill();
  paint.restore();
}

/** One flower with a leafy vine curling away from it. */
function sprig(paint: Paint, x: number, y: number, turn: number, size: number): void {
  paint.save();
  paint.translate(x, y);
  paint.rotate(turn);
  paint.scale(size, size);
  paint.fillStyle = ZARI;
  paint.strokeStyle = ZARI;
  paint.lineWidth = 2.6;
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    paint.beginPath();
    paint.arc(Math.cos(angle) * 11, Math.sin(angle) * 11, 7.4, 0, Math.PI * 2);
    paint.fill();
  }
  paint.beginPath();
  paint.arc(56, -6, 46, Math.PI * 0.96, Math.PI * 0.12, true);
  paint.stroke();
  for (let i = 0; i < 9; i += 1) {
    const angle = Math.PI * (0.88 - i * 0.092);
    const [px, py] = [56 + Math.cos(angle) * 46, -6 + Math.sin(angle) * 46];
    leaf(paint, px, py, angle - 0.95, 17 - i * 0.6);
    leaf(paint, px, py, angle + Math.PI + 0.75, 14 - i * 0.6);
  }
  [-2.5, -1.7, 2.7].forEach((angle) => leaf(paint, Math.cos(angle) * 16, Math.sin(angle) * 16, angle, 20));
  paint.restore();
}

function vines(paint: Paint, x: number): void {
  const [across, gap] = [3, 142];
  paint.save();
  paint.beginPath();
  paint.rect(x, 0, WIDE, WEAVE_SIZE);
  paint.clip();
  for (let row = 0; row < 5; row += 1) {
    for (let i = -1; i <= across; i += 1) {
      const step = WIDE / across;
      // Leaning a different way each time keeps it from looking printed.
      const lean = (row % 2 ? -0.55 : 0.25) + 0.22 * Math.sin(row * 5 + i * 3);
      sprig(paint, x + (i + (row % 2 ? 0.6 : 0.1)) * step, 122 + row * gap + 14 * Math.sin(i * 4 + row), lean, 1.24);
    }
  }
  paint.restore();
}

function borders(paint: Paint, x: number): void {
  const hem = WEAVE_SIZE;
  band(paint, EDGING, x, 0, WIDE, 40);
  band(paint, ZARI, x, 40, WIDE, 26);
  temples(paint, EDGING, x, 66, 40, 12, 1);

  temples(paint, EDGING, x, hem - 146, 96, 8, -1);
  band(paint, EDGING, x, hem - 148, WIDE, 148);
  band(paint, ZARI, x, hem - 140, WIDE, 76);
  diamonds(paint, "rgb(0 60 150)", x, hem - 102, WIDE, 24);
  band(paint, "rgb(0 60 150)", x, hem - 131, WIDE, 5);
  band(paint, "rgb(0 60 150)", x, hem - 78, WIDE, 5);
  band(paint, ZARI, x, hem - 26, WIDE, 11);
}

function shoulderEnd(paint: Paint, x: number): void {
  band(paint, EDGING, x, 0, WIDE, WEAVE_SIZE);
  [24, 128, 330, 440].forEach((from, i) => band(paint, ZARI, x + from, 0, i === 1 ? 150 : 34, WEAVE_SIZE));
  for (let y = 24; y < WEAVE_SIZE; y += 48) {
    diamonds(paint, "rgb(0 170 40)", x + 128, y, 150, 40);
    diamonds(paint, ZARI, x + 374, y, 56, 26);
  }
}

/** Raw silk is never even: long slubs run with the weft, and metal thread glints in specks. */
function roughen(pixels: Uint8ClampedArray): Uint8ClampedArray {
  // A short list read at an odd stride looks random and is far quicker than a million fresh numbers.
  const noise = Float32Array.from({ length: 8192 }, (_, i) => (Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1).map(Math.abs);
  let at = 0;
  const random = () => noise[(at += 1237) & 8191];
  const out = new Uint8ClampedArray(pixels.length);
  for (let y = 0; y < WEAVE_SIZE; y += 1) {
    const row = 0.93 + random() * 0.14;
    let slub = 1;
    for (let x = 0; x < WEAVE_SIZE; x += 1) {
      if (random() < 0.018) slub = random() < 0.12 ? 1.24 : 0.9 + random() * 0.17;
      const silk = row * slub * (0.95 + random() * 0.1);
      const metal = 0.62 + 0.53 * random();
      const texel = (y * WEAVE_SIZE + x) * 4;
      out[texel] = pixels[texel] * silk;
      out[texel + 1] = pixels[texel + 1] * silk;
      out[texel + 2] = pixels[texel + 2] * metal;
    }
  }
  return out;
}

export interface Weave {
  readonly size: number;
  readonly pixels: Uint8ClampedArray;
}

/** Half the size, for cloth seen from further away: single threads would flicker there. */
function halfSize({ size, pixels }: Weave): Weave {
  const small = size / 2;
  const out = new Uint8ClampedArray(small * small * 4);
  for (let y = 0; y < small; y += 1) {
    for (let x = 0; x < small * 4; x += 1) {
      const from = (y * 2 * size + (x >> 2) * 2) * 4 + (x & 3);
      out[y * small * 4 + x] = (pixels[from] + pixels[from + 4] + pixels[from + size * 4] + pixels[from + size * 4 + 4]) / 4;
    }
  }
  return { size: small, pixels: out };
}

let woven: readonly [near: Weave, far: Weave] | null | undefined;

/** Null where the browser cannot draw off screen. The pattern is the same for every colour, so it is made once. */
export function weave(): readonly [near: Weave, far: Weave] | null {
  if (woven !== undefined) return woven;
  const paint = typeof OffscreenCanvas === "undefined" ? null : new OffscreenCanvas(WEAVE_SIZE, WEAVE_SIZE).getContext("2d", { willReadFrequently: true });
  if (!paint) return (woven = null);
  band(paint, SILK, 0, 0, WIDE, WEAVE_SIZE);
  vines(paint, 0);
  shoulderEnd(paint, WIDE);
  borders(paint, 0);
  borders(paint, WIDE);
  const near = { size: WEAVE_SIZE, pixels: roughen(paint.getImageData(0, 0, WEAVE_SIZE, WEAVE_SIZE).data) };
  woven = [near, halfSize(near)];
  return woven;
}
