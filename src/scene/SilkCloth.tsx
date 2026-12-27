"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type PointLight, RepeatWrapping, type Texture } from "three";
import { weaves } from "@/content/site";
import { chosenDye, settledBath, soak } from "@/lib/colourway";
import { clothState, mixPose, SECTIONS, type ClothPose } from "@/lib/silk-director";
import { stage } from "@/lib/stage";
import { HangingSilk } from "./hanging/hanging-silk";
import { TasselRow } from "./hanging/tassel-row";
import { wovenName } from "./hanging/woven-name";
import { SilkMaterial } from "./silk-material";
import { setSceneStatus } from "./scene-status";

/** The cloth is larger than the screen so its edges never show while it covers it. */
const OVERHANG = 1.28;
const PORTRAIT_BELOW = 0.9;
const CAMERA_FOV = 30;
const CAMERA_Z = 8;
const HALF_HEIGHT = Math.tan(MathUtils.degToRad(CAMERA_FOV / 2)) * CAMERA_Z;
/** How quickly the cloth settles towards where the scroll wants it. */
const SETTLE = 7;
/** How far above the middle of the view the hem must be, in half screens, to count as gone. The nearest fold still fits below it. */
const GONE_ABOVE = 1.2;
/** Part of the last section over which the silk that can be held comes down. */
const LOWERED = [0.2, 0.66] as const;
/** Frames to draw before the loader lifts, so shader compilation is hidden behind it. */
const WARMUP_FRAMES = 3;

const THE_END = { section: SECTIONS.indexOf("finale"), pinned: 1, exit: 0 };
const isGone = ({ lift, camY, camZ }: ClothPose) => lift - OVERHANG - camY > (GONE_ABOVE * camZ) / CAMERA_Z;

const TEXTURES = ["/textures/border.svg", ...weaves.map((weave) => `/textures/${weave.motif}.svg`)];
const STYLES = weaves.map((weave) => weave.silk);
/** Fine enough to look like silk, wide enough that every thread is drawn sharply. */
const THREAD_PIXELS = 4.4;
const THREADS_RANGE = [44, 110] as const;

const repeat = (textures: Texture[]) =>
  textures.forEach((texture) => {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.anisotropy = 16;
    texture.needsUpdate = true;
  });

export function SilkCloth({ segments }: { segments: readonly [number, number] }) {
  const [border, ...buttas] = useTexture(TEXTURES, repeat);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the textures are cached by URL and never change
  const material = useMemo(() => new SilkMaterial(STYLES, buttas, border), [border]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => wovenName((name) => material.weaveName(name)), [material]);
  const [hung] = useState(() => new HangingSilk());
  const [tassels] = useState(() => new TasselRow());
  useEffect(
    () => () => {
      hung.dispose();
      tassels.dispose();
    },
    [hung, tassels],
  );

  const size = useThree((state) => state.size);
  const dpr = useThree((state) => state.viewport.dpr);
  const bath = useRef(settledBath(chosenDye().mix));
  const light = useRef<PointLight>(null);
  const pose = useRef<ClothPose | null>(null);
  const touch = useRef({ x: 0, y: 0, press: 0, frames: 0, gone: false });
  const pointer = useRef({ x: 0, y: 0, energy: 0 });

  useEffect(() => {
    // Listen on the window: the page's text sits above the canvas and would swallow canvas events.
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const x = (event.clientX / window.innerWidth) * 2 - 1;
      const y = 1 - (event.clientY / window.innerHeight) * 2;
      const travelled = Math.hypot(x - pointer.current.x, y - pointer.current.y);
      pointer.current = { x, y, energy: Math.min(1, pointer.current.energy + travelled * 2.2) };
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  useFrame(({ clock, camera }, delta) => {
    const step = Math.min(delta, 0.05);
    const aspect = size.width / size.height;
    const halfW = HALF_HEIGHT * aspect;
    const portrait = aspect < PORTRAIT_BELOW;

    // While the last silk is still in view, the one that travels the page stays out of it, wherever a link has jumped to.
    const target = clothState(hung.cloth ? THE_END : stage.position, portrait);
    pose.current = pose.current ? mixPose(pose.current, target.pose, 1 - Math.exp(-SETTLE * step)) : target.pose;
    const now = pose.current;
    camera.position.set(now.camX * halfW, now.camY * HALF_HEIGHT, now.camZ);

    const t = touch.current;
    const p = pointer.current;
    const reach = now.camZ / CAMERA_Z;
    p.energy = MathUtils.damp(p.energy, 0.25, 1.4, step);
    t.x = MathUtils.damp(t.x, camera.position.x + p.x * halfW * reach, 5, step);
    t.y = MathUtils.damp(t.y, camera.position.y + p.y * HALF_HEIGHT * reach, 5, step);
    t.press = MathUtils.damp(t.press, p.energy * (1 - now.calm * 0.6), 4, step);
    light.current?.position.set(t.x, t.y, 2.3);

    const { section, pinned } = stage.position;
    const isHung = hung.update(step, {
      lowered: SECTIONS[section] === "finale" ? MathUtils.smoothstep(pinned, ...LOWERED) : 0,
      half: [halfW, HALF_HEIGHT],
      eye: CAMERA_Z,
      clear: isGone(now),
    });
    tassels.follow(hung.cloth, hung.weave === 0 ? chosenDye().mix.silk : STYLES[hung.weave]);

    bath.current = soak(bath.current, chosenDye(), step);
    const { from, mix, spread, at } = bath.current;
    const half = isHung ? ([hung.size[0] / 2, hung.size[1] / 2] as const) : ([halfW * OVERHANG, HALF_HEIGHT * OVERHANG] as const);

    material.setFrame({
      time: clock.elapsedTime,
      sweep: now.sweep,
      gathered: now.gathered * halfW,
      lift: now.lift * HALF_HEIGHT,
      calm: now.calm,
      loom: now.loom,
      weave: isHung ? { from: hung.weave, to: hung.weave, wipe: 0 } : target.weave,
      half,
      threads: MathUtils.clamp((size.height * dpr) / (2 * HALF_HEIGHT * THREAD_PIXELS), ...THREADS_RANGE),
      dye: {
        from: from.silk,
        to: mix.silk,
        spread: 1 - (1 - spread) ** 1.6,
        at: [half[0] + (at[0] * 2 - 1) * halfW, half[1] + (1 - at[1] * 2) * HALF_HEIGHT],
      },
      pointer: [t.x, t.y],
      press: t.press,
      borderWidth: isHung ? hung.border : portrait ? 0.6 : 0.95,
      hung: isHung ? hung.frame : null,
    });

    t.frames += 1;
    if (t.frames === WARMUP_FRAMES) setSceneStatus("ready");
  });

  // Takes over drawing: once the cloth has left the view, an empty screen is drawn once and then left alone.
  useFrame(({ gl, scene, camera }) => {
    const gone = !hung.cloth && isGone(pose.current!);
    if (!gone || !touch.current.gone) gl.render(scene, camera);
    touch.current.gone = gone;
  }, 1);

  return (
    <>
      <mesh material={material} frustumCulled={false}>
        <planeGeometry args={[1, 1, segments[0], segments[1]]} />
      </mesh>
      <primitive object={tassels} />
      <pointLight ref={light} intensity={2} distance={5} decay={1.6} color="#ffe2b0" />
    </>
  );
}
