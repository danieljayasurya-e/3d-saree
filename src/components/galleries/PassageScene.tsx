"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Color, DoubleSide, MathUtils, PlaneGeometry, ShaderMaterial, Vector3, type Mesh, type PerspectiveCamera } from "three";
import type { Look } from "@/content/looks";
import { chosenDye } from "@/lib/colourway";
import { clamp, damp } from "./motion";
import { hangPhoto, PHOTO_TALL, ROLL_RADIUS } from "./passage-layout";
import { HUNG_FRAGMENT, HUNG_VERTEX, ROLL_FRAGMENT, ROLL_VERTEX } from "./passage-shader";
import { photoUrl, usePhotos } from "./photo";
import type { Hand } from "./RibbonScene";
import { SceneCanvas, useWarmUp, type SceneCanvasEvents } from "./SceneCanvas";

interface PassageProps {
  readonly looks: readonly Look[];
  /** How far along the roll the visitor has come. */
  readonly travel: (tall: boolean) => number;
  /** The same as a share of the whole way, 0 to 1. */
  readonly progress: () => number;
  readonly hand: RefObject<Hand>;
  readonly onPoint: (index: number | null) => void;
  /** Told which photo was pressed and where it stands on the screen. */
  readonly onOpen: (index: number, from: DOMRect) => void;
}

const FIELD = 60;
/** The view widens a little at speed. */
const RUSH = 13;
const STEER = { x: 0.42, y: 0.26, turn: 0.07 } as const;
const PHOTO_WIDE = (PHOTO_TALL * 2) / 3;
/** A press that moved further than this, in pixels, was a scroll. */
const STILL = 8;
const LAMPLIGHT = "#e07a2c";
const DAYLIGHT = "#fff1da";
/** The light grows from this share of the way to the end. */
const DAWN = 0.12;

function makeCloth(looks: readonly Look[], photos: readonly unknown[]) {
  const shared = { uTime: { value: 0 }, uSpeed: { value: 0 }, uTravel: { value: 0 }, uRadius: { value: ROLL_RADIUS }, uWarp: { value: new Color() }, uWeft: { value: new Color() }, uZari: { value: new Color() }, uFar: { value: new Color() }, uLamp: { value: 0 } };
  return {
    shared,
    dye: new Color(),
    lamplight: new Color(LAMPLIGHT),
    daylight: new Color(DAYLIGHT),
    roll: new PlaneGeometry(1, 1, 168, 120),
    hung: new PlaneGeometry(PHOTO_WIDE, PHOTO_TALL, 20, 6),
    wall: new ShaderMaterial({ vertexShader: ROLL_VERTEX, fragmentShader: ROLL_FRAGMENT, side: DoubleSide, uniforms: shared }),
    sheets: looks.map(
      ({ height }, i) =>
        new ShaderMaterial({ vertexShader: HUNG_VERTEX, fragmentShader: HUNG_FRAGMENT, side: DoubleSide, uniforms: { ...shared, uPhoto: { value: photos[i] }, uRatio: { value: 1600 / height }, uSeed: { value: i }, uHover: { value: 0 } } }),
    ),
  };
}

