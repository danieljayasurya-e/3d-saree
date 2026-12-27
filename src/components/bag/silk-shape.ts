/** The folding saree as a mesh: one length of silk that pleats, turns to face you and folds in half. */

export interface Pose {
  /** How far each pleat has closed, in radians: 0 is a flat length, a quarter turn is a closed stack. */
  readonly gather: number;
  /** The stack turning, in radians, so that its front pleat faces the viewer. */
  readonly turn: number;
  /** The top half going over the back, 0 to 1. */
  readonly halve: number;
  /** Air left between two layers. */
  readonly gap: number;
  /** Loose movement in the cloth, 0 to 1. */
  readonly billow: number;
  /** Tilt of the whole piece, in radians. */
  readonly pitch: number;
  readonly yaw: number;
  readonly roll: number;
}

export interface Pull {
  /** Where it is held, from the middle of the piece. */
  readonly gripX: number;
  readonly gripY: number;
  /** How the rest of the cloth trails behind the hand. */
  readonly x: number;
  readonly y: number;
  /** Weight hanging from the hand, 0 to 1. */
  readonly droop: number;
}

const PLEATS = 7;
/** Height of the cloth when one pleat is one unit wide. */
export const CLOTH_HEIGHT = 2.1;
const SPINE = 0.02;
/** Cloth in one pleat, with its turn: a little over the unit it measures when folded. */
const PLEAT_LENGTH = 1.04;

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
/** Repeatable unevenness, so no two pleats line up exactly. */
const uneven = (i: number) => Math.sin(i * 12.9898 + 4.1) * 0.5 + Math.sin(i * 4.7) * 0.5;

const steps = (from: number, to: number, count: number) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / count);
/** Rows are packed tightly where the cloth folds in half. */
const ROWS = Float32Array.from([...steps(0, 0.22, 6), ...steps(0.22, 0.44, 10), ...steps(0.44, 0.515, 7), ...steps(0.515, 1, 12), 1]);

interface Column {
  readonly pleat: number;
  /** Place on the pleat's flat part, or, past 1, in the turn that follows it. */
  readonly at: number;
}
const TURN_STEPS = 6;
const COLUMNS: readonly Column[] = [
  ...Array.from({ length: PLEATS }, (_, pleat) => {
    const last = pleat === PLEATS - 1;
    // The front and back are seen whole, so they need enough columns to ripple.
    const flat = pleat === 0 || last ? 16 : 5;
    return [...steps(0, 1, flat), ...(last ? [] : steps(1, 2, TURN_STEPS))].map((at) => ({ pleat, at }));
  }).flat(),
  { pleat: PLEATS - 1, at: 1 },
];

export const ROW_COUNT = ROWS.length;
export const COLUMN_COUNT = COLUMNS.length;

/** True for the parts of the inner layers that nothing can reveal once the saree is folded. */
export function isBuried(column: number, row: number): boolean {
  const { pleat, at } = COLUMNS[column];
  const v = ROWS[row];
  return pleat > 0 && pleat < PLEATS - 1 && at >= 0.2 && at < 0.8 && v > 0.1 && v < 0.9;
}

export interface Mesh {
  /** x, y, z of every point; y is up and z is towards the viewer. */
  readonly points: Float32Array;
  readonly normals: Float32Array;
  /** Place on the cloth: along counts pleats, across runs from the top edge (0) to the hem (1). */
  readonly along: Float32Array;
  readonly across: Float32Array;
}

export const createMesh = (): Mesh => ({
  points: new Float32Array(ROW_COUNT * COLUMN_COUNT * 3),
  normals: new Float32Array(ROW_COUNT * COLUMN_COUNT * 3),
  along: new Float32Array(COLUMN_COUNT),
  across: ROWS,
});

/** The length seen from above: silk does not stretch, so it is drawn by walking along it. */
export function centreLine({ gather, turn, gap, billow }: Pose, time: number): { readonly x: Float32Array; readonly z: Float32Array; readonly along: Float32Array } {
  const closed = Math.min(1, Math.max(0, (gather - 0.8) / (Math.PI / 2 - 0.8)));
  const bend = lerp(0.62, (Math.PI * gap) / 2, closed ** 0.6);
  const x = new Float32Array(COLUMN_COUNT);
  const z = new Float32Array(COLUMN_COUNT);
  const along = new Float32Array(COLUMN_COUNT);
  const heading = ({ pleat, at }: Column, s: number) => {
    const side = pleat % 2 ? -1 : 1;
    const swing = at <= 1 ? side : side * (1 - 2 * (at - 1));
    return swing * gather - turn + billow * 0.3 * Math.sin(s * 1.9 + time * 4.2);
  };
  const place = ({ pleat, at }: Column) => {
    // What the turns take up is missing from the flat parts, as the cloth cannot grow.
    const width = PLEAT_LENGTH - bend + 0.03 * uneven(pleat) * closed;
    return at <= 1 ? { pleat, local: at * width } : { pleat, local: width + (at - 1) * bend };
  };
  let [px, pz, middleX, middleZ, length] = [0, 0, 0, 0, 0];
  for (let i = 1; i < COLUMN_COUNT; i += 1) {
    const [from, to] = [place(COLUMNS[i - 1]), place(COLUMNS[i])];
    const step = from.pleat === to.pleat ? to.local - from.local : bend / TURN_STEPS;
    const a = heading(COLUMNS[i - 1], length);
    // A new pleat begins where the last turn ended, so its side has already changed.
    const b = heading(COLUMNS[i], length + step);
    px += Math.cos((a + b) / 2) * step;
    pz += Math.sin((a + b) / 2) * step;
    along[i] = to.pleat + Math.min(0.999, to.local / PLEAT_LENGTH);
    x[i] = px;
    z[i] = pz;
    middleX += px * step;
    middleZ += pz * step;
    length += step;
  }
  return { x: x.map((value) => value - middleX / length), z: z.map((value) => value - middleZ / length), along };
}

