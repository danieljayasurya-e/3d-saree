/* eslint-disable @typescript-eslint/no-unused-vars -- render.mjs loads these files into one page, where they use each other. */
/* Peacock train feathers, drawn barb by barb. Lengths are in units where the whole train is 1000 long. */

const VIOLET = hex("#17104f");
const INDIGO = hex("#2b1f9c");
const TURQUOISE = hex("#0b8fa6");
const CYAN = hex("#2cc4c4");
const BRONZE = hex("#7d3f17");
const COPPER = hex("#c97a34");
const GOLD_GREEN = hex("#c9b84a");
const LEAF = hex("#3d8a45");
const TEAL = hex("#0e6a66");
const MOSS = hex("#1f5a3c");
const PALE = hex("#d8d884");
const SHAFT = hex("#e8dcb4");

/** Rings of the eye, by distance from its centre (1 = edge of the bronze). */
const EYE_RINGS = [
  [0.6, CYAN],
  [0.68, TURQUOISE],
  [0.72, hex("#5c3413")],
  [0.82, BRONZE],
  [0.95, COPPER],
  [1.02, hex("#8a5a22")],
  [1.06, MOSS],
  [1.11, GOLD_GREEN],
  [1.15, PALE],
  [1.2, LEAF],
  [1.42, MOSS],
  [1.6, GOLD_GREEN],
];

/** Colour of the eye at (x, y), where y points to the feather's tip. */
function eyeColour(x, y) {
  const egg = 1 + y * 0.1;
  const rho = Math.hypot(x * egg, y);
  // The dark heart sits low in the turquoise, with a notch where the shaft enters.
  const hx = x / 0.46;
  const hy = (y + 0.1) / 0.36;
  const notch = 0.62 * Math.exp(-hx * hx * 14) * smooth(0.35, -0.9, hy);
  const heart = Math.hypot(hx, hy) + notch;
  if (heart < 1.12) {
    const core = mix(VIOLET, INDIGO, smooth(0.25, 0.95, heart));
    return mix(core, TURQUOISE, smooth(0.92, 1.12, heart));
  }
  if (rho < 0.62) return mix(TURQUOISE, CYAN, smooth(0.36, 0.6, rho));
  return ramp(EYE_RINGS, rho);
}

/** Feathers bend very slightly to one side, so none is a ruled line. */
const shaftPoint = (s, length, bend) => ({ x: bend * s * s * length, y: s * length });

/**
 * One feather growing up the +y axis from the origin.
 * eye: half-height of the bronze ellipse. from: where the visible barbs start (0..1).
 */
