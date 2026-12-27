// The studio's floor met its wall in a dark crease that ran right across the hero portrait. This blends the two into
// one seamless backdrop. Only backdrop pixels change; she and her saree are left exactly as photographed.
// Run from the project root: node tools/hero/join-backdrop.mjs
import sharp from "sharp";

const { data, info } = await sharp("tools/hero/portrait.jpg").removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
/** Rows of clean wall above the crease and clean floor below it. */
const [WALL, FLOOR] = [2030, 2745];
const ROWS = H - (WALL - 40);
const TOP = WALL - 40;

/** The backdrop is pink all over: clearly red, but with more blue than green, unlike the silk, the gold or her skin. */
const pinkish = (i) => {
  const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
  return b - g >= 6 && g / r > 0.38 && g / r < 0.68 && r > 95;
};
/** Spreads in from the sides, so pink glints inside the saree are never reached. */
const backdrop = new Uint8Array(W * ROWS);
const queue = [];
const visit = (x, y) => {
  const at = y * W + x;
  if (x < 0 || y < 0 || x >= W || y >= ROWS || backdrop[at] || !pinkish(((y + TOP) * W + x) * 3)) return;
  backdrop[at] = 1;
  queue.push(at);
};
for (let y = 0; y < ROWS; y++) for (const x of [0, W - 1]) visit(x, y);
while (queue.length) {
  const at = queue.pop();
  const [x, y] = [at % W, Math.floor(at / W)];
  visit(x + 1, y);
  visit(x - 1, y);
  visit(x, y + 1);
  visit(x, y - 1);
}

const blur = async (plane, channels, sigma) => {
  const out = await sharp(plane, { raw: { width: W, height: ROWS, channels } }).blur(sigma).raw().toBuffer();
  return out;
};
// Specks closed, then pulled in from her outline so its fine edge is never touched.
const closed = await blur(Buffer.from(backdrop.map((v) => v * 255)), 1, 2.5);
const step = closed.length / (W * ROWS);
const soft = Float32Array.from({ length: W * ROWS }, (_, i) => Math.min(1, Math.max(0, (closed[i * step] / 255 - 0.55) / 0.4)));

/** The crease drops towards the left of the frame; its row at each column. */
const crease = (x) => {
  const near = [];
  for (let y = 2230 - TOP; y < 2330 - TOP; y++) {
    let sum = 0, n = 0;
    for (let k = Math.max(0, x - 20); k <= Math.min(W - 1, x + 20); k++) if (backdrop[y * W + k]) { sum += data[((y + TOP) * W + k) * 3 + 1]; n++; }
    near.push(n > 25 ? sum / n : 999);
  }
  let best = [0, 0];
  for (let i = 6; i < near.length - 6; i++) if (near[i - 6] < 900 && near[i + 6] < 900) { const drop = near[i - 6] - near[i + 6]; if (drop > best[1]) best = [i, drop]; }
  return best[1] > 6 ? best[0] + 2230 : null;
};
const found = Array.from({ length: 58 }, (_, i) => [40 + i * 40, crease(40 + i * 40)]).filter(([, y]) => y);
const line = (points) => {
  const n = points.length, mx = points.reduce((s, [x]) => s + x, 0) / n, my = points.reduce((s, [, y]) => s + y, 0) / n;
  const slope = points.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / points.reduce((s, [x]) => s + (x - mx) ** 2, 0);
  return (x) => my + slope * (x - mx);
};
const rough = line(found);
const straight = line(found.filter(([x, y]) => Math.abs(y - rough(x)) < 8));
console.log("crease", Math.round(straight(0)), "to", Math.round(straight(W)), "from", found.length, "columns");
const shift = Float32Array.from({ length: W }, (_, x) => straight(x) - straight(W / 2));

/** The backdrop's own colour at each row, from a wide stretch either side, with the crease held level. */
const REACH = 260, EVERY = 40;
const stops = Math.ceil(W / EVERY) + 1;
const mean = new Float32Array(stops * H * 3);
const have = new Uint8Array(stops * H);
for (let s = 0; s < stops; s++) {
  const cx = Math.min(W - 1, s * EVERY);
  for (let y = TOP + 15; y < H; y++) {
    const sum = [0, 0, 0]; let total = 0;
    for (let x = Math.max(0, cx - REACH); x <= Math.min(W - 1, cx + REACH); x += 2) {
      const row = Math.round(y + shift[x]);
      if (row < TOP || row >= H) continue;
      const w = soft[(row - TOP) * W + x] * Math.exp(-(((x - cx) / (REACH * 0.45)) ** 2));
      if (w < 0.01) continue;
      const i = (row * W + x) * 3;
      total += w;
      for (let c = 0; c < 3; c++) sum[c] += data[i + c] * w;
    }
    if (total < 4) continue;
    have[s * H + y] = 1;
    for (let c = 0; c < 3; c++) mean[(s * H + y) * 3 + c] = sum[c] / total;
  }
}
const around = (s, y, c) => {
  let sum = 0, n = 0;
  for (let k = -14; k <= 14; k++) if (have[s * H + y + k]) { sum += mean[(s * H + y + k) * 3 + c]; n++; }
  return n ? sum / n : null;
};
/** How much each row must be lifted to run evenly from the wall to the floor. */
const gain = new Float32Array(stops * H * 3).fill(1);
for (let s = 0; s < stops; s++) for (let c = 0; c < 3; c++) {
  const [above, below] = [around(s, WALL, c), around(s, FLOOR, c)];
  if (above === null || below === null) continue;
  for (let y = WALL; y <= FLOOR; y++) {
    if (!have[s * H + y]) continue;
    const t = (y - WALL) / (FLOOR - WALL);
    const ease = Math.min(1, Math.min(t, 1 - t) / 0.06);
    const wanted = above + (below - above) * t * t * (3 - 2 * t);
    gain[(s * H + y) * 3 + c] = 1 + (wanted / mean[(s * H + y) * 3 + c] - 1) * ease;
  }
}

