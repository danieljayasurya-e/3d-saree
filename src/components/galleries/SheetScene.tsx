"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Color, DoubleSide, RepeatWrapping, ShaderMaterial, Vector2, Vector3, Vector4, type Texture } from "three";
import type { Mix } from "@/lib/mix";
import { BACKDROP_FRAGMENT, BACKDROP_VERTEX, CLOTH_FRAGMENT, CLOTH_VERTEX } from "./cloth-shader";
import { damp } from "./motion";
import type { Pallu } from "./pallu";
import { photoUrl, usePhotos } from "./photo";
import type { Hand } from "./RibbonScene";
import { SceneCanvas, useWarmUp, type SceneCanvasEvents } from "./SceneCanvas";

export interface Sheet {
  readonly file: string;
  readonly height: number;
  readonly silk: Mix["silk"];
  /** The part of the photo to keep: from its left and from its top, 0 to 1. */
  readonly keep: readonly [number, number];
}

interface SheetsProps {
  readonly sheets: readonly Sheet[];
  /** The day in front and the pallu drawn across it, worked out by the page so the words can follow it. */
  readonly pallu: RefObject<{ readonly upper: number; readonly pallu: Pallu } | null>;
  readonly hand: RefObject<Hand>;
}

/** Share of a wide screen given to hanging silk, or of a tall one's height given to the photo. `--photo` in galleries.css matches it. */
const SPLIT = { wide: 0.46, tall: 0.54, short: 0.43 } as const;
const SHORT = 640;
const isTallRoom = (width: number, height: number) => width < Math.max(768, height * 0.9);
const MOTIFS = ["/textures/border.svg", "/textures/butta.svg", "/textures/kalga.svg"];

const makeSilk = ({ silk }: Sheet) => ({ warp: new Color(silk.warp), weft: new Color(silk.weft), zari: new Color(silk.zari) });
const weave = (motifs: Texture[]) =>
  motifs.forEach((motif) => {
    motif.wrapS = motif.wrapT = RepeatWrapping;
    motif.anisotropy = 8;
    motif.needsUpdate = true;
  });

function makeMaterials(photos: Texture[], [border, butta, kalga]: Texture[], silk: ReturnType<typeof makeSilk>, crop: Vector3) {
  const shared = { uSize: { value: new Vector2(1, 1) }, uTime: { value: 0 }, uPull: { value: new Vector2(1, 0) }, uPallu: { value: new Vector4(9e4, 9e4, 1, 0) }, uTall: { value: false }, uHand: { value: new Vector3() } };
  const backdrop = new ShaderMaterial({
    vertexShader: BACKDROP_VERTEX,
    fragmentShader: BACKDROP_FRAGMENT,
    depthTest: false,
    depthWrite: false,
    uniforms: { ...shared, uUpper: { value: photos[0] }, uLower: { value: photos[1] }, uUpperCrop: { value: crop }, uLowerCrop: { value: crop }, uDpr: { value: 1 }, uSplit: { value: 0 } },
  });
  const cloths = [0, 1, 2].map(
    (part) =>
      new ShaderMaterial({
        vertexShader: CLOTH_VERTEX,
        fragmentShader: CLOTH_FRAGMENT,
        side: DoubleSide,
        uniforms: {
          ...shared, uPart: { value: part }, uSilk: { value: silk }, uBorder: { value: border }, uButta: { value: butta }, uKalga: { value: kalga },
          uAcross: { value: new Vector2() }, uAlong: { value: new Vector2() }, uPleats: { value: 8 }, uFold: { value: part === 2 ? 1.6 : 1.12 }, uFringe: { value: 0 }, uBand: { value: 90 },
        },
      }),
  );
  return { shared, backdrop, cloths };
}

