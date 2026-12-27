"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import { SceneCanvas, useWarmUp, type SceneCanvasEvents } from "@/components/galleries/SceneCanvas";
import { RawPhotoLoader, usePhotos } from "@/components/galleries/photo";
import { beat, edgeAt } from "./weaving";
import { WARP_FRAGMENT, WARP_VERTEX } from "./warp-shader";

/** Written by the page, read every frame by the picture. */
export interface Loom {
  woven: number;
  /** The visitor's hand, as fractions of the picture from its top left. */
  hand: { x: number; y: number; present: boolean };
}

interface WarpPictureProps {
  readonly loom: RefObject<Loom>;
  /** Told the height of the reed on every frame, as a fraction of the picture from its bottom. */
  readonly onReed: (height: number) => void;
}

const PHOTOS = ["/media/weaver.jpg"];
/** Matches object-position on the photograph underneath. */
const FOCUS = [0.62, 0.5] as const;
const TALL = 0.9;
/** The threads are sprung: they part quickly, and swing past straight when let go. */
const STIFFNESS = 70;
const DAMPING = 8.5;

function Warp({ loom, onReed, onWarm }: WarpPictureProps & { onWarm: () => void }) {
  const photos = usePhotos(PHOTOS, RawPhotoLoader);
  const [photo] = photos;
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: WARP_VERTEX,
        fragmentShader: WARP_FRAGMENT,
        depthTest: false,
        uniforms: {
          uPhoto: { value: photo },
          uSize: { value: new Vector2() },
          uDpr: { value: 1 },
          uImage: { value: new Vector4() },
          uTexel: { value: 0 },
          uTime: { value: 0 },
          uEdge: { value: 0 },
          uReed: { value: 0 },
          uDone: { value: 0 },
          uHand: { value: new Vector3(-999, 0, 100) },
          uPart: { value: 0 },
          uRing: { value: 0 },
          uShuttle: { value: new Vector2() },
          uPitch: { value: 9 },
        },
      }),
    [photo],
  );
  useEffect(() => () => material.dispose(), [material]);
  useWarmUp(photos, onWarm);
  const now = useRef({ woven: -1, x: 0.4, y: 0.3, part: 0, speed: 0, ring: 0, material });

  useFrame(({ size: { width, height }, viewport, clock }, delta) => {
    const state = now.current;
    const { uniforms } = state.material;
    const step = Math.min(delta, 0.05);
    const time = clock.elapsedTime;
    const { hand, woven } = loom.current;
    state.woven = state.woven < 0 ? woven : MathUtils.damp(state.woven, woven, 9, step);
    const tall = width < height * TALL;

    // With nobody there, a hand strokes the loose threads by itself, so they are seen to be touchable.
    const [x, y] = hand.present ? [hand.x, hand.y] : [0.46 + Math.sin(time * 0.31) * 0.3, 0.27 + Math.sin(time * 0.47) * 0.1];
    const travelled = Math.hypot(x - state.x, y - state.y);
    state.x = MathUtils.damp(state.x, x, hand.present ? 14 : 2, step);
    state.y = MathUtils.damp(state.y, y, hand.present ? 14 : 2, step);
    const goal = hand.present ? 1 : 0.5;
    state.speed += ((goal - state.part) * STIFFNESS - state.speed * DAMPING) * step;
    state.part += state.speed * step;
    state.ring = hand.present ? Math.max(state.ring * Math.exp(-3.2 * step), Math.min(1, travelled * 5)) : state.ring * Math.exp(-2.2 * step);

    const image = photo.image as HTMLImageElement;
    const scale = Math.max(width / image.width, height / image.height);
    const [wide, high] = [image.width * scale, image.height * scale];
    const { across, lift, leftToRight } = beat(state.woven);
    const edge = edgeAt(state.woven, tall) * height;
    const reed = edge + 6 + lift * (tall ? 34 : 52);
    uniforms.uSize.value.set(width, height);
    uniforms.uDpr.value = viewport.dpr;
    uniforms.uImage.value.set((width - wide) * FOCUS[0], (height - high) * (1 - FOCUS[1]), wide, high);
    uniforms.uTexel.value = Math.max(0, Math.log2(1 / (scale * viewport.dpr)));
    uniforms.uTime.value = time;
    uniforms.uEdge.value = edge;
    uniforms.uReed.value = reed;
    uniforms.uDone.value = MathUtils.smoothstep(state.woven, 0.94, 1);
    uniforms.uHand.value.set(state.x * width, (1 - state.y) * height, tall ? 62 : 104);
    uniforms.uPart.value = state.part;
    uniforms.uRing.value = state.ring;
    uniforms.uShuttle.value.set(across, leftToRight ? 1 : -1);
    uniforms.uPitch.value = tall ? 7 : 9;
    onReed(reed / height);
  });

  return (
    <mesh material={material} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

/** Draws only while the weaver is on screen. If the photo cannot be loaded, the ordinary picture underneath stays. */
export default function WarpPicture({ playing, onBuilt, onReady, ...picture }: WarpPictureProps & SceneCanvasEvents) {
  return (
    <SceneCanvas dpr={[1, 1.75]} gl={{ antialias: false, alpha: true }} playing={playing} onBuilt={onBuilt} onReady={onReady}>
      {(onWarm) => <Warp {...picture} onWarm={onWarm} />}
    </SceneCanvas>
  );
}
