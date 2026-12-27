import { DataTexture, FloatType, RGBAFormat } from "three";
import { hanging } from "@/lib/hanging";
import type { HungFrame } from "../silk-material";
import { NAME_SHAPE } from "./woven-name";
import { FULLNESS, HangingCloth, type ClothHand } from "./hanging-cloth";

export interface HangingView {
  /** How far the scroll has lowered it: 0 = above the screen, 1 = in place. */
  readonly lowered: number;
  /** Half the view's size in world units, at the cloth. */
  readonly half: readonly [number, number];
  readonly eye: number;
  /** The page's other silk has left the view, so this one may come in. */
  readonly clear: boolean;
}

/** The hooks are just out of sight. */
const ABOVE = 0.14;
/** Share of the view's width that the cloth spans. */
const SPAN = { wide: 0.8, tall: 0.86 } as const;
const TASSELS = 0.42;
const FOLLOW = 7;
/** From letting it fall until the next one has opened. */
const OPENS = 1;
/** How wide the zari border is, as a share of the cloth, and the most it may be. */
const BORDER = [0.16, 0.56] as const;
/** Height of the woven name between the border and the hooks. */
const NAME = 0.42;
/** A size this close to the last one keeps its cloth: a phone's address bar comes and goes all the time. */
const SAME = 0.04;
/** A screen too low for this much silk above the names goes without. */
const SHORTEST = 1;

/** Hangs, drops and lowers the silk at the end of the page. Updated in place on every frame. */
export class HangingSilk {
  cloth: HangingCloth | null = null;
  weave = 0;
  size: readonly [number, number] = [1, 1];
  border = 0;
  frame: HungFrame | null = null;
  private points: DataTexture | null = null;
  private raised = 0;
  private since = 0;
  private covered = false;
  private told = false;
  private hand = { x: 0, y: 0, vx: 0, vy: 0 };

  /** Returns whether the silk is there to be drawn. */
  update(seconds: number, { lowered, half, eye, clear }: HangingView): boolean {
    if (!this.cloth && !(clear && lowered > 0)) return false;
    const top = half[1] + ABOVE;
    const height = top - half[1] * (1 - 2 * hanging.foot) - TASSELS;
    if (height < SHORTEST) {
      this.away();
      return false;
    }
    const width = 2 * half[0] * (half[0] < half[1] * 0.9 ? SPAN.tall : SPAN.wide) * FULLNESS;
    if (!this.cloth || Math.abs(width / this.size[0] - 1) > SAME || Math.abs(height / this.size[1] - 1) > SAME) {
      if (!this.cloth) this.raised = 1;
      this.size = [width, height];
      this.weave = hanging.weave;
      this.cloth = new HangingCloth({ width, height, eye });
      this.told = false;
      this.since = OPENS;
      this.cloth.hang(top + this.raised * (height + TASSELS + ABOVE));
      this.draw(this.cloth);
    }

    const { cloth } = this;
    this.raised += (1 - lowered - this.raised) * (1 - Math.exp(-FOLLOW * seconds));
    this.since += seconds;
    const hooks = top + this.raised * (height + TASSELS + ABOVE);
    cloth.step(seconds, hooks, this.reach(seconds, half));
    // On a fast screen some frames are too short for the cloth to look at the hand.
    if (cloth.pressed === hanging.hand.down) hanging.pressed = null;

    if (cloth.slipped && !this.told) {
      this.told = true;
      if (hanging.weave === this.weave) hanging.onPulled?.();
    }
    if (hanging.weave !== this.weave) cloth.letGo();
    if (cloth.slipped && !cloth.held && cloth.highest < -half[1] - TASSELS) {
      this.weave = hanging.weave;
      this.told = false;
      this.since = 0;
      cloth.drop(hooks);
    }
    this.cover(!cloth.slipped && !cloth.held && this.since >= OPENS && this.raised < 0.12);
    if (lowered === 0 && this.raised > 0.97) this.away();
    else this.points!.needsUpdate = true;
    return this.cloth !== null;
  }

  dispose(): void {
    this.away();
  }

  /** Puts a new cloth's points where the shader can read them, and finds room on it for the name. */
  private draw({ points, grid }: HangingCloth): void {
    const [width, height] = this.size;
    this.points?.dispose();
    this.points = new DataTexture(points, grid[0], grid[1], RGBAFormat, FloatType);
    this.border = Math.min(BORDER[0] * width, BORDER[1]);
    const halfWidth = Math.min(width / 2 - this.border * 1.45, height * NAME * NAME_SHAPE * 0.5);
    this.frame = {
      points: this.points,
      grid,
      nameAt: [width / 2, (height - ABOVE + this.border) / 2, halfWidth, halfWidth / NAME_SHAPE],
    };
  }

  private away(): void {
    this.points?.dispose();
    this.points = this.frame = this.cloth = null;
    this.cover(false);
  }

  private cover(covered: boolean): void {
    if (covered === this.covered) return;
    this.covered = covered;
    hanging.onCovered?.(covered);
  }

  /** The hand's place and its speed, evened out so a jumpy mouse does not tear at the cloth. */
  private reach(seconds: number, half: readonly [number, number]): ClothHand {
    const { hand } = this;
    const { present, down } = hanging.hand;
    const at = hanging.pressed ?? hanging.hand;
    const [x, y] = [at.x * half[0], at.y * half[1]];
    const ease = 1 - Math.exp(-14 * seconds);
    const speed = (now: number, before: number) => (present && seconds > 0 ? Math.max(-9, Math.min(9, (now - before) / seconds)) : 0);
    this.hand = { x, y, vx: hand.vx + (speed(x, hand.x) - hand.vx) * ease, vy: hand.vy + (speed(y, hand.y) - hand.vy) * ease };
    return { ...this.hand, present, down };
  }
}