function Cloth({ sheets, pallu, hand, onWarm }: SheetsProps & { onWarm: () => void }) {
  // Chosen once: turning the phone must not load every photo again.
  const [photoWidth] = useState<1080 | 1920>(() => (window.innerWidth < 768 ? 1080 : 1920));
  const photos = usePhotos(sheets.map(({ file }) => photoUrl(file, photoWidth)));
  const motifs = useTexture(MOTIFS, weave);
  const kept = useMemo(() => {
    const layers = sheets.map((sheet, i) => ({ photo: photos[i] as Texture, silk: makeSilk(sheet), crop: new Vector3(1600 / sheet.height, ...sheet.keep) }));
    return { layers, ...makeMaterials(photos, motifs, layers[0].silk, layers[0].crop) };
  }, [photos, motifs, sheets]);
  const now = useRef({ kept, x: 0, y: 0 });

  useEffect(() => {
    now.current.kept = kept;
    return () => {
      [kept.backdrop, ...kept.cloths].forEach((material) => material.dispose());
      [...photos, ...motifs].forEach((texture) => texture.dispose());
    };
  }, [kept, photos, motifs]);
  useWarmUp(photos, onWarm);

  useFrame(({ size: { width, height }, viewport }, delta) => {
    if (!pallu.current) return;
    const state = now.current;
    const { layers, shared, backdrop, cloths } = state.kept;
    const step = Math.min(delta, 0.05);
    const { upper, pallu: at } = pallu.current;
    const [top, under] = [layers[upper], layers[Math.min(upper + 1, layers.length - 1)]];
    const tall = isTallRoom(width, height);
    const split = tall ? height * (height <= SHORT ? SPLIT.short : SPLIT.tall) : width * SPLIT.wide;
    const band = Math.min(height * 0.13, tall ? 46 : 118);

    shared.uSize.value.set(width, height);
    shared.uTime.value = at.time;
    shared.uPull.value.set(at.pull.x, at.pull.y);
    shared.uPallu.value.set(at.front, at.back, at.fringe, at.swing);
    shared.uTall.value = tall;
    const { x, y, present } = hand.current;
    state.x = damp(state.x, x, 9, step);
    state.y = damp(state.y, y, 9, step);
    shared.uHand.value.set(state.x, state.y, damp(shared.uHand.value.z, present ? 1 : 0, 5, step));

    backdrop.uniforms.uUpper.value = top.photo;
    backdrop.uniforms.uUpperCrop.value = top.crop;
    backdrop.uniforms.uLower.value = under.photo;
    backdrop.uniforms.uLowerCrop.value = under.crop;
    backdrop.uniforms.uDpr.value = viewport.dpr;
    backdrop.uniforms.uSplit.value = split;

    [top, under, top].forEach(({ silk }, part) => {
      const { uniforms } = cloths[part];
      uniforms.uSilk.value = silk;
      if (part === 2) {
        uniforms.uAcross.value.set(at.front, at.back - at.front);
        uniforms.uAlong.value.set(-at.pull.y * width - 60, at.pull.x * height + 60);
        uniforms.uFringe.value = at.fringe / (at.back - at.front);
        uniforms.uPleats.value = tall ? 5 : 7;
      } else {
        // The gathered edge starts outside the screen, so only the free one is ever seen.
        uniforms.uAcross.value.set(-40, (tall ? width + 40 : split) + 40);
        uniforms.uAlong.value.set(tall ? split : -30, height + 30);
        uniforms.uPleats.value = tall ? 6 : 6.5;
      }
      uniforms.uBand.value = part === 2 ? band * 0.92 : band;
    });
  });

  return (
    <>
      <mesh material={kept.backdrop} frustumCulled={false} renderOrder={0}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      {kept.cloths.map((material, part) => (
        <mesh key={part} material={material} frustumCulled={false} renderOrder={3 - part}>
          <planeGeometry args={part === 2 ? [1, 1, 420, 80] : [1, 1, 300, 80]} />
        </mesh>
      ))}
    </>
  );
}

export default function SheetScene({ playing, onBuilt, onReady, onLost, ...cloth }: SheetsProps & SceneCanvasEvents) {
  return (
    <SceneCanvas dpr={[1, 1.75]} gl={{ antialias: true, alpha: false }} playing={playing} onBuilt={onBuilt} onReady={onReady} onLost={onLost}>
      {(onWarm) => <Cloth {...cloth} onWarm={onWarm} />}
    </SceneCanvas>
  );
}
