"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

let lenis: Lenis | null = null;

/** Lenis and ScrollTrigger on one clock. Adapted from the real-estate project's useSmoothScroll. */
export function useSmoothScroll(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    gsap.registerPlugin(ScrollTrigger);
    const instance = new Lenis({ autoRaf: false, anchors: true, lerp: 0.09 });
    lenis = instance;
    instance.on("scroll", ScrollTrigger.update);
    const tick = (seconds: number) => instance.raf(seconds * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      instance.destroy();
      lenis = null;
    };
  }, [enabled]);
}

/** Holds the page still behind the menu. */
export function setScrollLocked(locked: boolean): void {
  document.documentElement.style.overflow = locked ? "hidden" : "";
  if (locked) lenis?.stop();
  else lenis?.start();
}

/** Goes to an on-page section, smoothly when smooth scrolling is on. */
export function scrollToSection(hash: string): void {
  const target = document.querySelector<HTMLElement>(hash);
  if (!target) return;
  if (lenis) lenis.scrollTo(target);
  else target.scrollIntoView();
  // Keyboard and screen-reader users continue from the section, not from the header.
  target.focus({ preventScroll: true });
}

/** Scrolls to where a pinned scene rests on one of its steps. */
export function scrollToStep(scene: HTMLElement, step: number, steps: number): void {
  const travel = scene.offsetHeight - window.innerHeight;
  const top = scene.offsetTop + (travel * (step + 0.3)) / steps;
  if (lenis) lenis.scrollTo(top);
  else window.scrollTo(0, top);
}

/** Moves the page itself, for galleries that are turned by dragging. */
export function scrollPage(top: number, immediate = false): void {
  // A jump also works while the page is held still behind a dialog.
  if (lenis) lenis.scrollTo(top, { immediate, force: immediate });
  else window.scrollTo({ top, behavior: "instant" });
}
