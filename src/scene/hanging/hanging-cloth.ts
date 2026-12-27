/** The visitor's hand, in world units on the plane the cloth hangs in. */
export interface ClothHand {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly present: boolean;
  /** Pressed, so it takes hold of whatever is under it. */
  readonly down: boolean;
}

export interface ClothSize {
  readonly width: number;
  readonly height: number;
  /** Distance from the camera to the cloth. */
  readonly eye: number;
}

/** Distance between two points of the net. The surface drawn through them is smooth, so it can be this coarse. */
const CELL = 0.15;
const TICK = 1 / 120;
const SUBSTEPS = 3;
const H = TICK / SUBSTEPS;
/** After a pause the cloth carries on from where it was instead of catching up. */
const LONGEST_FRAME = 1 / 20;
const GRAVITY = 15;
const DRAG = 0.55;
/** How strongly the cloth is caught by air moving across it. */
const SAIL = 2.6;
const TOP_SPEED = 16;

/** Hooked along its whole top edge, a little closer together than it is wide, so it hangs in folds. */
export const FULLNESS = 1.2;
/** Columns from the front of one fold to the back of it. */
const HALF_FOLD = 4;
const FOLD = 0.17;
/** Its weight and the way it was folded draw it back to hanging straight. */
const STRAIGHTENS = 8;
/** A strip that has flipped over cannot right itself, so for a moment after a hand lets go it is eased straight: the share per tick, and for how long. */
const UNTWIST = { ease: 0.016, seconds: 2.4 } as const;
/** A new one comes rolled up, as it left the loom. */
const ROLL = { radius: 0.07, perHeight: 0.035, wind: 0.012 } as const;
const UNROLL_SECONDS = 0.85;
/** The cloth gives this much before it pulls on its hooks. */
const GIVE = 1.05;
/** Pulled this much further than it reaches, it slips off. */
const SLIP = 0.42;
const SLIP_COLUMNS = 95;
const REACH = 0.62;
const GRIP = 2;

const TASSEL_GAP = 0.135;
export const MAX_TASSELS = 96;
const [HEAD, SKIRT] = [0.1, 0.27];

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const spline = (t: number, k: number) => [(1 - t) ** 3, 3 * t ** 3 - 6 * t ** 2 + 4, -3 * t ** 3 + 3 * t ** 2 + 3 * t + 1, t ** 3][k] / 6;

/**
 * A sheet of silk on a row of hooks: a net of points held together by threads that hardly stretch.
 * The arrays are written in place, thousands of times a second; new ones each time would make the page stutter.
 */
export class HangingCloth {
  readonly cols: number;
  readonly rows: number;
  /** x, y, z and nothing for every point, with a margin of one point all round, as the shader reads them. */
  readonly points: Float32Array<ArrayBuffer>;
  readonly grid: readonly [number, number];
  readonly tassels: { readonly count: number; readonly roots: Float32Array; readonly heads: Float32Array; readonly tips: Float32Array };
  /** A hand has hold of it. */
  held = false;
  /** It is off its hooks, or coming off them. */
  slipped = false;
  highest = 0;

  private readonly now: Float64Array;
  private readonly before: Float64Array;
  private readonly push: Float64Array;
  private readonly before2: { readonly heads: Float32Array; readonly tips: Float32Array };
  private readonly fixed: Uint8Array;
  private readonly cellX: number;
  private readonly cellY: number;
  private readonly across: number;
  private readonly hooks: Float64Array;
  private hookY = 0;
  private left = 0;
  private time = 0;
  private opened = 0;
  private openFrom = 0;
  /** Whether the hand was down when the cloth last looked. */
  pressed = false;
  private loose = 0;
  /** Rows that have come off the roll so far, and all of them once it is open. */
  private open = 0;
  private readonly grip = { col: 0, row: 0, x: 0, y: 0, z: 0 };

