import { heroPhases } from "./hero-phases";

/** Page order. The one cloth travels through all of them. */
export const SECTIONS = ["hero", "weaves", "anatomy", "maker", "craft", "film", "lookbook", "passage", "wall", "occasions", "tryon", "finale"] as const;
export type SectionId = (typeof SECTIONS)[number];

export const WEAVE_COUNT = 4;
export const ANATOMY_COUNT = 3;
export const CRAFT_COUNT = 4;

export interface StagePosition {
  readonly section: number;
  /** 0–1 while the section fills the screen. */
  readonly pinned: number;
  /** 0–1 while the next section scrolls in. */
  readonly exit: number;
}

export interface SectionBox {
  readonly top: number;
  readonly height: number;
}

/** Everything about the cloth that can glide from one value to another. */
export interface ClothPose {
  /** 0 = spread flat, 1 = drawn aside to `gathered`. */
  readonly sweep: number;
  /** Where the leading edge rests, in half-screens from the centre. */
  readonly gathered: number;
  /** How far the cloth is raised, in half-screens. Above about 2.6 it is out of sight. */
  readonly lift: number;
  /** 1 = pulled smooth. */
  readonly calm: number;
  /** 0 = bare warp threads, 1 = fully woven. */
  readonly loom: number;
  /** Camera offset in half-screens, and its distance. */
  readonly camX: number;
  readonly camY: number;
  readonly camZ: number;
}

export interface ClothState {
  readonly pose: ClothPose;
  readonly weave: { readonly from: number; readonly to: number; readonly wipe: number };
}

/** "studio" follows the try-on room, which can be lit or dark. */
export type Tone = "mist" | "ink" | "studio";

const OUT_OF_SIGHT = 2.8;
const CAMERA_Z = 8;
const TRY_ON_CURTAIN = 0.84;
const SPREAD: ClothPose = { sweep: 0, gathered: 0.5, lift: 0, calm: 0, loom: 1, camX: 0, camY: 0, camZ: CAMERA_Z };
const STILL_WEAVE = { from: 0, to: 0, wipe: 0 };

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const between = (value: number, from: number, to: number) => clamp((value - from) / (to - from));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function stagePosition(boxes: readonly SectionBox[], y: number, screen: number): StagePosition {
  const section = Math.max(0, boxes.findLastIndex((box) => y >= box.top));
  const box = boxes[section];
  if (!box) return { section: 0, pinned: 0, exit: 0 };
  const travel = Math.max(0, box.height - screen);
  const inside = y - box.top;
  return {
    section,
    pinned: travel === 0 ? 1 : clamp(inside / travel),
    exit: clamp((inside - travel) / Math.min(screen, box.height)),
  };
}

/** Splits progress into equal steps that rest, then blend into the next one near their end. */
export function stepAt(progress: number, steps: number) {
  const x = clamp(progress) * steps;
  const from = Math.min(steps - 1, Math.floor(x));
  const to = Math.min(steps - 1, from + 1);
  const blend = from === to ? 0 : ease(between(x - from, 0.6, 1));
  return { from, to, blend, active: blend >= 0.5 ? to : from };
}

export function mixPose(a: ClothPose, b: ClothPose, t: number): ClothPose {
  return {
    sweep: mix(a.sweep, b.sweep, t),
    gathered: mix(a.gathered, b.gathered, t),
    lift: mix(a.lift, b.lift, t),
    calm: mix(a.calm, b.calm, t),
    loom: mix(a.loom, b.loom, t),
    camX: mix(a.camX, b.camX, t),
    camY: mix(a.camY, b.camY, t),
    camZ: mix(a.camZ, b.camZ, t),
  };
}

/** Beside the text on wide screens, above it on tall ones. */
const besideText = (portrait: boolean): ClothPose =>
  portrait ? { ...SPREAD, lift: 1.36 } : { ...SPREAD, sweep: 1, gathered: -0.12 };

/** Close-ups of the end piece, the body, and the long border, framed to leave room for the words. */
const closeUps = (portrait: boolean): readonly ClothPose[] => {
  const smooth = { ...SPREAD, calm: 0.7 };
  return portrait
    ? [
        { ...smooth, camX: -0.62, camY: -0.05, camZ: 6 },
        { ...smooth, camX: 0.25, camY: 0.2, camZ: 6 },
        { ...smooth, camX: 0.1, camY: -1.35, camZ: 5 },
      ]
    : [
        { ...smooth, camX: -1.17, camY: 0, camZ: 4.4 },
        { ...smooth, camX: 0.15, camY: 0.2, camZ: 5 },
        { ...smooth, camX: 0.1, camY: -1.22, camZ: 4.2 },
      ];
};

