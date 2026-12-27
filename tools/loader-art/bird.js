/* eslint-disable @typescript-eslint/no-unused-vars -- render.mjs loads these files into one page, where they use each other. */
/*
 * The bird itself, facing the viewer with its head turned to the right.
 * Breast and neck are one tapering tube along a curved spine; every feather is placed on that surface
 * and lit from its normal, so the plumage turns and shines like a solid form.
 * Units match the train: 1000 = train length, origin = where the train is rooted, y up.
 */
const SPINE = [
  // x, y, radius
  [2, -228, 10],
  [3, -202, 42],
  [8, -158, 71],
  [16, -98, 93],
  [23, -32, 106],
  [23, 32, 102],
  [12, 92, 86],
  [-5, 148, 67],
  [-23, 202, 53],
  [-36, 258, 43],
  [-38, 314, 36],
  [-27, 366, 32],
  [-7, 408, 31],
  [8, 432, 30],
];
const HEAD = { x: 18, y: 446 };
const LIGHT = [-0.52, 0.5, 0.69];

/** Position, radius and direction of the spine at t (0 = belly, 1 = head). */
function spineAt(t) {
  const span = clamp(t, 0, 0.99999) * (SPINE.length - 1);
  const i = Math.floor(span);
  const f = span - i;
  const at = (k) => SPINE[clamp(k, 0, SPINE.length - 1)];
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const value = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3);
  const slope = (k) => 0.5 * (c[k] - a[k] + 2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f + 3 * (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f);
  const run = Math.hypot(slope(0), slope(1)) || 1;
  return { x: value(0), y: value(1), r: Math.max(1, value(2)), dx: slope(0) / run, dy: slope(1) / run, taper: slope(2) / run };
}

/** A point on the plumage: turn is the angle around the spine, 0 facing the viewer. */
function skinAt(t, turn) {
  const s = spineAt(t);
  const px = s.dy;
  const py = -s.dx;
  const sin = Math.sin(turn);
  const n = [px * sin - s.dx * s.taper, py * sin - s.dy * s.taper, Math.cos(turn)];
  const size = Math.hypot(...n);
  return { x: s.x + px * sin * s.r, y: s.y + py * sin * s.r, n: n.map((v) => v / size), s, sin };
}

/** Cobalt where the plumage faces you, turquoise then green as it turns away. */
const FACING = [
  [0.0, hex("#06302f")],
  [0.2, hex("#0b7a6c")],
  [0.42, hex("#0d93a6")],
  [0.64, hex("#1266cf")],
  [0.86, hex("#1c3fc4")],
  [1, hex("#2433a8")],
];
const BELLY = hex("#0b2a30");
const BREAST = hex("#0f6a74");

function plumage(t, n, random) {
  const facing = clamp(n[2] + (random() - 0.5) * 0.14);
  const low = smooth(0.42, 0.08, t);
  const base = mix(ramp(FACING, facing), mix(BREAST, BELLY, smooth(0.25, 0.02, t)), low * 0.82);
  const diffuse = clamp((n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) * 0.72 + 0.28);
  const h = [LIGHT[0], LIGHT[1], LIGHT[2] + 1];
  const hl = Math.hypot(...h);
  const spec = Math.max(0, (n[0] * h[0] + n[1] * h[1] + n[2] * h[2]) / hl) ** 34;
  const rim = smooth(0.6, 0, n[2]) * smooth(0.1, 0.9, n[0]);
  const lit = scaleColour(base, 0.2 + 1.08 * diffuse ** 1.25);
  const sheen = mix(lit, hex("#6cc8ff"), spec * 0.56 * (0.45 + random() * 0.9) * (1 - low * 0.55));
  // Light bounced off the magenta silk.
  return mix(sheen, hex("#c22d78"), rim * 0.24);
}