  constructor(private readonly size: ClothSize) {
    this.cols = Math.max(12, Math.round(size.width / CELL / HALF_FOLD) * HALF_FOLD + 1);
    this.rows = Math.max(12, Math.round(size.height / CELL) + 1);
    this.cellX = size.width / (this.cols - 1);
    this.cellY = size.height / (this.rows - 1);
    this.across = Math.hypot(this.cellX, this.cellY);
    this.hooks = Float64Array.from({ length: this.cols }, (_, col) => ((col / (this.cols - 1) - 0.5) * size.width) / FULLNESS);
    const total = this.cols * this.rows;
    this.now = new Float64Array(total * 3);
    this.before = new Float64Array(total * 3);
    this.push = new Float64Array(total * 3);
    this.fixed = new Uint8Array(this.cols);
    this.grid = [this.cols + 2, this.rows + 2];
    this.points = new Float32Array(this.grid[0] * this.grid[1] * 4);
    const count = Math.min(MAX_TASSELS, Math.floor(size.width / FULLNESS / TASSEL_GAP));
    this.tassels = { count, roots: new Float32Array(count * 3), heads: new Float32Array(count * 3), tips: new Float32Array(count * 3) };
    this.before2 = { heads: new Float32Array(count * 3), tips: new Float32Array(count * 3) };
  }

  /** Hanging still, at its full length. */
  hang(hookY: number): void {
    this.place(hookY, (row, col) => [-row * this.cellY, FOLD * Math.sin((col / HALF_FOLD) * Math.PI)]);
  }

  /** Rolled up at the hooks, about to fall open. */
  drop(hookY: number): void {
    this.hang(hookY);
    this.open = 0;
    this.roll();
    this.before.set(this.now);
  }

  letGo(): void {
    if (this.slipped) return;
    this.open = this.rows;
    this.slipped = true;
    this.opened = 0;
    this.openFrom = this.held ? this.grip.col : (this.cols - 1) / 2;
  }

  /** Where a part of the cloth is now, measured across it and down it from 0 to 1. */
  pointAt(across: number, down: number): [number, number, number] {
    const i = this.index(Math.round(across * (this.cols - 1)), Math.round(down * (this.rows - 1)));
    return [this.now[i], this.now[i + 1], this.now[i + 2]];
  }

  step(seconds: number, hookY: number, hand: ClothHand): void {
    this.left = Math.min(LONGEST_FRAME, this.left + seconds);
    // The air changes slowly enough to be felt once a frame.
    let felt = false;
    const lowered = (hookY - this.hookY) / Math.max(1, Math.floor(this.left / TICK));
    while (this.left >= TICK) {
      this.left -= TICK;
      this.time += TICK;
      this.hookY += lowered;
      this.unroll();
      this.takeHold(hand);
      if (!felt) this.feel(hand);
      felt = true;
      for (let i = 0; i < SUBSTEPS; i++) this.move(i);
      this.keepLength();
      this.swing(hand);
    }
    this.publish();
  }

  private index(col: number, row: number): number {
    return (row * this.cols + col) * 3;
  }

