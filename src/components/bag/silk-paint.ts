/** Draws the silk mesh on a 2D canvas, pixel by pixel: the page already holds as many WebGL scenes as phones allow. */
import type { Mix } from "@/lib/mix";
import { COLUMN_COUNT, isBuried, ROW_COUNT, type Mesh } from "./silk-shape";
import { weave } from "./silk-weave";

const BUFFER_WIDTH = 900;
const BUFFER_HEIGHT = 760;
const MOST_PIXELS = 270_000;
const LEAST_PIXELS = 80_000;
/** While it is still folding, movement hides what a coarser picture saves. */
const FOLDING_SHARE = 0.55;
/** A frame that takes longer than this to draw makes the next ones coarser. */
const SLOW_MS = 13;
/** Distance of the eye, in pleat widths. */
const EYE = 6;
const PLEAT_COUNT = 7;
/** Lets neighbouring triangles meet without a gap. */
const EDGE = 0.0001;

export interface Placing {
  /** Middle of the cloth, in screen pixels. */
  readonly x: number;
  readonly y: number;
  /** Pixels per pleat width. */
  readonly unit: number;
  /** Folded shut: the cloth between the layers is out of sight and need not be drawn. */
  readonly shut: boolean;
}
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
export interface SilkPainter {
  /** Returns the part of the screen the cloth covers. */
  readonly paint: (mesh: Mesh, placing: Placing) => Box;
}

type Rgb = readonly [number, number, number];
const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const parseColour = (hex: string): Rgb => [1, 3, 5].map((at) => linear(parseInt(hex.slice(at, at + 2), 16) / 255)) as unknown as Rgb;
const LEVELS = 1023;
const TO_SCREEN = Uint8ClampedArray.from({ length: LEVELS + 1 }, (_, i) => {
  const value = i / LEVELS;
  return 255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);
});
const screen = (value: number) => TO_SCREEN[value >= 1 ? LEVELS : (value * LEVELS) | 0];

const unitVector = ([x, y, z]: Rgb): Rgb => {
  const size = Math.hypot(x, y, z);
  return [x / size, y / size, z / size];
};
/** One large window to the upper left, as in the photograph behind. */
const LIGHT = unitVector([-0.5, 0.62, 0.62]);
const HALF = unitVector([LIGHT[0], LIGHT[1], LIGHT[2] + 1]);

/** What is seen at each pixel: how near it is, which way it faces, and which piece of cloth it is. */
const createLayers = () => {
  const size = BUFFER_WIDTH * BUFFER_HEIGHT;
  return { near: new Float32Array(size), nx: new Float32Array(size), ny: new Float32Array(size), nz: new Float32Array(size), along: new Float32Array(size), across: new Float32Array(size) };
};
type Layers = ReturnType<typeof createLayers>;

// The two loops below run a few hundred thousand times a frame, so they use plain arithmetic throughout.
function drawTriangle(layers: Layers, mesh: Mesh, flat: Float32Array, width: number, height: number, a: number, b: number, c: number): void {
  const ax = flat[a * 2];
  const ay = flat[a * 2 + 1];
  const bx = flat[b * 2] - ax;
  const by = flat[b * 2 + 1] - ay;
  const cx = flat[c * 2] - ax;
  const cy = flat[c * 2 + 1] - ay;
  const area = bx * cy - by * cx;
  if (Math.abs(area) < 0.001) return;
  const left = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx)));
  const right = Math.min(width - 1, Math.floor(ax + Math.max(0, bx, cx)));
  const top = Math.max(0, Math.ceil(ay + Math.min(0, by, cy)));
  const bottom = Math.min(height - 1, Math.floor(ay + Math.max(0, by, cy)));
  const { points, normals } = mesh;
  const { near, nx, ny, nz, along, across } = layers;
  const az = points[a * 3 + 2];
  const bz = points[b * 3 + 2] - az;
  const cz = points[c * 3 + 2] - az;
  const as = mesh.along[(a / ROW_COUNT) | 0];
  const bs = mesh.along[(b / ROW_COUNT) | 0] - as;
  const cs = mesh.along[(c / ROW_COUNT) | 0] - as;
  const ar = mesh.across[a % ROW_COUNT];
  const br = mesh.across[b % ROW_COUNT] - ar;
  const cr = mesh.across[c % ROW_COUNT] - ar;
  const stepB = cy / area;
  const stepC = -by / area;
  const stepA = -stepB - stepC;
  for (let y = top; y <= bottom; y += 1) {
    const rowB = ((left - ax) * cy - (y - ay) * cx) / area + EDGE;
    const rowC = (bx * (y - ay) - by * (left - ax)) / area + EDGE;
    const rowA = 1 - rowB - rowC + 3 * EDGE;
    // Where this row enters and leaves each of the three edges.
    const enter = Math.ceil(Math.max(0, stepA > 0 ? -rowA / stepA : 0, stepB > 0 ? -rowB / stepB : 0, stepC > 0 ? -rowC / stepC : 0));
    const leave = Math.floor(Math.min(right - left, stepA < 0 ? -rowA / stepA : Infinity, stepB < 0 ? -rowB / stepB : Infinity, stepC < 0 ? -rowC / stepC : Infinity));
    const start = y * width + left;
    for (let i = enter; i <= leave; i += 1) {
      const wb = rowB + i * stepB;
      const wc = rowC + i * stepC;
      const at = start + i;
      const depth = az + wb * bz + wc * cz;
      if (depth <= near[at]) continue;
      near[at] = depth;
      const wa = 1 - wb - wc;
      nx[at] = wa * normals[a * 3] + wb * normals[b * 3] + wc * normals[c * 3];
      ny[at] = wa * normals[a * 3 + 1] + wb * normals[b * 3 + 1] + wc * normals[c * 3 + 1];
      nz[at] = wa * normals[a * 3 + 2] + wb * normals[b * 3 + 2] + wc * normals[c * 3 + 2];
      along[at] = as + wb * bs + wc * cs;
      across[at] = ar + wb * br + wc * cr;
    }
  }
}

