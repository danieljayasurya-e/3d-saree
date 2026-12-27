/* eslint-disable @typescript-eslint/no-unused-vars -- render.mjs loads these files into one page, where they use each other. */
/*
 * Sprays: bundles of feathers that tile the whole fan when repeated every FAN_STEP degrees.
 * Rows sit in a quincunx (each eye between two of the next row), as they do on the bird.
 */
const FAN_STEP = 14;
const HALF = FAN_STEP / 4;

const OUTER_ROWS = [
  { kind: "fishtail", at: [0, 7], length: 995, spread: 46 },
  { kind: "eye", at: [-HALF, HALF], length: 935, eye: 48 },
  { kind: "eye", at: [0, 7], length: 815, eye: 44 },
];
const INNER_ROWS = [
  { kind: "eye", at: [-HALF, HALF], length: 700, eye: 40 },
  { kind: "eye", at: [0, 7], length: 590, eye: 35 },
  { kind: "eye", at: [-HALF, HALF], length: 488, eye: 30 },
  { kind: "eye", at: [0, 7], length: 400, eye: 24 },
  { kind: "eye", at: [-HALF, HALF], length: 326, eye: 18 },
];
const SCALE_ROWS = { from: 50, to: 268, count: 18, across: 4 };

function drawRows(ctx, rows, from, seed) {
  const random = seeded(seed);
  rows.forEach((row, depth) => {
    for (const angle of row.at) {
      ctx.save();
      ctx.rotate((-(angle + (random() - 0.5) * 0.7) * Math.PI) / 180);
      const own = {
        length: row.length + (random() - 0.5) * 22,
        bend: (random() - 0.5) * 0.035,
        seed: seed + depth * 17 + Math.round(angle * 10),
        // Deeper rows sit in the shadow of the ones in front.
        light: 0.86 + depth * 0.07,
      };
      if (row.kind === "eye") drawFeather(ctx, { ...own, eye: row.eye, from: from / row.length });
      else drawFishtail(ctx, { ...own, spread: row.spread, from: from / row.length });
      ctx.restore();
    }
  });
}

function drawScales(ctx, seed) {
  const random = seeded(seed);
  const { from, to, count, across } = SCALE_ROWS;
  for (let row = 0; row < count; row += 1) {
    const k = row / (count - 1);
    const radius = lerp(to, from, k ** 0.92);
    for (let i = 0; i < across; i += 1) {
      const angle = ((i + (row % 2 ? 0.5 : 0)) / across - 0.5) * FAN_STEP;
      const size = Math.max(5, (radius * FAN_STEP * Math.PI) / 180 / across) * 0.62;
      const turn = (-angle * Math.PI) / 180;
      const x = -Math.sin(turn) * radius;
      const y = Math.cos(turn) * radius;
      drawScale(ctx, x, y, size * (0.94 + random() * 0.12), turn, random, lerp(1.08, 0.5, k));
    }
  }
}

/** Box of each sprite, in train units, measured from the pivot at its bottom centre. */
const SPRAYS = {
  outer: { width: 372, bottom: 470, top: 1050, draw: (ctx) => drawRows(ctx, OUTER_ROWS, 440, 11) },
  inner: {
    width: 290,
    bottom: 20,
    top: 760,
    draw: (ctx) => {
      drawRows(ctx, INNER_ROWS, 170, 29);
      drawScales(ctx, 5);
    },
  },
};

function paintSpray(name, supersample) {
  const { width, bottom, top, draw } = SPRAYS[name];
  const { canvas, ctx } = makeCanvas(width, top - bottom, supersample);
  ctx.translate(width / 2, top);
  ctx.scale(1, -1);
  draw(ctx);
  return canvas;
}
