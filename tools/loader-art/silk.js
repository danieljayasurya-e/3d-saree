/* eslint-disable @typescript-eslint/no-unused-vars -- render.mjs loads these files into one page, where they use each other. */
/*
 * One pleat of the pallu: a wedge of two-tone silk with a zari border at its hem, computed per pixel.
 * Repeated every PLEAT_STEP degrees around the train's root it becomes a pleated fan; the woven eyes sit
 * where the feathers' eyes are, so the feathers can dissolve into them.
 */
const PLEAT_STEP = 14;
const PLEAT = { width: 390, top: 1000, bottom: 0, halfAngle: 9.2 };
const BORDER_DEPTH = 118;

const WARP = hex("#0b4f5c");
const WEFT = hex("#b3125f");
const ZARI = hex("#d3a443");

const noiseTable = (() => {
  const random = seeded(77);
  return Array.from({ length: 4096 }, random);
})();
const grain = (x, y) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const at = (a, b) => noiseTable[(((a * 57 + b * 131) % 4096) + 4096) % 4096];
  return lerp(lerp(at(i, j), at(i + 1, j), fx), lerp(at(i, j + 1), at(i + 1, j + 1), fx), fy);
};

/** A feather's eye in zari: two fine rings, a drop, a fringe of short rays and a barbed stem. */
function wovenEye(x, y, size) {
  const rho = Math.hypot(x / (size * 0.72), y / size);
  const line = (at, half) => smooth(half * 1.7, half * 0.7, Math.abs(rho - at));
  const drop = smooth(1.06, 0.94, Math.hypot(x / (size * 0.25), (y - size * 0.02) / (size * 0.38)));
  const around = Math.atan2(x, y);
  const rays = smooth(1.05, 1.1, rho) * smooth(1.42, 1.34, rho) * smooth(0.25, 0.6, Math.cos(around * 26)) * smooth(-0.92, -0.75, Math.cos(around));
  let stem = 0;
  if (y < -size && y > -size * 3.3) {
    const taper = smooth(-size * 3.3, -size * 2.7, y);
    const barbs = smooth(0.35, 0.7, Math.cos((y + Math.abs(x) * -0.9) * (22 / size))) * smooth(size * 0.42 * taper + 1, size * 0.36 * taper, Math.abs(x));
    stem = Math.max(smooth(1.7, 1, Math.abs(x)), barbs * 0.9) * taper;
  }
  return Math.max(line(0.96, 0.045), line(0.66, 0.03), drop, rays, stem);
}

/** Pleats are never ruled lines: they wander sideways toward the hem, by this many degrees. */
const wander = (radius) => 2.1 * Math.sin(radius * 0.0052 + 0.5) * smooth(60, 700, radius);

/** The cloth's side edges as SVG paths, following the same wander as the pleats. */
function selvedgePaths() {
  const edge = (side) => {
    const points = Array.from({ length: 14 }, (_, i) => {
      const radius = (i / 13) * 976;
      const angle = ((side * 8.8 - wander(radius)) * Math.PI) / 180;
      return [Math.sin(angle) * radius, -Math.cos(angle) * radius];
    });
    return smoothPath(points);
  };
  return { left: edge(-1), right: edge(1) };
}

async function borderSampler(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const { canvas, ctx } = makeCanvas(512, 512, 1);
  ctx.drawImage(image, 0, 0, 512, 512);
  const { data } = ctx.getImageData(0, 0, 512, 512);
  return (across, along) => {
    if (across < 0 || across >= 1) return 0;
    const x = Math.floor(across * 505) + 3;
    const y = Math.floor((((along % 1) + 1) % 1) * 512);
    return data[(y * 512 + x) * 4] / 255;
  };
}

