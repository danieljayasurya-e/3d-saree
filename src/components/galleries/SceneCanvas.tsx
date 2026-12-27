"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Canvas, useThree, type CanvasProps } from "@react-three/fiber";
import type { Texture } from "three";
import { pageRests } from "./build-turns";

/** One queue for every scene, so that however many are being prepared, each frame carries one piece of work. */
let queue: Promise<unknown> = Promise.resolve();
const nextFrame = () => (queue = queue.then(() => new Promise((resolve) => requestAnimationFrame(resolve))));

/** Within a screen of the view, where a photo that is late would be noticed more than a dropped frame. */
const isClose = (canvas: HTMLElement) => {
  const { top, bottom } = canvas.getBoundingClientRect();
  return top < 2 * window.innerHeight && bottom > -window.innerHeight;
};

/** Prepares a scene in small steps before it is shown: one photo a frame, then the shaders, then a first frame. */
export function useWarmUp(textures: readonly Texture[], onWarm: () => void): void {
  const get = useThree((state) => state.get);
  useEffect(() => {
    let wanted = true;
    const warm = async () => {
      const { gl, scene, camera } = get();
      const turn = async () => {
        await pageRests(() => !wanted || isClose(gl.domElement));
        await nextFrame();
      };
      for (const texture of textures) {
        await turn();
        if (!wanted) return;
        gl.initTexture(texture);
      }
      await turn();
      if (!wanted) return;
      await gl.compileAsync(scene, camera);
      await turn();
      if (!wanted) return;
      get().advance(performance.now());
      onWarm();
    };
    void warm();
    return () => {
      wanted = false;
    };
  }, [textures, onWarm, get]);
}

export interface SceneCanvasEvents {
  readonly playing: boolean;
  /** Told once the view exists, which is the part that holds the page up. Its photos and shaders follow in the background. */
  readonly onBuilt?: () => void;
  /** Told once the scene can be shown without a stutter. */
  readonly onReady?: () => void;
  readonly onLost?: () => void;
}

interface SceneCanvasProps extends SceneCanvasEvents, Omit<CanvasProps, "children" | "frameloop" | "onCreated"> {
  /** The scene must hand the function it is given to `useWarmUp`; nothing is drawn before that. */
  readonly children: (onWarm: () => void) => ReactNode;
}

/** A 3D view of its own that draws only while it can be seen. */
export function SceneCanvas({ playing, onBuilt, onReady, onLost, children, ...canvas }: SceneCanvasProps) {
  const [warm, setWarm] = useState(false);
  const onWarm = useCallback(() => setWarm(true), []);
  useEffect(() => {
    if (warm) onReady?.();
  }, [warm, onReady]);
  return (
    <Canvas
      {...canvas}
      flat
      frameloop={playing && warm ? "always" : "never"}
      onCreated={({ gl }) => {
        // Unmounting also gives the context up on purpose; by then the canvas has left the page.
        gl.domElement.addEventListener("webglcontextlost", () => gl.domElement.isConnected && onLost?.());
        onBuilt?.();
      }}
    >
      {children(onWarm)}
    </Canvas>
  );
}
