"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useSceneStatus } from "@/scene/scene-status";
import { takeTurn } from "./build-turns";

/** Gigabytes, as the browser reports them; it never says more than 8, and some say nothing. */
const ENOUGH_MEMORY = 8;
const hasRoom = () => ((navigator as { deviceMemory?: number }).deviceMemory ?? ENOUGH_MEMORY) >= ENOUGH_MEMORY && !window.matchMedia("(pointer: coarse)").matches;

/**
 * Whether a 3D scene should exist yet, and whether it can be seen.
 * Computers build every scene ahead of time and keep it, because building or removing one mid-scroll makes the page stutter.
 * Phones build it on the way there, and far away put it away again, which frees its graphics memory; `light` scenes need so little that they stay.
 * Call `built` once the scene exists, so the next one may be built.
 */
export function useNear(element: RefObject<HTMLElement | null>, live: boolean, light = false): { near: boolean; onScreen: boolean; built: () => void } {
  const status = useSceneStatus();
  // The silk behind the loading screen comes first.
  const open = status === "ready" || status === "failed";
  const [view, setView] = useState({ near: false, onScreen: false, kept: false });
  const done = useRef<(() => void) | null>(null);

  useEffect(() => {
    const target = element.current;
    if (!live || !target) return;
    const watch = (key: "near" | "onScreen", rootMargin: string) => {
      const observer = new IntersectionObserver(
        (entries) => {
          // A busy page delivers several updates at once; the last one is the current state.
          const { isIntersecting } = entries[entries.length - 1];
          setView((v) => ({ ...v, [key]: isIntersecting, kept: v.kept || (light && isIntersecting) }));
        },
        { rootMargin },
      );
      observer.observe(target);
      return observer;
    };
    const observers = [watch("near", "150% 0px"), watch("onScreen", "0px")];
    return () => observers.forEach((observer) => observer.disconnect());
  }, [element, live, light]);

  useEffect(() => {
    if (!live || !open || !hasRoom()) return;
    done.current = takeTurn(() => setView((v) => ({ ...v, kept: true })));
    return done.current;
  }, [live, open]);

  const built = useCallback(() => {
    // Built on the way there, before its turn came: kept all the same.
    if (hasRoom()) setView((v) => (v.kept ? v : { ...v, kept: true }));
    done.current?.();
  }, []);
  return { near: open && (view.near || view.kept), onScreen: view.onScreen, built };
}