  private place(hookY: number, shape: (row: number, col: number) => readonly [number, number]): void {
    const { now, cols, rows } = this;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const i = this.index(col, row);
        const [y, z] = shape(row, col);
        now[i] = this.hooks[col];
        now[i + 1] = hookY + y;
        now[i + 2] = z;
      }
    this.before.set(now);
    for (let col = 0; col < cols; col++) this.fixed[col] = 1;
    Object.assign(this, { hookY, left: 0, held: false, slipped: false, opened: 0, loose: this.time, open: this.rows });
    this.root();
    const { roots, heads, tips } = this.tassels;
    for (let i = 0; i < roots.length; i += 3) {
      heads.set([roots[i], roots[i + 1] - HEAD, roots[i + 2]], i);
      tips.set([roots[i], roots[i + 1] - HEAD - SKIRT, roots[i + 2]], i);
    }
    this.before2.heads.set(heads);
    this.before2.tips.set(tips);
    this.publish();
  }

  /** Finds the point under a hand that has just pressed, then moves it with the hand as far as the hooks allow. */
  private takeHold(hand: ClothHand): void {
    const { now, cols, rows, grip, size } = this;
    const justPressed = hand.down && !this.pressed;
    this.pressed = hand.down;
    if (!hand.down && this.held) {
      this.held = false;
      this.loose = this.time;
    }
    if (justPressed) {
      let nearest = CELL * 1.6;
      for (let row = 1; row < rows; row++)
        for (let col = 0; col < cols; col++) {
          const i = this.index(col, row);
          const near = size.eye / (size.eye - now[i + 2]);
          const distance = Math.hypot(now[i] * near - hand.x, now[i + 1] * near - hand.y);
          if (distance >= nearest) continue;
          nearest = distance;
          this.held = true;
          Object.assign(grip, { col, row, x: now[i], y: now[i + 1], z: now[i + 2] });
        }
    }
    if (this.held) {
      // Drawn towards the visitor as it is pulled, so it stands out in a peak.
      const z = 0.3 + 0.3 * Math.min(1, Math.hypot(hand.x - grip.x, hand.y - grip.y));
      const far = (size.eye - z) / size.eye;
      const follow = 1 - Math.exp(-20 * TICK);
      grip.x += (hand.x * far - grip.x) * follow;
      grip.y += (hand.y * far - grip.y) * follow;
      grip.z += (z - grip.z) * follow * 0.5;
      if (!this.slipped) {
        const hookX = this.hooks[grip.col];
        const dx = grip.x - hookX;
        const dy = grip.y - this.hookY;
        const dz = grip.z;
        const reach = Math.hypot(dx, dy, dz);
        const longest = grip.row * this.cellY * GIVE + CELL;
        if (reach > longest) {
          const k = longest / reach;
          grip.x = hookX + dx * k;
          grip.y = this.hookY + dy * k;
          grip.z = dz * k;
          if (Math.hypot(hand.x * far - grip.x, hand.y * far - grip.y) > SLIP) this.letGo();
        }
      }
    }
    if (this.slipped && this.opened < cols) {
      this.opened += SLIP_COLUMNS * TICK;
      for (let col = 0; col < cols; col++) if (Math.abs(col - this.openFrom) <= this.opened) this.fixed[col] = 0;
    }
  }

  /** Air and the passing hand, worked out once a tick. */
  private feel(hand: ClothHand): void {
    const { now, before, push, cols, rows, time, hooks } = this;
    const straightens = this.slipped || this.held ? 0 : STRAIGHTENS;
    const brushing = hand.present && !this.held;
    const quick = Math.min(1, Math.hypot(hand.vx, hand.vy) / 3);
    const line = cols * 3;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const i = this.index(col, row);
        const a = col + 1 < cols ? i + 3 : i;
        const b = col > 0 ? i - 3 : i;
        const c = row > 0 ? i - line : i;
        const d = row + 1 < rows ? i + line : i;
        const ux = now[a] - now[b];
        const uy = now[a + 1] - now[b + 1];
        const uz = now[a + 2] - now[b + 2];
        const vx = now[c] - now[d];
        const vy = now[c + 1] - now[d + 1];
        const vz = now[c + 2] - now[d + 2];
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= size;
        ny /= size;
        nz /= size;
        const x = now[i];
        const y = now[i + 1];
        const z = now[i + 2];
        const sx = (x - before[i]) / H;
        const sy = (y - before[i + 1]) / H;
        const sz = (z - before[i + 2]) / H;
        const breeze = 0.34 * Math.sin(x * 0.8 + time * 0.9) + 0.24 * Math.sin(x * 1.9 - time * 1.4 + y * 1.3);
        const caught = (nx * (0.12 - sx) + ny * -sy + nz * (breeze - sz)) * SAIL;
        let px = nx * caught - sx * DRAG + (hooks[col] - x) * straightens;
        let py = ny * caught - sy * DRAG - GRAVITY;
        let pz = nz * caught - sz * DRAG + (FOLD * Math.sin((col / HALF_FOLD) * Math.PI) - z) * straightens;
        if (brushing) {
          const dx = x - hand.x;
          const dy = y - hand.y;
          const away = dx * dx + dy * dy;
          if (away < 1) {
            const near = Math.exp((-away / (REACH * REACH)) * 2.5);
            px += (hand.vx * 0.5 - sx) * near * 9 * quick;
            py += (hand.vy * 0.5 - sy) * near * 9 * quick;
            pz -= near * (7 + 22 * quick);
          }
        }
        push[i] = px;
        push[i + 1] = py;
        push[i + 2] = pz;
      }
  }

  private move(substep: number): void {
    const { now, before, push, cols, rows, fixed } = this;
    const furthest = TOP_SPEED * H;
    for (let i = 0; i < now.length; i++) {
      const at = now[i];
      now[i] = at + clamp(at - before[i], -furthest, furthest) + push[i] * H * H;
      before[i] = at;
    }
    this.grab();
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const i = this.index(col, row);
        if (col + 1 < cols) this.tie(i, i + 3, this.cellX, 1);
        if (row + 1 < rows) this.tie(i, i + cols * 3, this.cellY, 1);
        // Threads slide over each other and bend easily, so these are weak and every other pass is enough.
        if (substep % 2) continue;
        if (col + 1 < cols && row + 1 < rows) {
          this.tie(i, i + (cols + 1) * 3, this.across, 0.12);
          this.tie(i + 3, i + cols * 3, this.across, 0.12);
        }
        if (col + 2 < cols) this.tie(i, i + 6, this.cellX * 2, 0.05);
        if (row + 2 < rows) this.tie(i, i + cols * 6, this.cellY * 2, 0.09);
      }
    for (let col = 0; col < cols; col++) {
      if (!fixed[col]) continue;
      now[col * 3] = this.hooks[col];
      now[col * 3 + 1] = this.hookY;
      now[col * 3 + 2] = FOLD * Math.sin((col / HALF_FOLD) * Math.PI);
    }
    this.roll();
    this.grab();
  }

  /** Falls faster and faster, as anything heavy does. */
  private unroll(): void {
    if (this.open >= this.rows) return;
    const seconds = this.time - this.loose;
    this.open = seconds >= UNROLL_SECONDS ? this.rows : (seconds / UNROLL_SECONDS) ** 2 * this.rows;
  }

  /** Winds whatever has not come off yet round the roll. */
  private roll(): void {
    const { now, cols, rows, open } = this;
    if (open >= rows) return;
    const radius = ROLL.radius + ROLL.perHeight * (rows - open) * this.cellY;
    for (let row = Math.floor(open) + 1; row < rows; row++) {
      const wound = (row - open) * this.cellY;
      const turn = wound / radius;
      const out = radius - ROLL.wind * turn;
      for (let col = 0; col < cols; col++) {
        const i = this.index(col, row);
        now[i] = this.hooks[col];
        now[i + 1] = this.hookY - open * this.cellY - out * Math.sin(turn);
        now[i + 2] = FOLD * Math.sin((col / HALF_FOLD) * Math.PI) + radius - out * Math.cos(turn);
      }
    }
  }

  /** A pinch is wider than one point, and softer towards its edge. */
  private grab(): void {
    if (!this.held) return;
    const { now, grip, cols, rows } = this;
    for (let row = Math.max(0, grip.row - GRIP); row <= Math.min(rows - 1, grip.row + GRIP); row++)
      for (let col = Math.max(0, grip.col - GRIP); col <= Math.min(cols - 1, grip.col + GRIP); col++) {
        const dc = col - grip.col;
        const dr = row - grip.row;
        const hold = Math.max(0, 1 - Math.hypot(dc, dr) / (GRIP + 0.6)) ** 1.5;
        const i = this.index(col, row);
        now[i] += (grip.x + dc * this.cellX * 0.6 - now[i]) * hold;
        now[i + 1] += (grip.y - dr * this.cellY * 0.6 - now[i + 1]) * hold;
        now[i + 2] += (grip.z - now[i + 2]) * hold;
      }
  }

  private tie(a: number, b: number, length: number, strength: number): void {
    const { now } = this;
    const dx = now[b] - now[a];
    const dy = now[b + 1] - now[a + 1];
    const dz = now[b + 2] - now[a + 2];
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    const k = ((distance - length) / distance) * 0.5 * strength;
    now[a] += dx * k;
    now[a + 1] += dy * k;
    now[a + 2] += dz * k;
    now[b] -= dx * k;
    now[b + 1] -= dy * k;
    now[b + 2] -= dz * k;
  }

  /** Nothing may hang lower than its own hook allows: silk does not stretch like rubber. */
  private keepLength(): void {
    if (this.slipped) return;
    const { now, before, cols, rows } = this;
    const ease = this.held ? 0 : UNTWIST.ease * Math.max(0, 1 - (this.time - this.loose) / UNTWIST.seconds);
    for (let col = 0; col < cols; col++) {
      const hookX = this.hooks[col];
      const fold = FOLD * Math.sin((col / HALF_FOLD) * Math.PI);
      for (let row = 1; row < rows; row++) {
        const i = this.index(col, row);
        const toX = (hookX - now[i]) * ease;
        const toZ = (fold - now[i + 2]) * ease;
        now[i] += toX;
        before[i] += toX;
        now[i + 2] += toZ;
        before[i + 2] += toZ;
        const dx = now[i] - hookX;
        const dy = now[i + 1] - this.hookY;
        const dz = now[i + 2];
        const reach = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const longest = row * this.cellY * GIVE + CELL;
        if (reach <= longest) continue;
        const k = longest / reach;
        now[i] = hookX + dx * k;
        now[i + 1] = this.hookY + dy * k;
        now[i + 2] = dz * k;
      }
    }
  }

  /** Finds the hem where the drawn surface has it, and ties a tassel to it at every step. */
  private root(): void {
    const { now, cols, rows, tassels } = this;
    const last = this.index(0, rows - 1);
    for (let t = 0; t < tassels.count; t++) {
      const at = ((t + 0.5) / tassels.count) * (cols - 1);
      const cell = Math.floor(at);
      for (let axis = 0; axis < 3; axis++) {
        let value = 0;
        for (let k = 0; k < 4; k++) value += spline(at - cell, k) * now[last + clamp(cell + k - 1, 0, cols - 1) * 3 + axis];
        tassels.roots[t * 3 + axis] = value;
      }
    }
  }

  private swing(hand: ClothHand): void {
    this.root();
    const { roots, heads, tips, count } = this.tassels;
    const slow = Math.exp(-3.4 * TICK);
    for (let i = 0; i < count * 3; i += 3) {
      const near = hand.present ? Math.exp(-((heads[i] - hand.x) ** 2 + (tips[i + 1] + SKIRT / 2 - hand.y) ** 2) / 0.05) : 0;
      const sway = 0.4 * Math.sin(this.time * 1.3 + i * 0.05) * TICK * TICK;
      for (const [part, last] of [[heads, this.before2.heads], [tips, this.before2.tips]] as const)
        for (let axis = 0; axis < 3; axis++) {
          const at = part[i + axis];
          const force = axis === 0 ? sway + near * hand.vx * 14 * TICK * TICK : axis === 1 ? -GRAVITY * TICK * TICK : 0;
          part[i + axis] = at + clamp((at - last[i + axis]) * slow, -TOP_SPEED * TICK, TOP_SPEED * TICK) + force;
          last[i + axis] = at;
        }
      reel(roots, heads, i, HEAD);
      reel(heads, tips, i, SKIRT);
    }
  }

  /** Copies the net for the shader, continuing it by one point past every edge so the surface ends where the cloth does. */
  private publish(): void {
    const { now, points, cols, rows, grid } = this;
    this.highest = Number.NEGATIVE_INFINITY;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const i = this.index(col, row);
        const o = ((row + 1) * grid[0] + col + 1) * 4;
        points[o] = now[i];
        points[o + 1] = now[i + 1];
        points[o + 2] = now[i + 2];
        this.highest = Math.max(this.highest, now[i + 1]);
      }
    const extend = (to: number, step: number) => {
      for (let axis = 0; axis < 3; axis++) points[to + axis] = 2 * points[to + step + axis] - points[to + 2 * step + axis];
    };
    const line = grid[0] * 4;
    for (let row = 1; row <= rows; row++) {
      extend(row * line, 4);
      extend((row + 1) * line - 4, -4);
    }
    for (let col = 0; col < grid[0]; col++) {
      extend(col * 4, line);
      extend((grid[1] - 1) * line + col * 4, -line);
    }
  }
}

/** Keeps `to` at the end of a thread from `from`. */
function reel(from: Float32Array, to: Float32Array, i: number, length: number): void {
  const dx = to[i] - from[i];
  const dy = to[i + 1] - from[i + 1];
  const dz = to[i + 2] - from[i + 2];
  const k = length / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6);
  to[i] = from[i] + dx * k;
  to[i + 1] = from[i + 1] + dy * k;
  to[i + 2] = from[i + 2] + dz * k;
}
