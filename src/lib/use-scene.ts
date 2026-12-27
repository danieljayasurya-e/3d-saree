"use client";

import { useState, type RefObject } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { stepAt } from "./silk-director";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Which step a pinned scene is on. Renders only when the step changes. */
export function useSceneStep(scene: RefObject<HTMLElement | null>, live: boolean, steps: number): number {
  const [active, setActive] = useState(0);
  useGSAP(
    () => {
      if (!live) return;
      const follow = (trigger: ScrollTrigger) => setActive(stepAt(trigger.progress, steps).active);
      ScrollTrigger.create({
        trigger: scene.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: follow,
        onRefresh: follow,
      });
    },
    { dependencies: [live, steps], revertOnUpdate: true },
  );
  return active;
}