/** One contour feather, tip down: a soft petal with fine strands and a brighter lip. */
function drawPetal(ctx, x, y, turn, long, wide, tone, random) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  const body = ctx.createLinearGradient(0, long * 0.2, 0, -long);
  body.addColorStop(0, css(scaleColour(tone, 0.55), 0));
  body.addColorStop(0.45, css(scaleColour(tone, 0.72), 0.85));
  body.addColorStop(1, css(scaleColour(tone, 1.12), 0.95));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-wide * 0.45, long * 0.2);
  ctx.bezierCurveTo(-wide * 0.75, -long * 0.5, -wide * 0.4, -long * 0.96, 0, -long);
  ctx.bezierCurveTo(wide * 0.4, -long * 0.96, wide * 0.75, -long * 0.5, wide * 0.45, long * 0.2);
  ctx.fill();
  ctx.lineWidth = 0.55;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 6 - 0.5) * 1.15 + (random() - 0.5) * 0.12;
    ctx.strokeStyle = css(scaleColour(tone, 0.75 + random() * 0.85), 0.6);
    ctx.beginPath();
    ctx.moveTo(a * wide * 0.2, 0);
    ctx.quadraticCurveTo(a * wide * 0.55, -long * 0.5, a * wide * 0.62, -long * (1.03 - 0.28 * a * a));
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlumage(ctx, random) {
  const rows = 138;
  for (let row = 0; row < rows; row += 1) {
    const t = (row / rows) * 0.985;
    const s = spineAt(t);
    const size = lerp(0.23, 0.19, t) * s.r + 2.6;
    const wide = Math.max(3.4, size * 0.62);
    const count = Math.ceil((Math.PI * s.r) / (wide * 0.72));
    for (let i = 0; i <= count; i += 1) {
      const turn = ((i + (row % 2) * 0.5 + (random() - 0.5) * 0.35) / count - 0.5) * Math.PI;
      const p = skinAt(t + (random() - 0.5) * 0.006, turn);
      const splay = p.sin * lerp(0.34, 0.12, t);
      const down = Math.atan2(-p.s.dx, p.s.dy) + splay;
      drawPetal(ctx, p.x, p.y, down, size * (0.9 + random() * 0.3), wide * Math.max(0.5, Math.cos(turn) * 0.5 + 0.5), plumage(t, p.n, random), random);
    }
  }
}

function drawCrest(ctx, random) {
  const count = 23;
  for (let i = 0; i < count; i += 1) {
    const k = i / (count - 1);
    const lean = lerp(-0.98, 0.3, k) + (random() - 0.5) * 0.05;
    const long = 96 * (0.86 + 0.14 * Math.sin(k * Math.PI)) * (0.94 + random() * 0.1);
    const x0 = HEAD.x + lerp(-19, 6, k);
    const y0 = HEAD.y + lerp(23, 31, k);
    const x1 = x0 + Math.sin(lean) * long;
    const y1 = y0 + Math.cos(lean) * long;
    const mx = (x0 + x1) / 2 + Math.cos(lean) * -5;
    const my = (y0 + y1) / 2 + Math.sin(lean) * 5;
    ctx.strokeStyle = css(mix(hex("#1b2a38"), hex("#8d8f74"), 0.25 + random() * 0.4), 0.95);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.stroke();
    for (let b = 0; b < 46; b += 1) {
      const a = lean + (random() - 0.5) * 1.25;
      const reach = 21 * (0.6 + random() * 0.45) * (1 - 0.25 * Math.abs(a - lean));
      const start = random() * 10 - 3;
      const c = mix(mix(hex("#0f8f9e"), hex("#1c49c9"), random()), hex("#45d6b0"), random() ** 2 * 0.8);
      ctx.strokeStyle = css(scaleColour(c, 0.75 + random() * 0.55), 0.85);
      ctx.lineWidth = 0.9;
      const sx = x1 + Math.sin(lean) * start;
      const sy = y1 + Math.cos(lean) * start;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.sin(a) * reach, sy + Math.cos(a) * reach);
      ctx.stroke();
    }
  }
}

/** The head in profile. Coordinates are relative to its centre, facing +x. */
function drawHead(ctx, random) {
  ctx.save();
  ctx.translate(HEAD.x, HEAD.y);
  const skull = new Path2D("M-30 -22C-33 -4 -31 14 -18 25C-4 36 17 33 29 20C34 14 36 6 35 -2C33 -13 26 -22 14 -27C0 -32 -18 -32 -30 -22Z");
  const crown = ctx.createRadialGradient(-6, 16, 2, 0, 0, 44);
  crown.addColorStop(0, css(hex("#2f86ee")));
  crown.addColorStop(0.4, css(hex("#1b48c8")));
  crown.addColorStop(1, css(hex("#0d2a86")));
  ctx.fillStyle = crown;
  ctx.fill(skull);
  // Short feathers sweep back from the beak and run past the skull onto the neck, hiding the join.
  for (let i = 0; i < 2600; i += 1) {
    const x = random() * 72 - 36;
    const y = random() * 100 - 66;
    const onSkull = Math.hypot(x / 33, (y - 1) / 31) < 0.97;
    const nape = !onSkull && y < -8 && Math.abs(x + 9 + (y + 20) * -0.22) < 27;
    if (!onSkull && !nape) continue;
    const shade = clamp(0.72 + (y - x * 0.75) / 90 + (random() - 0.5) * 0.45, 0.2, 1.5);
    const flow = nape ? -1.9 : Math.atan2(y + 8, x - 40);
    const tone = mix(hex("#1d4bd0"), hex("#16a2bd"), random() ** 2 * 0.8 + smooth(6, -40, y) * 0.15);
    ctx.strokeStyle = css(scaleColour(tone, shade), nape ? 0.7 * smooth(-66, -24, y) : 0.8);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(flow) * 4.6, y + Math.sin(flow) * 4.6);
    ctx.stroke();
  }
  drawBeak(ctx);
  drawFace(ctx, random);
  ctx.restore();
}

