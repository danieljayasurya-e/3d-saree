"use client";

import { useEffect, useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, RepeatWrapping, type Texture } from "three";
import { SceneCanvas, useWarmUp, type SceneCanvasEvents } from "@/components/galleries/SceneCanvas";
import { chosenDye, settledBath, soak } from "@/lib/colourway";
import { CurtainMaterial } from "./curtain-material";
import type { Loom, LoomView } from "./loom";

interface CurtainProps {
  readonly loom: Loom;
  /** Moves the shuttle, which is an ordinary element above the canvas. */
  readonly onFrame: (view: LoomView, width: number, height: number) => void;
}

/** Strand width in CSS pixels, on a phone and on a wide screen. */
const PITCH = [7.5, 11.5] as const;
const DROP_SECONDS = 1.5;

/** Kept out of the component: a new function on each render would send the picture to the graphics card again. */
const repeat = (texture: Texture) => {
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
};

/** `useTexture` hands its picture to the graphics card itself. */
const PREPARED: readonly Texture[] = [];

function Curtain({ loom, onFrame, onWarm }: CurtainProps & { onWarm: () => void }) {
  const butta = useTexture("/textures/butta.svg", repeat);
  const gl = useThree((state) => state.gl);
  const material = useMemo(() => new CurtainMaterial(butta), [butta]);
  useEffect(() => () => material.dispose(), [material]);
  useWarmUp(PREPARED, onWarm);
  const now = useRef({ bath: settledBath(chosenDye().mix), open: 0 });

  useFrame(({ size, viewport, clock }, delta) => {
    const step = Math.min(delta, 0.05);
    const state = now.current;
    const { dpr } = viewport;
    const view = loom.advance(step, size.width / size.height);
    onFrame(view, size.width, size.height);
    state.bath = soak(state.bath, chosenDye(), step);
    state.open = Math.min(1, state.open + step / DROP_SECONDS);
    const box = gl.domElement.getBoundingClientRect();
    const [x, y] = state.bath.at;
    material.setFrame({
      view,
      bath: state.bath,
      dyeAt: [(x * window.innerWidth - box.left) * dpr, (y * window.innerHeight - box.top) * dpr],
      size: [size.width * dpr, size.height * dpr],
      pitch: MathUtils.lerp(...PITCH, MathUtils.smoothstep(size.width, 380, 620)) * dpr,
      time: clock.elapsedTime,
      open: 1 - (1 - state.open) ** 3,
    });
  });

  return (
    <mesh material={material} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

/** Draws only while it can be seen. */
export default function CurtainScene({ playing, onBuilt, onReady, onLost, ...curtain }: CurtainProps & SceneCanvasEvents) {
  return (
    <SceneCanvas dpr={[1, 2]} gl={{ antialias: false, alpha: true, premultipliedAlpha: true }} playing={playing} onBuilt={onBuilt} onReady={onReady} onLost={onLost}>
      {(onWarm) => <Curtain {...curtain} onWarm={onWarm} />}
    </SceneCanvas>
  );
}