function drawFeather(ctx, { length, eye, bend = 0, from = 0.1, seed, light = 1 }) {
  const random = seeded(seed);
  const eyeAt = 1 - (eye * 1.75) / length;
  const centre = shaftPoint(eyeAt, length, bend);
  const eyeWide = eye * 0.82;
  const colourAt = (x, y) => eyeColour((x - centre.x) / eyeWide, (y - centre.y) / eye);

  castShadow(ctx, centre, eye, length, bend);

  const barb = (s, side, angle, reach, curl, width, alpha) => {
    const root = shaftPoint(s, length, bend);
    const steps = 9;
    const hue = random();
    // Teal by the eye, turning to bronze and copper down the stem.
    const down = smooth(eyeAt, eyeAt - 0.45, s);
    const cool = mix(mix(TEAL, MOSS, hue), LEAF, random() * 0.7);
    const warm = mix(mix(BRONZE, COPPER, hue), GOLD_GREEN, random() * 0.6);
    const own = mix(cool, warm, clamp(0.12 + 0.55 * down + (random() - 0.5) * 0.7));
    // The two halves of the vane catch the light differently, as barbs lie at opposite slants.
    const gloss = (side < 0 ? 1.16 : 0.86) * (0.78 + random() * 0.44) * light;
    let x = root.x;
    let y = root.y;
    let heading = angle;
    for (let i = 0; i < steps; i += 1) {
      const t = (i + 0.5) / steps;
      const step = reach / steps;
      const nx = x + Math.sin(heading) * step * side;
      const ny = y + Math.cos(heading) * step;
      const rho = Math.hypot((nx - centre.x) / eyeWide, (ny - centre.y) / eye);
      const inEye = smooth(1.75, 1.32, rho);
      const shimmer = 0.8 + 0.45 * Math.sin(t * 3.1) ** 2;
      const tint = mix(scaleColour(own, shimmer), colourAt(nx, ny), inEye);
      ctx.strokeStyle = css(scaleColour(tint, gloss), alpha * (1 - 0.45 * t * (1 - inEye)));
      ctx.lineWidth = width * (1 - 0.55 * t);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      x = nx;
      y = ny;
      heading += curl / steps;
    }
  };

  // Loose, coppery barbs along the stem: sparse, uneven, with air between them.
  const looseTop = eyeAt - (eye * 1.05) / length;
  for (let s = from; s < looseTop; s += (1.5 + random() * 1.6) / length) {
    const grown = smooth(from, from + 0.25, s);
    for (const side of [-1, 1]) {
      const reach = eye * lerp(0.75, 1.5, grown) * (0.7 + random() * 0.55);
      barb(s, side, 0.95 - 0.3 * grown + random() * 0.16, reach, -0.55 + random() * 0.4, 1.15, 0.62 + random() * 0.3);
    }
  }

  // The fringe that frames the eye: barbs lean toward the tip all the way round it.
  const fringe = Math.round(eye * 7);
  for (let i = 0; i < fringe; i += 1) {
    const around = random() * Math.PI;
    const side = random() < 0.5 ? -1 : 1;
    const rim = 0.86 + random() * 0.12;
    const lean = around * 0.56;
    const reach = eye * lerp(0.46, 0.92, smooth(0.3, 2.6, around)) * (0.72 + random() * 0.5);
    const c = mix(mix(MOSS, LEAF, random()), mix(GOLD_GREEN, COPPER, random() * 0.7), random() ** 1.5 * 0.9);
    const gloss = (side < 0 ? 1.2 : 0.82) * (0.7 + random() * 0.55) * light;
    const x = centre.x + Math.sin(around) * eyeWide * rim * side;
    const y = centre.y + Math.cos(around) * eye * rim;
    const nx = x + Math.sin(lean) * reach * side;
    const ny = y + Math.cos(lean) * reach;
    ctx.strokeStyle = css(scaleColour(c, gloss), 0.82);
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.sin(lean + 0.3) * reach * 0.55 * side, y + Math.cos(lean + 0.3) * reach * 0.55, nx, ny);
    ctx.stroke();
  }

  drawEye(ctx, centre, eyeWide, eye, random, light);

  const stem = ctx.createLinearGradient(0, 0, 0, length);
  stem.addColorStop(0, css(scaleColour(SHAFT, 0.35 * light), 1));
  stem.addColorStop(eyeAt - (eye * 2.6) / length, css(scaleColour(SHAFT, 0.5 * light), 0.9));
  stem.addColorStop(eyeAt - eye / length, css(scaleColour(SHAFT, light), 0.95));
  stem.addColorStop(1, css(scaleColour(COPPER, light), 0.8));
  ctx.strokeStyle = stem;
  for (let i = 0; i < 40; i += 1) {
    const a = shaftPoint(lerp(0, eyeAt - (eye * 0.42) / length, i / 40), length, bend);
    const b = shaftPoint(lerp(0, eyeAt - (eye * 0.42) / length, (i + 1) / 40), length, bend);
    ctx.lineWidth = lerp(3.4, 1.1, i / 40);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

/** Each feather shades the ones behind it, which is what gives the train its depth. */
function castShadow(ctx, centre, eye, length, bend) {
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  const y = centre.y - eye * 0.35;
  const shade = ctx.createRadialGradient(centre.x, y, eye * 0.6, centre.x, y, eye * 2.3);
  shade.addColorStop(0, "rgba(2,16,20,0.82)");
  shade.addColorStop(0.45, "rgba(2,16,20,0.5)");
  shade.addColorStop(1, "rgba(2,16,20,0)");
  ctx.fillStyle = shade;
  ctx.fillRect(centre.x - eye * 2.4, y - eye * 2.4, eye * 4.8, eye * 4.8);
  ctx.strokeStyle = "rgba(2,16,20,0.09)";
  for (let i = 1; i <= 6; i += 1) {
    ctx.lineWidth = eye * 0.4 * i;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(bend * length * 0.6, centre.y - eye);
    ctx.stroke();
  }
  ctx.restore();
}

/** The closed vane of the eye: fine barbs packed side by side, coloured by the rings. */
function drawEye(ctx, centre, wide, high, random, light) {
  // A solid ground first, so no gap between barbs shows what is behind the eye.
  for (let ring = 24; ring >= 1; ring -= 1) {
    const rho = (ring / 24) * 1.1;
    ctx.fillStyle = css(scaleColour(eyeColour(rho, 0), 0.72 * light));
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, wide * rho, high * rho, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const count = Math.round(high * 120);
  for (let i = 0; i < count; i += 1) {
    const side = random() < 0.5 ? -1 : 1;
    const v = random() * 2.4 - 1.2;
    const u = random() * 1.2;
    const rho = Math.hypot(u * (1 + v * 0.1), v);
    if (rho > 1.2) continue;
    // Barb direction: nearly along the shaft at the centre, fanning out toward the rim.
    const heading = clamp(0.35 + u * 0.75 - v * 0.35, 0.05, 1.3);
    const reach = (0.035 + random() * 0.045) * high;
    const x = centre.x + u * side * wide;
    const y = centre.y + v * high;
    const nx = x + Math.sin(heading) * reach * side;
    const ny = y + Math.cos(heading) * reach;
    const c = eyeColour(((x + nx) / 2 - centre.x) / wide, ((y + ny) / 2 - centre.y) / high);
    // Neighbouring barbs share a tone, so streaks run the way the vane grows.
    const strand = Math.sin((u * 1.4 - v) * 38 * side) * Math.sin((u * 1.4 - v) * 91 + 1.7);
    // Light rakes across from the upper left; the vane is slightly domed.
    const dome = 1.02 - 0.24 * u * side + 0.24 * v - 0.18 * rho * rho;
    const gloss = dome * (0.98 + strand * 0.13 + (random() - 0.5) * 0.2) * light;
    ctx.strokeStyle = css(scaleColour(c, gloss), 0.95 * smooth(1.2, 1.06, rho));
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nx, ny);
    ctx.stroke();
  }
  // A soft glint where the dome faces the light.
  const glint = ctx.createRadialGradient(centre.x - wide * 0.3, centre.y + high * 0.45, 0, centre.x - wide * 0.3, centre.y + high * 0.45, high * 0.7);
  glint.addColorStop(0, "rgba(255,250,225,0.3)");
  glint.addColorStop(1, "rgba(255,250,225,0)");
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = glint;
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y, wide, high, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The outermost feathers have no eye: they end in an open crescent, which makes the train's lacy rim. */
function drawFishtail(ctx, { length, spread, bend = 0, from = 0.5, seed, light = 1 }) {
  const random = seeded(seed);
  for (let s = from; s < 1; s += 1.1 / length) {
    const k = smooth(from, 1, s);
    const root = shaftPoint(s, length, bend);
    for (const side of [-1, 1]) {
      const reach = spread * lerp(0.5, 1.6, k ** 5) * (0.75 + random() * 0.4);
      const heading = lerp(0.7, 0.86, k ** 4) + random() * 0.14;
      const c = mix(mix(TEAL, GOLD_GREEN, random()), COPPER, random() * 0.6);
      const tipX = root.x + Math.sin(heading) * reach * side;
      const tipY = root.y + Math.cos(heading) * reach;
      ctx.strokeStyle = css(scaleColour(c, (side < 0 ? 1.1 : 0.85) * (0.75 + random() * 0.4) * light), 0.6);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(root.x, root.y);
      ctx.quadraticCurveTo(root.x + Math.sin(heading + 0.35) * reach * 0.5 * side, root.y + Math.cos(heading + 0.35) * reach * 0.5, tipX, tipY);
      ctx.stroke();
    }
  }
}

/** Burnished scales that cover the base of the train: gold-green, each edged in black. */
function drawScale(ctx, x, y, size, turn, random, light) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(-size * 0.8, -size);
    ctx.bezierCurveTo(-size * 1.05, size * 0.25, -size * 0.55, size * 0.95, 0, size);
    ctx.bezierCurveTo(size * 0.55, size * 0.95, size * 1.05, size * 0.25, size * 0.8, -size);
  };
  outline();
  ctx.fillStyle = css(hex("#04191a"));
  ctx.fill();
  ctx.scale(0.86, 0.86);
  ctx.translate(0, -size * 0.06);
  outline();
  const tint = mix(hex("#b8963a"), hex("#1d8f72"), clamp(random() * 0.8 + 0.1));
  const fill = ctx.createLinearGradient(0, size, 0, -size * 0.7);
  fill.addColorStop(0, css(scaleColour(mix(tint, hex("#ffe9a0"), 0.35), light)));
  fill.addColorStop(0.3, css(scaleColour(tint, light)));
  fill.addColorStop(0.62, css(scaleColour(mix(tint, BRONZE, 0.7), light * 0.62)));
  fill.addColorStop(1, css(hex("#052322")));
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.clip();
  ctx.lineWidth = 0.45;
  for (let i = 0; i < 34; i += 1) {
    const a = (i / 33 - 0.5) * 2;
    ctx.strokeStyle = css(random() < 0.5 ? hex("#ffe7a2") : hex("#03201c"), 0.28);
    ctx.beginPath();
    ctx.moveTo(a * size * 0.3, -size);
    ctx.lineTo(a * size, size);
    ctx.stroke();
  }
  ctx.restore();
}
