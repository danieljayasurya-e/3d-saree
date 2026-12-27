"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import { chosenDye } from "@/lib/colourway";
import { clamp, damp } from "./motion";
import { photoUrl, usePhotos } from "./photo";
import { RibbonCloth } from "./ribbon-cloth";
import { SceneCanvas, useWarmUp, type SceneCanvasEvents } from "./SceneCanvas";

export interface Hand {
  /** In pixels from the middle of the room, y upwards. */
  readonly x: number;
  readonly y: number;
  readonly present: boolean;
}

interface RibbonProps {
  readonly files: readonly string[];
  /** The photo in the middle, as a fraction between neighbours. */
  readonly place: () => number;
  readonly hand: RefObject<Hand>;
}

const EYE = 1200;

/** One unit is one CSS pixel at the ribbon's own distance, so photos land at a known size. */
function frameCamera(camera: PerspectiveCamera, height: number) {
  Object.assign(camera, { fov: (Math.atan(height / 2 / EYE) * 360) / Math.PI, near: 100, far: 6000 });
  camera.position.set(0, 0, EYE);
  camera.updateProjectionMatrix();
}

function Silk({ files, place, hand, onWarm }: RibbonProps & { onWarm: () => void }) {
  const photos = usePhotos(files.map((file) => photoUrl(file)));
  const cloth = useMemo(() => new RibbonCloth(photos, chosenDye().mix.silk), [photos]);
  useEffect(() => {
    return () => {
      cloth.dispose();
      photos.forEach((photo) => photo.dispose());
    };
  }, [cloth, photos]);
  useWarmUp(photos, onWarm);

  const now = useRef({ place: Number.NaN, speed: 0, hand: 0, height: 0 });
  useFrame(({ size: { width, height }, camera, clock }, delta) => {
    const state = now.current;
    const step = Math.min(delta, 0.05);
    if (state.height !== height) frameCamera(camera as PerspectiveCamera, height);
    state.height = height;
    const goal = place();
    const before = Number.isNaN(state.place) ? goal : state.place;
    state.place = damp(before, goal, 9, step);
    state.speed = damp(state.speed, clamp(((state.place - before) / Math.max(step, 0.001)) * 0.32, -1, 1), 5, step);
    const { x, y, present } = hand.current;
    state.hand = damp(state.hand, present ? 1 : 0, 5, step);
    cloth.soak(chosenDye().mix.silk, 1 - Math.exp(-3 * step));
    cloth.setFrame({ width, height, place: state.place, speed: state.speed, time: clock.elapsedTime, hand: [x, y, state.hand] });
  });

  return cloth.cells.map(({ index, material }) => <mesh key={index} geometry={cloth.geometry} material={material} frustumCulled={false} />);
}

export default function RibbonScene({ playing, onBuilt, onReady, onLost, ...ribbon }: RibbonProps & SceneCanvasEvents) {
  return (
    <SceneCanvas dpr={[1, 2]} gl={{ antialias: true, alpha: true }} playing={playing} onBuilt={onBuilt} onReady={onReady} onLost={onLost}>
      {(onWarm) => <Silk {...ribbon} onWarm={onWarm} />}
    </SceneCanvas>
  );
}
