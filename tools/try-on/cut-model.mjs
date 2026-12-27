// Cuts the try-on photograph up so her saree can be re-dyed and she can stand on a set of our own.
// Run: node tools/try-on/cut-model.mjs   Reads model.jpg beside this file and writes to public/media:
//   bride-cut.avif        her, with the room removed
//   bride-dye.avif    how much of each thread is in every pixel: red = body silk, green = border and blouse silk,
//                      blue = zari, each as sqrt(amount / 4); alpha = where the saree is
//   bride-scrap.webp  a flat piece of the same dye plate, for the bag
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { APART, BORDERS, GAPS, HAIR, KEPT, OUTLINE, PART, SLEEVE } from "./traced.mjs";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const { data, info } = await sharp(here("./model.jpg")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const N = W * H;
const TRACED = W / PART.width;
const column = (x) => (x - PART.left) * TRACED;
const row = (y) => (y - PART.top) * TRACED;

const ramp = (value, from, to) => Math.min(1, Math.max(0, (value - from) / (to - from)));
const blurred = (plane, sigma) => sharp(plane, { raw: { width: W, height: H, channels: 1 } }).blur(sigma).toColourspace("b-w").raw().toBuffer();
const plane = (paint) => {
  const out = Buffer.alloc(N);
  for (let i = 0; i < N; i += 1) out[i] = Math.round(255 * paint(data[i * 3], data[i * 3 + 1], data[i * 3 + 2], i));
  return out;
};
/** A smooth closed curve through the traced points. */
const curve = (shape) => {
  const at = (i) => shape[(i + shape.length) % shape.length];
  const spot = ([x, y]) => `${column(x).toFixed(1)} ${row(y).toFixed(1)}`;
  const parts = shape.map((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const lean = (p, q, r, sign) => [q[0] + (sign * (r[0] - p[0])) / 9, q[1] + (sign * (r[1] - p[1])) / 9];
    return `C${spot(lean(a, b, c, 1))} ${spot(lean(b, c, d, -1))} ${spot(c)}`;
  });
  return `M${spot(shape[0])}${parts.join("")}Z`;
};
const drawn = (shapes, { grow = 0 } = {}) => {
  const stroke = grow ? ` stroke="${grow > 0 ? "#fff" : "#000"}" stroke-width="${Math.abs(grow) * 2 * TRACED}" stroke-linejoin="round"` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><path d="${shapes.map(curve).join("")}" fill="#fff"${stroke}/></svg>`;
  return sharp(Buffer.from(svg)).extractChannel("red").toColourspace("b-w").raw().toBuffer();
};

/** Magenta is the only thing here with far less green than red and blue. */
const magenta = (r, g, b) => (Math.min(r, b * 1.25) - g) / Math.max(30, r);
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));

// Her outline ----------------------------------------------------------------------------------------------

const [outline, sure, near, hair, gaps, apart] = await Promise.all([drawn([OUTLINE]), drawn([OUTLINE], { grow: -9 }), drawn([OUTLINE], { grow: 9 }), drawn(HAIR), drawn(GAPS), drawn(APART)]);
// The wall's own colour, carried in behind her loose hair.
const isWall = plane((r, g, b, i) => (near[i] || hair[i] ? 0 : 1));
const [there, ...wall] = await Promise.all([blurred(isWall, 45), ...[0, 1, 2].map((c) => blurred(plane((r, g, b, i) => (isWall[i] ? data[i * 3 + c] / 255 : 0)), 45))]);
const alphaHard = plane((r, g, b, i) => {
  let cover = outline[i] / 255;
  // Close to the line, silk is told from the room by its colour, except where the room is dark or leafy.
  if (near[i] && !sure[i] && !apart[i] && !hair[i]) cover = Math.max(cover * 0.999, ramp(magenta(r, g, b), 0.16, 0.36));
  if (hair[i] && there[i] > 2) {
    const light = (wall[0][i] + wall[1][i] + wall[2][i]) * (255 / there[i]);
    cover = Math.max(sure[i] / 255, ramp(1 - (r + g + b) / light, 0.1, 0.4));
  }
  return cover * (1 - gaps[i] / 255);
});
const alpha = await blurred(alphaHard, 0.6);

// The three threads ----------------------------------------------------------------------------------------

// Drawn a little wide, so no rim of skin is taken for gold.
const [borders, keptRaw, sleeve] = await Promise.all([drawn(BORDERS), drawn(KEPT, { grow: 4 }), drawn([SLEEVE])]);
const bordersSoft = await blurred(borders, 2);
const kept = plane((r, g, b, i) => (keptRaw[i] / 255) * (1 - sleeve[i] / 255) * (1 - ramp(magenta(r, g, b), 0.2, 0.36) * ramp(r, 50, 80)));
/** Gold has more green than blue in it and magenta far less. In deep folds one pixel means little, so its neighbours decide. */
const goldRaw = plane((r, g, b) => ramp((g - b) / Math.max(30, r), -0.13, 0.2));
const goldNear = await blurred(goldRaw, 2.2);
const gold = plane((r, g, b, i) => {
  const lit = ramp(r, 40, 90);
  return (goldRaw[i] * lit + goldNear[i] * (1 - lit)) / 255;
});
const light = (i, [r, g, b]) => LINEAR[data[i * 3]] * r + LINEAR[data[i * 3 + 1]] * g + LINEAR[data[i * 3 + 2]] * b;
/** Magenta silk throws back mostly red, so that is where its light and shade can be read. */
const SILK = [0.9, 0, 0.1];
const ZARI = [0.35, 0.55, 0.1];
const average = (weights, pick) => {
  let [total, count] = [0, 0];
  for (let i = 0; i < N; i += 1) if (alpha[i] > 250 && !keptRaw[i] && pick(i)) [total, count] = [total + light(i, weights), count + 1];
  return total / count;
};
const silkLight = average(SILK, (i) => gold[i] < 40);
const zariLight = average(ZARI, (i) => gold[i] > 215);
/** One full measure of dye is the silk in good light, not on average, so highlights stay rich. */
const GOOD_LIGHT = 1.5;
console.log("light of each thread", silkLight.toFixed(4), zariLight.toFixed(4), "size", W, H);

const cut = Buffer.alloc(N * 4);
const dye = Buffer.alloc(N * 4);
const code = (amount) => Math.round(255 * Math.sqrt(Math.min(1, amount / 4)));
for (let i = 0; i < N; i += 1) {
  cut.set([data[i * 3], data[i * 3 + 1], data[i * 3 + 2], alpha[i]], i * 4);
  const zari = gold[i] / 255;
  const silk = ((1 - zari) * light(i, SILK)) / (silkLight * GOOD_LIGHT);
  const border = bordersSoft[i] / 255;
  dye.set([code(silk * (1 - border)), code(silk * border), code((zari * light(i, ZARI)) / (zariLight * 1.7)), Math.round(alpha[i] * (1 - kept[i] / 255))], i * 4);
}

/** Well inside her, where no light from the room has mixed in. */
const core = await blurred(plane((r, g, b, i) => (alpha[i] > 250 ? 1 : 0)), 1.6);
/** Strands too thin to have an inside. */
const HAIR_BROWN = [52, 33, 26];
/** Less than this much of a colour, out of 255, is only rounding. */
const FAINT = 12;
/** Carries the colours inside the outline outwards, so soft edges never mix with the room. */
async function bleed(image) {
  const solid = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i += 1) if (core[i] > 250) solid.set([image[i * 4], image[i * 4 + 1], image[i * 4 + 2], 255], i * 4);
  const planes = await Promise.all([0, 1, 2, 3].map((c) => {
    const one = Buffer.from(Uint8Array.from({ length: N }, (_, i) => solid[i * 4 + c]));
    return Promise.all([1.6, 9].map((sigma) => blurred(one, sigma)));
  }));
  for (let i = 0; i < N; i += 1) {
    if (core[i] > 250) continue;
    const reach = planes[3][0][i] > FAINT ? 0 : 1;
    const amount = planes[3][reach][i];
    for (let c = 0; c < 3; c += 1) {
      const spread = amount > FAINT ? Math.min(255, (255 * planes[c][reach][i]) / amount) : HAIR_BROWN[c];
      // A thin dark strand beside her face must not take the colour of her skin.
      image[i * 4 + c] = hair[i] && reach ? Math.min(spread, image[i * 4 + c]) : spread;
    }
  }
}
await Promise.all([bleed(cut), bleed(dye)]);

const raw = { raw: { width: W, height: H, channels: 4 } };
const avif = { quality: 62, effort: 4, chromaSubsampling: "4:4:4" };
const out = here("../../public/media/");
await Promise.all([
  sharp(cut, raw).avif(avif).toFile(`${out}bride-cut.avif`),
  sharp(dye, raw).avif(avif).toFile(`${out}bride-dye.avif`),
  sharp(dye, raw).extract({ left: Math.round(column(560)), top: Math.round(row(2560)), width: Math.round(330 * TRACED), height: Math.round(412 * TRACED) }).resize(400).removeAlpha().webp({ quality: 92, smartSubsample: true }).toFile(`${out}bride-scrap.webp`),
]);