/** Rolls everything above the middle over the back of the stack. */
export function halved(y: number, depth: number, amount: number): readonly [y: number, z: number] {
  const angle = amount * Math.PI;
  if (y <= 0 || angle === 0) return [y, depth];
  // Each layer goes round the ones inside it, so the outer ones end a little higher at the back.
  const radius = SPINE + depth;
  const bent = Math.min(angle, y / radius);
  const rest = y - bent * radius;
  return [radius * Math.sin(bent) + rest * Math.cos(bent), radius * Math.cos(bent) - SPINE - rest * Math.sin(bent)];
}

export function shapeSilk(mesh: Mesh, pose: Pose, pull: Pull, time: number): void {
  const { points } = mesh;
  const { x: lineX, z: lineZ, along } = centreLine(pose, time);
  mesh.along.set(along);
  const back = lineZ.reduce((least, value) => Math.min(least, value), Infinity);
  const front = lineZ.reduce((most, value) => Math.max(most, value), -Infinity);
  const [cosP, sinP, cosY, sinY, cosR, sinR] = [Math.cos(pose.pitch), Math.sin(pose.pitch), Math.cos(pose.yaw), Math.sin(pose.yaw), Math.cos(pose.roll), Math.sin(pose.roll)];
  const loose = pose.billow;
  const rise = (pose.halve * CLOTH_HEIGHT) / 4;
  const middle = ((front - back) * (1 - pose.halve)) / 2;
  for (let c = 0; c < COLUMN_COUNT; c += 1) {
    const { pleat } = COLUMNS[c];
    const slip = uneven(pleat + 9) * 0.022 * (1 - loose);
    for (let r = 0; r < ROW_COUNT; r += 1) {
      const v = ROWS[r];
      const flat = (0.5 - v) * CLOTH_HEIGHT;
      const depth = lineZ[c] - back;
      const swell = loose * 0.13 * Math.sin(v * 5.2 + time * 7 + lineX[c] * 1.3) * (0.3 + v);
      // The same in every layer, or an inner one would poke through the front.
      const crease = 0.007 * Math.sin(lineX[c] * 9 + v * 19) * Math.sin(v * 27) + 0.02 * Math.sin(lineX[c] * 4.2 - v * 11);
      // Folded silk holds air: it is fullest in the middle of a pleat and flat at its edges.
      const plump = pose.halve * 0.075 * Math.max(0, 1 - 4 * lineX[c] * lineX[c]) * Math.sin(Math.min(1, Math.abs(v - 0.5) * 2) * Math.PI) * (0.3 + 0.7 * (depth / (front - back || 1)));
      const [foldedY, foldedZ] = halved(flat + slip, depth, pose.halve);
      let x = lineX[c] * (1 + loose * 0.34 * (v - 0.35)) + slip * 0.8;
      let y = foldedY + rise;
      let z = foldedZ - middle + swell + crease + plump;

      const [dx, dy] = [x - pull.gripX, y - pull.gripY];
      const reach = dx * dx + dy * dy;
      // Inner layers lag a little more than the front one, so the stack fans open when swung.
      const lag = reach * 0.55 + Math.max(0, front - back - depth) * 0.5 * pose.halve;
      x -= pull.x * lag;
      y -= pull.y * lag + pull.droop * dx * dx * 0.42;
      z -= Math.hypot(pull.x, pull.y) * reach * 0.35 + pull.droop * reach * 0.12;

      const turnedX = x * cosY + z * sinY;
      const turnedZ = z * cosY - x * sinY;
      const tiltedY = y * cosP - turnedZ * sinP;
      const at = (c * ROW_COUNT + r) * 3;
      points[at] = turnedX * cosR - tiltedY * sinR;
      points[at + 1] = turnedX * sinR + tiltedY * cosR;
      points[at + 2] = turnedZ * cosP + y * sinP;
    }
  }
  bendLight(mesh);
}

/** Works out which way each point faces, always turned towards the viewer. */
function bendLight({ points, normals }: Mesh): void {
  for (let c = 0; c < COLUMN_COUNT; c += 1) {
    const [left, right] = [Math.max(0, c - 1), Math.min(COLUMN_COUNT - 1, c + 1)];
    for (let r = 0; r < ROW_COUNT; r += 1) {
      const [a, b] = [(left * ROW_COUNT + r) * 3, (right * ROW_COUNT + r) * 3];
      const [u, d] = [(c * ROW_COUNT + Math.max(0, r - 1)) * 3, (c * ROW_COUNT + Math.min(ROW_COUNT - 1, r + 1)) * 3];
      const [ax, ay, az] = [points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]];
      const [bx, by, bz] = [points[u] - points[d], points[u + 1] - points[d + 1], points[u + 2] - points[d + 2]];
      const [nx, ny, nz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const size = 1 / (Math.hypot(nx, ny, nz) || 1);
      const at = (c * ROW_COUNT + r) * 3;
      normals[at] = nx * size;
      normals[at + 1] = ny * size;
      normals[at + 2] = nz * size;
    }
  }
}