const out = Buffer.from(data);
for (let y = WALL - 20; y < H; y++) for (let x = 0; x < W; x++) {
  const keep = soft[(y - TOP) * W + x];
  if (keep === 0) continue;
  const row = y - shift[x], r0 = Math.min(H - 2, Math.max(0, Math.floor(row))), fy = Math.min(1, Math.max(0, row - r0));
  const s0 = Math.floor(x / EVERY), fx = x / EVERY - s0, i = (y * W + x) * 3;
  for (let c = 0; c < 3; c++) {
    const g = (s, r) => gain[(Math.min(stops - 1, s) * H + r) * 3 + c];
    const lift = (g(s0, r0) * (1 - fx) + g(s0 + 1, r0) * fx) * (1 - fy) + (g(s0, r0 + 1) * (1 - fx) + g(s0 + 1, r0 + 1) * fx) * fy;
    out[i + c] = Math.min(255, Math.max(0, Math.round(data[i + c] * (1 + (lift - 1) * keep))));
  }
}
// The crease itself was a hairline of dust and shadow: clean backdrop from just above it is laid over, feathered.
const HEAL = 42;
const level = Buffer.from(out);
for (let x = 0; x < W; x++) for (let d = -20; d <= 20; d++) {
  const y = Math.round(straight(x)) + d;
  const cover = Math.min(1, (20 - Math.abs(d)) / 8) * Math.min(soft[(y - TOP) * W + x], soft[(y - HEAL - TOP) * W + x]);
  for (let c = 0; c < 3; c++) out[(y * W + x) * 3 + c] = Math.round(level[(y * W + x) * 3 + c] * (1 - cover) + level[((y - HEAL) * W + x) * 3 + c] * cover);
}

// Cracks and specks in the paper: anything on the wall clearly darker than the wall around it takes the wall's colour.
const wall = new Uint8Array(W * H);
const edge = [];
const reach = (x, y) => {
  const at = y * W + x;
  if (x < 0 || y < 0 || x >= W || y >= H || wall[at] || !pinkish(at * 3)) return;
  wall[at] = 255;
  edge.push(at);
};
for (let y = 0; y < H; y++) for (const x of [0, W - 1]) reach(x, y);
while (edge.length) {
  const at = edge.pop();
  const [x, y] = [at % W, Math.floor(at / W)];
  reach(x + 1, y);
  reach(x - 1, y);
  reach(x, y + 1);
  reach(x, y - 1);
}
const picture = { raw: { width: W, height: H, channels: 3 } };
const plane = { raw: { width: W, height: H, channels: 1 } };
const single = async (image) => image.toColourspace("b-w").raw().toBuffer();
// Only well inside the wall, so no loose hair and no edge of her is ever taken for a speck.
const solid = await single(sharp(Buffer.from(wall), plane).median(9));
const inside = await single(sharp(solid, plane).blur(14));
const close = await single(sharp(solid, plane).blur(5));
/** One long crack runs up to her saree, so it is followed closer than the specks are. */
const crack = (i) => i % W > 680 && i % W < 980 && i > 1590 * W && i < 1700 * W;
/** Loose hair floats free here. */
const hair = (i) => i % W > 850 && i % W < 1500 && i < 900 * W;
const nearby = await sharp(out, picture).median(41).raw().toBuffer();
const calm = await sharp(out, picture).blur(1.2).raw().toBuffer();
const marked = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) {
  const darker = nearby[i * 3 + 1] - calm[i * 3 + 1];
  if (crack(i) ? close[i] > 235 && darker > 1.5 : inside[i] > 246 && darker > 5 && !hair(i)) marked[i] = 255;
}
const spread = Buffer.from((await single(sharp(marked, plane).blur(2.5))).map((v) => (v > 12 ? 255 : 0)));
const cover = await single(sharp(spread, plane).blur(1.6));
console.log("cleaned", (marked.reduce((n, v) => n + (v ? 1 : 0), 0) / (W * H) * 100).toFixed(3), "% of the picture");
for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(out[i * 3 + c] + ((nearby[i * 3 + c] - out[i * 3 + c]) * cover[i]) / 255);
if (process.argv[2]) await sharp(cover, plane).png().toFile(process.argv[2]);

await sharp(out, picture).jpeg({ quality: 93, chromaSubsampling: "4:4:4", mozjpeg: true }).toFile("public/media/hero-portrait-clean.jpg");
