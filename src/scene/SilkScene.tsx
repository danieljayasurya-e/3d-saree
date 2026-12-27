"use client";

import { Suspense, useEffect, useState } from "react";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useDocumentHidden } from "@/lib/browser-hooks";
import { initialTier, lowerTier, qualitySettings } from "./quality";
import { setSceneStatus, useSceneStatus } from "./scene-status";
import { SilkCloth } from "./SilkCloth";

const detectTier = () =>
  initialTier({
    cores: navigator.hardwareConcurrency,
    coarsePointer: window.matchMedia("(pointer: coarse)").matches,
  });

/** Loaded in the browser only, after `canUseWebGL` has passed. */
export default function SilkScene() {
  const [tier, setTier] = useState(detectTier);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const hidden = useDocumentHidden();
  const ready = useSceneStatus() === "ready";
  const { maxDpr, segments } = qualitySettings(tier);

  useEffect(() => setSceneStatus("drawing"), []);

  useEffect(() => {
    if (!canvas) return;
    const onLost = () => setSceneStatus("failed");
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [canvas]);

  return (
    <Canvas
      dpr={[1, maxDpr]}
      camera={{ fov: 30, position: [0, 0, 8] }}
      frameloop={hidden ? "never" : "always"}
      // Smoothing edges costs a third of every frame. The cloth fills the screen, and softens its own outline in the shader.
      gl={{ alpha: true, antialias: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => setCanvas(gl.domElement)}
    >
      {/* Judging speed while the page is still loading would lower the resolution for no reason. */}
      {ready && <PerformanceMonitor flipflops={2} onDecline={() => setTier(lowerTier)} />}
      <directionalLight position={[-3, 4, 5]} intensity={2.7} color="#fff4e2" />
      <directionalLight position={[5, -1, 3]} intensity={0.7} color="#ff9ccb" />
      <Suspense fallback={null}>
        <SilkCloth segments={segments} />
        {/* Softboxes, drawn once: they give the silk its long highlights and the zari its glint. */}
        <Environment resolution={256} frames={1}>
          <Lightformer position={[-4, 3, 4]} scale={[7, 1.2, 1]} rotation-z={0.6} intensity={4} color="#eafaff" />
          <Lightformer position={[4, 1, 3]} scale={[1.2, 7, 1]} intensity={2.6} color="#ffd9ec" />
          <Lightformer position={[0, -4, 3]} scale={[9, 1, 1]} intensity={1.4} color="#ffcf86" />
          <Lightformer position={[0, 0, 7]} scale={[10, 10, 1]} intensity={0.32} color="#bfe9ee" />
        </Environment>
      </Suspense>
    </Canvas>
  );
}