function drawBeak(ctx) {
  const lower = ctx.createLinearGradient(0, -4, 0, -15);
  lower.addColorStop(0, css(hex("#6f6a5c")));
  lower.addColorStop(1, css(hex("#38352f")));
  ctx.fillStyle = lower;
  ctx.fill(new Path2D("M29 -4C40 -4 50 -5 56 -8C50 -12 39 -14 27 -12Z"));
  const upper = ctx.createLinearGradient(0, 14, 0, -10);
  upper.addColorStop(0, css(hex("#d3cbb4")));
  upper.addColorStop(0.4, css(hex("#9a917c")));
  upper.addColorStop(1, css(hex("#4c473d")));
  ctx.fillStyle = upper;
  ctx.fill(new Path2D("M29 11C41 12 53 8 60 0C63 -4 64 -8 62 -13C59 -8 54 -5 46 -4C40 -3 34 -4 28 -5Z"));
  ctx.fillStyle = "rgba(20,18,15,0.8)";
  ctx.beginPath();
  ctx.ellipse(39, 5, 3.6, 1.3, -0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawFace(ctx, random) {
  const skin = (path, from, to) => {
    const tone = ctx.createLinearGradient(0, from, 0, to);
    tone.addColorStop(0, css(hex("#fbfaf4")));
    tone.addColorStop(1, css(hex("#b9c4c6")));
    ctx.fillStyle = tone;
    ctx.fill(new Path2D(path));
  };
  // Bare white skin above and below the eye, split by the dark line through it.
  skin("M33 9C26 17 12 20 0 17C-6 15 -10 12 -12 9C-2 12 10 13 18 10C24 8 29 7 33 9Z", 20, 7);
  skin("M31 -3C24 -1 16 -4 8 -4C-2 -4 -10 -2 -15 1C-17 -8 -9 -17 4 -18C16 -19 26 -13 31 -3Z", 0, -20);
  ctx.strokeStyle = "rgba(90,105,120,0.35)";
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 46; i += 1) {
    const x = random() * 36 - 10;
    const y = -5 - random() * 11;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2.6, y + 0.8);
    ctx.stroke();
  }
  ctx.fillStyle = css(hex("#071233"));
  ctx.fill(new Path2D("M34 4C28 8 22 10 14 11C4 12 -8 9 -18 5C-10 0 -2 -3 8 -4C16 -4 24 -2 34 0Z"));
  const eye = ctx.createRadialGradient(9, 5, 0.5, 9, 4, 6.4);
  eye.addColorStop(0, "#070403");
  eye.addColorStop(0.5, "#0c0605");
  eye.addColorStop(0.62, "#5b2c12");
  eye.addColorStop(0.88, "#8a4a1e");
  eye.addColorStop(1, "#160b06");
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(9, 4, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.arc(6.6, 6.6, 1.7, 0, Math.PI * 2);
  ctx.fill();
}

/** Lowered wings: barred shoulders and chestnut flight feathers, mostly hidden behind the breast. */
function drawWing(ctx, side, random) {
  const quill = (x, y, turn, long, wide, paint) => {
    ctx.save();
    ctx.translate(18 + x * side, y);
    ctx.scale(side, 1);
    ctx.rotate(turn);
    for (let i = 0; i < long * 2.2; i += 1) {
      const s = random();
      const half = random() < 0.5 ? -1 : 1;
      const vane = wide * Math.sin(Math.PI * clamp(s * 0.86 + 0.12)) ** 0.55 * (0.8 + random() * 0.25);
      ctx.strokeStyle = css(scaleColour(paint(s), (half * side < 0 ? 1.12 : 0.74) * (0.8 + random() * 0.35)), 0.9);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -s * long);
      ctx.lineTo(half * vane, -s * long - vane * 0.75);
      ctx.stroke();
    }
    ctx.strokeStyle = css(hex("#2a140a"), 0.8);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -long);
    ctx.stroke();
    ctx.restore();
  };
  for (let i = 0; i < 9; i += 1) {
    const k = i / 8;
    quill(104 - k * 26, -14 - k * 44, lerp(0.42, 0.02, k), lerp(168, 150, k), 13, (s) => mix(hex("#b8683a"), hex("#4a1f10"), smooth(0.55, 1, s) * 0.7 + 0.1));
  }
  const barred = (s) => (Math.sin(s * 34 + random() * 0.9) > 0.05 ? hex("#a8926a") : hex("#1a1d20"));
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 6; i += 1) {
      quill(118 - i * 12 - row * 7, -6 + row * 26 - i * 8, lerp(0.34, 0.02, i / 5), 70 - row * 8, 11, barred);
    }
  }
}