async function paintPleat(borderUrl, supersample) {
  const border = await borderSampler(borderUrl);
  const width = PLEAT.width * supersample;
  const height = PLEAT.top * supersample;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(width, height);
  for (let j = 0; j < height; j += 1) {
    for (let i = 0; i < width; i += 1) {
      const x = (i + 0.5) / supersample - PLEAT.width / 2;
      const y = PLEAT.top - (j + 0.5) / supersample;
      const radius = Math.hypot(x, y);
      const angle = (Math.atan2(x, y) * 180) / Math.PI + wander(radius);
      const pixel = shadePleat(angle, radius, x, y, border);
      const at = (j * width + i) * 4;
      image.data[at] = clamp(pixel[0], 0, 255);
      image.data[at + 1] = clamp(pixel[1], 0, 255);
      image.data[at + 2] = clamp(pixel[2], 0, 255);
      image.data[at + 3] = pixel[3] * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function shadePleat(angle, radius, x, y, border) {
  const u = angle / (PLEAT_STEP / 2); // -1..1 across the visible pleat, beyond that it tucks under its neighbour
  // The hem dips between ridges, as cloth does.
  const hem = 988 - 9 * (1 - Math.cos(u * Math.PI)) - 4;
  const edge = smooth(hem + 1, hem - 1, radius);
  const side = smooth(PLEAT.halfAngle, PLEAT.halfAngle - 0.35, Math.abs(angle));
  // Two ridges per pleat: a tall one that catches the light and a lower one in its lee.
  // Both drift with the radius, so a fold rises, softens and loses itself instead of running dead straight.
  const drift = 0.5 + 0.5 * Math.sin(radius * 0.0061 + 0.8);
  const second = 0.9 + radius * 0.0042;
  const slope = 0.95 * Math.cos(u * Math.PI + 0.5) + lerp(0.2, 0.62, drift) * Math.cos(u * Math.PI * 2 + second);
  const height = 0.55 + 0.36 * Math.sin(u * Math.PI + 0.5) + lerp(0.06, 0.18, drift) * Math.sin(u * Math.PI * 2 + second);
  const crossing = smooth(-0.8, 0.95, slope + (grain(radius * 0.012, u * 3) - 0.5) * 0.5);
  const slub = 0.6 * grain(x * 0.12, radius * 1.4) + 0.4 * grain(angle * 26, radius * 0.05);
  let cloth = scaleColour(mix(WARP, WEFT, crossing), (0.8 + 0.4 * slub) * lerp(0.3, 1.24, clamp(height)));
  const glint = Math.exp(-(((slope - 0.18) / 0.26) ** 2)) * clamp(height) * lerp(0.45, 1.1, 0.5 + 0.5 * Math.sin(radius * 0.0094 + 2.2));
  cloth = mix(cloth, mix(hex("#7fd0d6"), hex("#ff8fc4"), crossing), 0.42 * glint);

  const along = (angle / PLEAT_STEP) * 2;
  const across = (hem - radius) / BORDER_DEPTH;
  let gold = border(across, along);
  if (across > 0 && across < 1) cloth = scaleColour(mix(cloth, WEFT, 0.8), 0.5 + 0.7 * clamp(height));
  for (const [at, r, size] of WOVEN_EYES) {
    const a = ((angle - at) * Math.PI) / 180;
    gold = Math.max(gold, wovenEye(Math.sin(a) * radius, Math.cos(a) * radius - r, size));
  }
  const shine = 0.42 + 0.75 * clamp(height) + 1.1 * glint;
  const metal = mix(scaleColour(ZARI, shine * (0.78 + 0.44 * slub)), hex("#fff0c0"), 0.4 * glint);
  // The tucked side lies in its neighbour's shadow.
  const tuck = lerp(0.42, 1, smooth(-1.3, -0.72, u));
  return [...scaleColour(mix(cloth, metal, gold), tuck), edge * side];
}

/** [degrees, radius, size] of the woven eyes, matching the rows of feathers in front of them. */
const WOVEN_EYES = [
  [0, 745, 38],
  [-3.5, 640, 33],
  [3.5, 640, 33],
  [0, 540, 28],
];