const outOfTheWay = (_: number, portrait: boolean): ClothState => ({
  pose: portrait ? { ...SPREAD, lift: OUT_OF_SIGHT } : { ...SPREAD, sweep: 1, gathered: 1.5, lift: OUT_OF_SIGHT },
  weave: STILL_WEAVE,
});

const POSES: Record<SectionId, (progress: number, portrait: boolean) => ClothState> = {
  hero: (p, portrait) => ({
    pose: { ...SPREAD, sweep: heroPhases(p).sweep, gathered: portrait ? 0.74 : 0.5 },
    weave: STILL_WEAVE,
  }),
  weaves: (p, portrait) => {
    const { from, to, blend } = stepAt(p, WEAVE_COUNT);
    return { pose: besideText(portrait), weave: { from, to, wipe: blend } };
  },
  anatomy: (p, portrait) => {
    const { from, to, blend } = stepAt(p, ANATOMY_COUNT);
    const views = closeUps(portrait);
    return { pose: mixPose(views[from], views[to], blend), weave: STILL_WEAVE };
  },
  // Raised like a curtain; it comes apart into threads while nobody can see it.
  maker: (p, portrait) => ({
    pose: { ...besideText(portrait), calm: 0.9, lift: OUT_OF_SIGHT, loom: p < 0.5 ? 1 : 0 },
    weave: STILL_WEAVE,
  }),
  craft: (p, portrait) => ({
    pose: { ...besideText(portrait), calm: 0.9, loom: ease(between(p, 0.4, 0.8)) },
    weave: STILL_WEAVE,
  }),
  // Drawn off to the side as the film comes in, then out of the way of the galleries.
  film: (p, portrait) => ({
    pose: portrait
      ? { ...SPREAD, lift: OUT_OF_SIGHT }
      : { ...SPREAD, sweep: 1, gathered: 1.5, lift: p < 0.5 ? 0 : OUT_OF_SIGHT },
    weave: STILL_WEAVE,
  }),
  lookbook: outOfTheWay,
  passage: outOfTheWay,
  wall: outOfTheWay,
  occasions: outOfTheWay,
  // A curtain at the edge of the fitting room, always in the colour being tried on.
  tryon: (_, portrait) => ({
    pose: portrait ? { ...SPREAD, lift: OUT_OF_SIGHT } : { ...SPREAD, sweep: 1, gathered: TRY_ON_CURTAIN },
    weave: STILL_WEAVE,
  }),
  // The curtain goes up, and the silk that can be held comes down in its place.
  finale: (p, portrait) => ({
    pose: portrait
      ? { ...SPREAD, lift: OUT_OF_SIGHT }
      : { ...SPREAD, sweep: 1, gathered: TRY_ON_CURTAIN, lift: OUT_OF_SIGHT * ease(between(p, 0, 0.16)) },
    weave: STILL_WEAVE,
  }),
};

export function clothState({ section, pinned, exit }: StagePosition, portrait: boolean): ClothState {
  const current = POSES[SECTIONS[section]](pinned, portrait);
  const following = SECTIONS[section + 1];
  if (exit === 0 || !following) return current;
  const next = POSES[following](0, portrait);
  const t = ease(exit);
  const settled = current.weave.wipe >= 0.5 ? current.weave.to : current.weave.from;
  return { pose: mixPose(current.pose, next.pose, t), weave: { from: settled, to: next.weave.from, wipe: t } };
}

/** Text colour for each part of the header, from what lies behind it. */
export function toneAt({ section, pinned }: StagePosition, portrait: boolean, wide = !portrait): { start: Tone; middle: Tone; end: Tone } {
  const id = SECTIONS[section];
  if (id === "lookbook") return { start: "ink", middle: "ink", end: "ink" };
  if (id === "tryon") return { start: "studio", middle: "studio", end: portrait ? "studio" : "mist" };
  // In the wide layout (768px, as in globals.css) the loom's silk hangs behind the name once the copy has faded in.
  if (id === "hero" && pinned > 0.5) return { start: wide && heroPhases(pinned).copy > 0.4 ? "mist" : "ink", middle: "ink", end: "mist" };
  if (id === "weaves" && !portrait) return { start: "ink", middle: "mist", end: "mist" };
  return { start: "mist", middle: "mist", end: "mist" };
}