function drawLegs(ctx, random) {
  for (const side of [-1, 1]) {
    const x = 6 + side * 47;
    const skin = ctx.createLinearGradient(x - 8, 0, x + 8, 0);
    skin.addColorStop(0, css(hex("#b5a58c")));
    skin.addColorStop(0.5, css(hex("#7d6e5b")));
    skin.addColorStop(1, css(hex("#3b332a")));
    ctx.strokeStyle = skin;
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(x, -228);
    ctx.lineTo(x + side * 3, -318);
    ctx.stroke();
    // Toes are foreshortened: they come toward the viewer.
    for (const [tx, ty, w] of [[-27, -14, 6.5], [-3, -21, 7.5], [24, -13, 6.5], [13, 5, 4.5]]) {
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x + side * 3, -317);
      ctx.quadraticCurveTo(x + side * 3 + tx * 0.6, -317 + ty * 0.3, x + side * 3 + tx, -317 + ty);
      ctx.stroke();
      ctx.fillStyle = css(hex("#2a241d"));
      ctx.beginPath();
      ctx.arc(x + side * 3 + tx * 1.08, -317 + ty * 1.16, w * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(30,24,18,0.5)";
    ctx.lineWidth = 0.8;
    for (let y = -240; y > -314; y -= 5) {
      ctx.beginPath();
      ctx.moveTo(x - 4.5 + side * 2, y);
      ctx.quadraticCurveTo(x + side * 2, y - 2.6, x + 4.5 + side * 2, y);
      ctx.stroke();
    }
    for (let i = 0; i < 520; i += 1) {
      const a = random();
      const w = lerp(38, 9, a) * (random() * 2 - 1);
      const y = -176 - a * 74;
      const c = mix(hex("#4a3a2a"), hex("#c9ad84"), random() * clamp(0.75 - w / 70));
      ctx.strokeStyle = css(c, 0.8);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + w, y);
      ctx.quadraticCurveTo(x + w * 1.02, y - 9, x + w * 0.86, y - 17);
      ctx.stroke();
    }
  }
}

const BIRD = { width: 420, bottom: -350, top: 610, left: -192 };

function paintBird(supersample) {
  const { canvas, ctx } = makeCanvas(BIRD.width, BIRD.top - BIRD.bottom, supersample);
  ctx.translate(-BIRD.left, BIRD.top);
  ctx.scale(1, -1);
  const random = seeded(41);
  drawLegs(ctx, random);
  drawWing(ctx, -1, random);
  drawWing(ctx, 1, random);
  drawPlumage(ctx, random);
  drawCrest(ctx, random);
  drawHead(ctx, random);
  return canvas;
}

/** Share of the drawing time given to each stretch of thread. */
const THREAD_BEATS = { enter: [0, 0.26], climb: [0.26, 0.58], fall: [0.58, 0.8], leave: [0.8, 1] };
/** The thread reaches and leaves the bird at the lowest point of its belly. */
const LOWEST = { x: 2, y: 234 };
const ENTER = "M0 120C170 40 330 60 510 150S800 234 1000 234";
const LEAVE = "M0 234C190 234 330 238 500 160S830 30 1000 90";