function Roll({ looks, travel, progress, hand, onPoint, onOpen, onWarm }: PassageProps & { onWarm: () => void }) {
  const photos = usePhotos(looks.map(({ file }) => photoUrl(file)));
  const { camera, size } = useThree();
  const cloth = useMemo(() => makeCloth(looks, photos), [looks, photos]);
  const meshes = useRef<(Mesh | null)[]>([]);
  const now = useRef({ travel: Number.NaN, speed: 0, x: 0, y: 0, pointed: -1, light: 0, cloth });

  useEffect(() => {
    return () => {
      [cloth.roll, cloth.hung, cloth.wall, ...cloth.sheets].forEach((part) => part.dispose());
      photos.forEach((photo) => photo.dispose());
    };
  }, [cloth, photos]);
  useWarmUp(photos, onWarm);

  useFrame(({ gl: { setClearColor }, size: { width, height }, camera: eye, clock }, delta) => {
    const state = now.current;
    const { shared, dye, lamplight, daylight, sheets } = state.cloth;
    const step = Math.min(delta, 0.05);
    const tall = width < height * 0.9;
    const goal = travel(tall);
    const before = Number.isNaN(state.travel) ? goal : state.travel;
    state.travel = damp(before, goal, 5.5, step);
    state.speed = damp(state.speed, clamp((state.travel - before) / Math.max(step, 0.001) / 9, -1, 1), 5, step);
    const { x, y, present } = hand.current;
    state.x = damp(state.x, present ? clamp(x / (width / 2), -1, 1) : 0, 3, step);
    state.y = damp(state.y, present ? clamp(y / (height / 2), -1, 1) : 0, 3, step);

    const view = eye as PerspectiveCamera;
    view.position.set(state.x * STEER.x, state.y * STEER.y, 0);
    view.rotation.set(state.y * STEER.turn, -state.x * STEER.turn, -state.x * 0.035 + state.speed * 0.05);
    view.fov = FIELD + Math.abs(state.speed) * RUSH;
    view.updateProjectionMatrix();

    const { silk } = chosenDye().mix;
    const soaked = Number.isNaN(before) || shared.uTime.value === 0 ? 1 : 1 - Math.exp(-3 * step);
    shared.uWarp.value.lerp(dye.set(silk.warp), soaked);
    shared.uWeft.value.lerp(dye.set(silk.weft), soaked);
    shared.uZari.value.lerp(dye.set(silk.zari), soaked);
    state.light = damp(state.light, clamp((progress() - DAWN) / (1 - DAWN)) ** 1.5, 5, step);
    shared.uFar.value.copy(shared.uWarp.value).multiplyScalar(0.12).lerp(lamplight, clamp(state.light * 1.8)).lerp(daylight, clamp(state.light * 1.8 - 0.8));
    shared.uLamp.value = damp(shared.uLamp.value, clamp(progress() / 0.07), 6, step);
    setClearColor(shared.uFar.value, 1);
    shared.uTime.value = clock.elapsedTime + 0.001;
    shared.uTravel.value = state.travel;
    shared.uSpeed.value = state.speed;
    meshes.current.forEach((mesh, i) => {
      if (!mesh) return;
      const at = hangPhoto(i, state.travel, tall);
      mesh.visible = at.depth > 0.3 && at.depth < 32;
      mesh.position.set(at.x, at.y, -at.depth);
      const hover = sheets[i].uniforms.uHover;
      hover.value = damp(hover.value, state.pointed === i ? 1 : 0, 8, step);
      mesh.rotation.y = at.turn * (1 - hover.value * 0.45);
    });
  });

  const point = (index: number) => {
    now.current.pointed = index;
    onPoint(index < 0 ? null : index);
  };
  const press = (index: number) => (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    const mesh = meshes.current[index];
    if (event.delta > STILL || !mesh) return;
    const middle = mesh.getWorldPosition(new Vector3());
    const tall = (PHOTO_TALL / (2 * Math.tan(MathUtils.degToRad((camera as PerspectiveCamera).fov / 2)) * -middle.z)) * size.height;
    middle.project(camera);
    const [x, y] = [((middle.x + 1) / 2) * size.width, ((1 - middle.y) / 2) * size.height];
    onOpen(index, new DOMRect(x - tall / 3, y - tall / 2, (tall * 2) / 3, tall));
  };

  return (
    <>
      <mesh geometry={cloth.roll} material={cloth.wall} frustumCulled={false} raycast={() => null} />
      {looks.map(({ file }, i) => (
        <mesh
          key={file}
          ref={(mesh) => {
            meshes.current[i] = mesh;
          }}
          geometry={cloth.hung}
          material={cloth.sheets[i]}
          onPointerOver={(event) => {
            event.stopPropagation();
            if (event.pointerType === "mouse") point(i);
          }}
          onPointerOut={() => now.current.pointed === i && point(-1)}
          onClick={press(i)}
        />
      ))}
    </>
  );
}

export default function PassageScene({ playing, onBuilt, onReady, onLost, ...passage }: PassageProps & SceneCanvasEvents) {
  return (
    <SceneCanvas dpr={[1, 1.75]} camera={{ fov: FIELD, near: 0.1, far: 60, position: [0, 0, 0] }} gl={{ antialias: true, alpha: false }} playing={playing} onBuilt={onBuilt} onReady={onReady} onLost={onLost}>
      {(onWarm) => <Roll {...passage} onWarm={onWarm} />}
    </SceneCanvas>
  );
}
