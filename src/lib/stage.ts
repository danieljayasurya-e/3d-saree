"use client";

import { useEffect, type RefObject } from "react";
import { stagePosition, toneAt, type SectionBox, type StagePosition } from "./silk-director";

/** Written on scroll, read every frame by the cloth. Kept out of React so scrolling never renders. */
export const stage: { position: StagePosition } = { position: { section: 0, pinned: 0, exit: 0 } };

/** Follows the page's scenes and keeps the header readable over whatever is behind it. */
export function useStage(page: RefObject<HTMLElement | null>, live: boolean): void {
  useEffect(() => {
    const element = page.current;
    if (!live || !element) return;
    const root = document.documentElement;
    let boxes: SectionBox[] = [];

    const follow = () => {
      stage.position = stagePosition(boxes, window.scrollY, window.innerHeight);
      const tone = toneAt(stage.position, window.innerWidth < window.innerHeight * 0.9, window.innerWidth >= 768);
      root.dataset.toneStart = tone.start;
      root.dataset.toneMiddle = tone.middle;
      root.dataset.toneEnd = tone.end;
    };
    const measure = () => {
      boxes = Array.from(element.querySelectorAll<HTMLElement>("[data-scene]"), (scene) => ({
        top: scene.offsetTop,
        height: scene.offsetHeight,
      }));
      follow();
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", measure);
      delete root.dataset.toneStart;
      delete root.dataset.toneMiddle;
      delete root.dataset.toneEnd;
    };
  }, [page, live]);
}