/** Outline points (y down): up the breast side to the crown, then down the nape to the belly. */
function outline() {
  const steps = 22;
  const along = (side) =>
    Array.from({ length: steps }, (_, i) => {
      const p = skinAt(lerp(0.03, 0.92, i / (steps - 1)), (side * Math.PI) / 2);
      return [p.x, -p.y];
    });
  const at = (x, y) => [HEAD.x + x, -(HEAD.y + y)];
  const face = [at(18, -25), at(30, -11), at(47, -8), at(62, -12), at(60, 1), at(46, 9), at(31, 13), at(17, 28), at(0, 33)];
  const nape = [at(0, 33), at(-20, 25), at(-31, 6)];
  const belly = [LOWEST.x, LOWEST.y];
  return { climb: [belly, ...along(1), ...face], fall: [...nape, ...along(-1).reverse(), belly] };
}

function smoothPath(points) {
  return points.slice(1).reduce((path, [x, y], i) => {
    const [px, py] = points[Math.max(0, i - 1)];
    const [ax, ay] = points[i];
    const [nx, ny] = points[Math.min(points.length - 1, i + 2)];
    const c = [ax + (x - px) / 6, ay + (y - py) / 6, x - (nx - ax) / 6, y - (ny - ay) / 6, x, y];
    return `${path}C${c.map((v) => v.toFixed(1)).join(" ")}`;
  }, `M${points[0].map((v) => v.toFixed(1)).join(" ")}`);
}

function threadPaths() {
  const { climb, fall } = outline();
  return { enter: ENTER, climb: smoothPath(climb), fall: smoothPath(fall), leave: LEAVE };
}

/**
 * CSS that draws the thread. A dash offset would repaint on the busy main thread, so each stretch is
 * uncovered by a window sliding one way while its contents slide the other: transforms only.
 * 101%, so not even a hairline shows before its turn. The bead of light follows the same clock.
 */
function threadCss() {
  const pct = (v) => `${(v * 100).toFixed(2)}%`;
  const wipe = (name, axis, sign) => {
    const [from, to] = THREAD_BEATS[name];
    const frames = (dir) => `  0%, ${pct(from)} { transform: translate${axis}(${dir * 101}%); }\n  ${pct(to)}, 100% { transform: translate${axis}(0); }`;
    return `@keyframes ml-${name}-window {\n${frames(sign)}\n}\n@keyframes ml-${name}-thread {\n${frames(-sign)}\n}\n`;
  };
  const frame = (t, x, y) => `  ${pct(t)} { transform: translate(${x}, ${y}); }`;
  const units = (v) => `calc(var(--ml-u) * ${v.toFixed(1)})`;
  const svgPoint = (d, share) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    let low = 0;
    let high = path.getTotalLength();
    for (let i = 0; i < 24; i += 1) {
      const middle = (low + high) / 2;
      if (path.getPointAtLength(middle).x < share * 1000) low = middle;
      else high = middle;
    }
    return path.getPointAtLength(low);
  };
  /** Where a contour crosses the edge of the sliding window: the last point at that height. */
  const crossing = (points, y) => {
    const i = points.findIndex((p, k) => k > 0 && (points[k - 1][1] - y) * (p[1] - y) <= 0);
    if (i < 1) return points[points.length - 1][0];
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    return lerp(ax, bx, by === ay ? 0 : (y - ay) / (by - ay));
  };
  const { climb, fall } = outline();
  const heights = { climb: [LOWEST.y, climb[climb.length - 1][1]], fall: [fall[0][1], LOWEST.y] };
  const frames = [];
  const stretch = (name, count, place) => {
    const [from, to] = THREAD_BEATS[name];
    for (let i = name === "enter" ? 0 : 1; i <= count; i += 1) frames.push(frame(lerp(from, to, i / count), ...place(i / count)));
  };
  stretch("enter", 6, (k) => [`calc(-50vw * ${(1 - k).toFixed(3)} + var(--ml-u) * ${(LOWEST.x * k).toFixed(1)})`, units(svgPoint(ENTER, k).y)]);
  for (const [name, points, count] of [["climb", climb, 14], ["fall", fall, 10]]) {
    stretch(name, count, (k) => {
      const y = lerp(...heights[name], k);
      return [units(crossing(points, y)), units(y)];
    });
  }
  stretch("leave", 6, (k) => [`calc(50vw * ${k.toFixed(3)} + var(--ml-u) * ${(LOWEST.x * (1 - k)).toFixed(1)})`, units(svgPoint(LEAVE, k).y)]);
  return [wipe("enter", "X", -1), wipe("climb", "Y", 1), wipe("fall", "Y", -1), wipe("leave", "X", -1), `@keyframes ml-bead {\n${frames.join("\n")}\n}\n`].join("");
}

