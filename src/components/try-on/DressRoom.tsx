"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, NoColorSpace, SRGBColorSpace } from "three";
import { PhotoLoader, usePhotos } from "@/components/galleries/photo";
import { SceneCanvas, useWarmUp, type SceneCanvasEvents } from "@/components/galleries/SceneCanvas";
import { chosenDye, settledBath, soak } from "@/lib/colourway";
import type { Mix, Part } from "@/lib/mix";
import { DressMaterial } from "./dress-material";
import { frameFigure } from "./frame";
import { NOTCHES, restingWheel, spin, threadAtNotch, turnTo, type Ring, type Wheel } from "./wheel";

export interface Hand {
  /** Where the visitor's light or magnifier is, as fractions of the canvas. */
  readonly x: number;
  readonly y: number;
  readonly present: boolean;
  readonly magnify: boolean;
  readonly lamp: boolean;
  /** The skein under the pointer. */
  readonly over: { readonly part: Part; readonly index: number } | null;
}

interface DressRoomProps {
  readonly hand: RefObject<Hand>;
  /** Moves the wheel on and returns it as it now stands. */
  readonly turn: (next: (wheel: Wheel) => Wheel) => Wheel;
  /** Where the wheel's centre stands across the canvas, from 0 to 1. */
  readonly centre: number;
  readonly animated: boolean;
}

/** Seconds for the wheel to wind itself on when the room first comes into view. */
const OPENING = 1.9;
/** How far each ring turns while it does. Neighbours turn against each other. */
const OPENING_TURN: Record<Part, number> = { warp: -2.6, weft: 2.9, zari: -3.4 };
/** The photograph, and beside it how much of each thread shows at every point, which is numbers and not colour. */
const [PICTURE, AMOUNTS] = ["/media/bride-cut.avif", "/media/bride-dye.avif"];
const PICTURES = [PICTURE, AMOUNTS];
/** The shader measures from the top left, so these stay the way up they are stored. */
class DressPhotoLoader extends PhotoLoader {
  protected override readonly imageOrientation = "from-image";
  protected override readonly colorSpaceOf = (url: string) => (url === AMOUNTS ? NoColorSpace : SRGBColorSpace);
}

/** Every ring wound away from where it will rest, ready to spin into place. */
const wound = ({ warp, weft, zari }: Wheel): Wheel => ({
  warp: { ...warp, angle: warp.angle + OPENING_TURN.warp },
  weft: { ...weft, angle: weft.angle + OPENING_TURN.weft },
  zari: { ...zari, angle: zari.angle + OPENING_TURN.zari },
});

/** Follows choices made elsewhere on the page, then lets every ring turn. */
function turnWheel(wheel: Wheel, mix: Mix, before: Mix, animated: boolean, seconds: number): Wheel {
  const next = (part: Part): Ring => {
    const ring = wheel[part];
    const pick = mix.picks[part];
    const headed = threadAtNotch(part, { ...ring, angle: ring.goal });
    const sent = !ring.held && pick !== before.picks[part] && headed !== pick ? turnTo(part, ring, pick) : ring;
    if (animated || sent.held) return spin(sent, seconds);
    return sent.angle === sent.goal ? sent : { ...sent, angle: sent.goal, velocity: 0 };
  };
  return { warp: next("warp"), weft: next("weft"), zari: next("zari") };
}

function DressedFigure({ hand, turn, centre, animated, onWarm }: DressRoomProps & { onWarm: () => void }) {
  const pictures = usePhotos(PICTURES, DressPhotoLoader);
  const [photo, cloth] = pictures;
  const { gl } = useThree();
  const material = useMemo(() => new DressMaterial(photo, cloth), [photo, cloth]);
  useEffect(() => () => material.dispose(), [material]);
  useWarmUp(pictures, onWarm);
  // The colour may have changed elsewhere on the page while this room was loading.
  useEffect(() => {
    turn(() => restingWheel(chosenDye().mix.picks, NOTCHES));
  }, [turn]);
  const now = useRef({ bath: settledBath(chosenDye().mix), mix: chosenDye().mix, x: 0.2, y: 0.2, glow: 0, lens: 0, lamp: 0, hover: 0, open: 0 });

  useFrame(({ size, viewport, clock }, delta) => {
    const state = now.current;
    const step = Math.min(delta, 0.05);
    const wanted = chosenDye();
    state.bath = animated ? soak(state.bath, wanted, step) : settledBath(wanted.mix);
    const { from, mix, spread, at } = state.bath;

    const dpr = viewport.dpr;
    const [width, height] = [size.width * dpr, size.height * dpr];
    const figure = frameFigure(width, height, centre);
    const box = gl.domElement.getBoundingClientRect();
    const ease = (value: number, goal: number, speed: number) => (animated ? MathUtils.damp(value, goal, speed, step) : goal);
    const { x, y, present, magnify, lamp, over } = hand.current;

    if (state.open === 0 && box.top < window.innerHeight * 0.4) {
      state.open = animated ? 0.0001 : 1;
      if (animated) turn(wound);
    }
    if (state.open > 0) state.open = Math.min(1, state.open + step / OPENING);
    const wheel = turn((current) => turnWheel(current, wanted.mix, state.mix, animated, step));
    state.mix = wanted.mix;

    // With no hand in the room the light drifts by itself.
    const drift = animated ? clock.elapsedTime * 0.45 : 0;
    const rest = lamp ? [centre + Math.sin(drift) * 0.09, 0.36 + Math.cos(drift * 1.3) * 0.07] : [centre - 0.16 + Math.sin(drift) * 0.05, 0.16];
    const roaming = present || magnify;
    state.x = ease(state.x, roaming ? x : rest[0], roaming ? 8 : 1.6);
    state.y = ease(state.y, roaming ? y : rest[1], roaming ? 8 : 1.6);
    state.glow = ease(state.glow, lamp || (present && !magnify) ? 1 : 0, 4);
    state.lens = ease(state.lens, magnify ? 1 : 0, 9);
    state.lamp = ease(state.lamp, lamp ? 1 : 0, 2.6);
    state.hover = ease(state.hover, over ? 1 : 0, 12);

    material.setFrame({
      size: [width, height],
      dpr,
      figure,
      wheel,
      open: 1 - (1 - state.open) ** 2,
      dye: { from, to: mix, spread, at: [(at[0] * window.innerWidth - box.left) * dpr, (at[1] * window.innerHeight - box.top) * dpr] },
      light: { at: [state.x * width, state.y * height], glow: state.glow, lamp: state.lamp },
      lensRadius: state.lens < 0.01 ? 0 : state.lens * Math.min(width, height) * (size.width >= 768 ? 0.17 : 0.24),
      over,
      overStrength: state.hover,
    });
  });

  return (
    <mesh material={material} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

/** A second, very light WebGL view. It draws only while the fitting room is on screen. */
export default function DressRoom({ playing, onBuilt, onReady, onLost, ...figure }: DressRoomProps & SceneCanvasEvents) {
  return (
    <SceneCanvas dpr={[1, 2]} gl={{ antialias: false, alpha: false }} playing={playing} onBuilt={onBuilt} onReady={onReady} onLost={onLost}>
      {(onWarm) => <DressedFigure {...figure} onWarm={onWarm} />}
    </SceneCanvas>
  );
}