/** How much light reaches a pixel past the cloth in front of it, looking towards the window. */
function openness(near: Float32Array, width: number, height: number, x: number, y: number, here: number, reach: number): number {
  let open = 1;
  for (let step = 1; step <= 4; step += 1) {
    const far = reach * step * step * 0.0125;
    const sx = (x - far * 0.72) | 0;
    const sy = (y - far) | 0;
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) break;
    const above = near[sy * width + sx] - here - far * (0.45 / reach);
    if (above > 0.012 && above < 0.9) open -= 0.19 * Math.min(1, (above - 0.012) * 30);
  }
  return open;
}

/** Softens the outline: a pixel with nothing on one side of it is only partly silk. */
function covered(near: Float32Array, at: number, width: number): number {
  const sides = (near[at - 1] > -Infinity ? 1 : 0) + (near[at + 1] > -Infinity ? 1 : 0) + (near[at - width] > -Infinity ? 1 : 0) + (near[at + width] > -Infinity ? 1 : 0);
  return sides === 4 ? 1 : sides / 4.6;
}

export function createPainter(canvas: HTMLCanvasElement, silk: Mix["silk"]): SilkPainter | null {
  const paper = canvas.getContext("2d");
  const weaves = weave();
  if (!paper || !weaves) return null;
  canvas.width = BUFFER_WIDTH;
  canvas.height = BUFFER_HEIGHT;
  const layers = createLayers();
  const flat = new Float32Array(ROW_COUNT * COLUMN_COUNT * 2);
  const [warp, weft, thread] = [silk.warp, silk.weft, silk.zari].map(parseColour);
  // Silver thread is so pale that it would burn out in the light that suits gold.
  const zari = thread.map((value) => value * Math.min(1, 0.4 / thread[1]));
  let allowance = MOST_PIXELS;
  let drawn: readonly [number, number] = [0, 0];

  const shade = (width: number, height: number, middleX: number, middleY: number, unit: number): ImageData => {
    const image = paper.createImageData(width, height);
    const { data } = image;
    const { near, nx, ny, nz, along, across } = layers;
    const { size: weaveSize, pixels: pattern } = weaves[unit < 330 ? 1 : 0];
    const half = weaveSize / 2;
    const [lightX, lightY, lightZ] = LIGHT;
    const [halfX, halfY, halfZ] = HALF;
    const [warpR, warpG, warpB] = warp;
    const [weftR, weftG, weftB] = weft;
    const [zariR, zariG, zariB] = zari;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const at = y * width + x;
        const here = near[at];
        if (here === -Infinity) continue;
        const size = (nz[at] < 0 ? -1 : 1) / Math.sqrt(nx[at] * nx[at] + ny[at] * ny[at] + nz[at] * nz[at] + 1e-9);
        const faceX = nx[at] * size;
        const faceY = ny[at] * size;
        const faceZ = nz[at] * size;
        const open = openness(near, width, height, x, y, here, unit);
        const lit = Math.max(0, faceX * lightX + faceY * lightY + faceZ * lightZ) * open;
        // The window is close, so its reflection slides across even a flat pleat.
        const facing = Math.max(0, faceX * halfX + faceY * halfY + faceZ * halfZ - Math.abs(((x - middleX) * 0.5 + (y - middleY)) / unit + 0.32) * 0.11);
        const glow = facing * facing;
        const glow4 = glow * glow * glow * glow;
        const satin = glow4 * glow4 * glow * open;
        // A softer light from the right keeps the far side of each pleat silky.
        const side = Math.max(0, faceX * 0.8 + faceZ * 0.6);
        const fill = side * side * side * side;
        const bounce = (0.13 + 0.24 * fill * fill * fill) * (0.4 + 0.6 * open);

        const pleat = Math.floor(along[at]);
        // The last pleat is the decorated end.
        const tile = pleat >= PLEAT_COUNT - 1 ? half : 0;
        const row = Math.min(weaveSize - 1, (across[at] * weaveSize) | 0);
        const texel = (row * weaveSize + tile + (((along[at] - pleat) * half) | 0)) * 4;
        const body = pattern[texel] / 200;
        const edging = pattern[texel + 1] / 200;
        const gold = pattern[texel + 2] / 225;
        // Shot silk: the crossing colour comes through where the cloth turns away.
        const shot = 0.24 * (1 - faceZ) * (1 - faceZ);
        const cloth = bounce * 1.5 + lit * 0.82 + satin * 2.6;
        const sheen = (body + edging) * satin * 0.035;
        const foil = gold * (bounce * 1.8 + lit * 0.85 + glow4 * open * gold * 2.1);
        const plain = body * (1 - shot) * cloth;
        const crossed = (body * shot + edging) * cloth;
        data[at * 4] = screen(warpR * plain + weftR * crossed + zariR * foil + sheen);
        data[at * 4 + 1] = screen(warpG * plain + weftG * crossed + zariG * foil + sheen);
        data[at * 4 + 2] = screen(warpB * plain + weftB * crossed + zariB * foil + sheen);
        data[at * 4 + 3] = 255 * covered(near, at, width);
      }
    }
    return image;
  };

  const paint = (mesh: Mesh, { x, y, unit, shut }: Placing): Box => {
    const started = performance.now();
    const { points } = mesh;
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < ROW_COUNT * COLUMN_COUNT; i += 1) {
      const scale = (unit * EYE) / (EYE - points[i * 3 + 2]);
      const [px, py] = [x + points[i * 3] * scale, y - points[i * 3 + 1] * scale];
      flat[i * 2] = px;
      flat[i * 2 + 1] = py;
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
    const box = { left: Math.max(0, Math.floor(left) - 1), top: Math.max(0, Math.floor(top) - 1), right: Math.min(window.innerWidth, Math.ceil(right) + 1), bottom: Math.min(window.innerHeight, Math.ceil(bottom) + 1) };
    const [wide, tall] = [box.right - box.left, box.bottom - box.top];
    paper.clearRect(0, 0, drawn[0], drawn[1]);
    drawn = [0, 0];
    if (wide < 1 || tall < 1) return box;

    // Drawn at up to twice the screen's own sharpness, so shrinking it smooths the edges.
    const density = Math.min(2 * Math.min(2, window.devicePixelRatio || 1), Math.sqrt((allowance * (shut ? 1 : FOLDING_SHARE)) / (wide * tall)), BUFFER_WIDTH / wide, BUFFER_HEIGHT / tall);
    const [width, height] = [Math.floor(wide * density), Math.floor(tall * density)];
    for (let i = 0; i < flat.length; i += 2) {
      flat[i] = (flat[i] - box.left) * density;
      flat[i + 1] = (flat[i + 1] - box.top) * density;
    }
    layers.near.fill(-Infinity, 0, width * height);
    for (let c = 0; c < COLUMN_COUNT - 1; c += 1) {
      // The front of the stack comes first, so most of what lies behind it is skipped.
      for (let r = ROW_COUNT - 2; r >= 0; r -= 1) {
        if (shut && isBuried(c, r)) continue;
        const at = c * ROW_COUNT + r;
        drawTriangle(layers, mesh, flat, width, height, at, at + 1, at + ROW_COUNT);
        drawTriangle(layers, mesh, flat, width, height, at + 1, at + ROW_COUNT + 1, at + ROW_COUNT);
      }
    }
    paper.putImageData(shade(width, height, (x - box.left) * density, (y - box.top) * density, unit * density), 0, 0);
    drawn = [width, height];
    canvas.style.transform = `translate(${box.left}px, ${box.top}px) scale(${1 / density})`;
    const took = performance.now() - started;
    allowance = Math.max(LEAST_PIXELS, Math.min(MOST_PIXELS, allowance * (took > SLOW_MS ? 0.85 : 1.03)));
    return box;
  };
  return { paint };
}
