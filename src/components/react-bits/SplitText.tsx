"use client";

// Adapted from React Bits "Split Text" (reactbits.dev), (c) 2026 David Haz, MIT + Commons Clause.
// Kept: per-letter masked reveal. Changed: starts on a prop, and letters widen as they rise.
import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { SplitText as GSAPSplitText } from "gsap/SplitText";

gsap.registerPlugin(GSAPSplitText, useGSAP);

interface SplitTextProps {
  readonly children: ReactNode;
  readonly className?: string;
  /** The text is plain and readable until this turns true. */
  readonly play: boolean;
  readonly delay?: number;
}

export function SplitText({ children, className, play, delay = 0 }: SplitTextProps) {
  const ref = useRef<HTMLHeadingElement>(null);

  useGSAP(
    () => {
      if (!play || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const split = new GSAPSplitText(ref.current, { type: "words, chars" });
      gsap.from(split.chars, {
        yPercent: 70,
        scaleX: 0.55,
        opacity: 0,
        transformOrigin: "0% 100%",
        duration: 1.3,
        delay,
        ease: "expo.out",
        stagger: 0.035,
        // Put the plain text back so it wraps normally if the window is resized.
        onComplete: () => split.revert(),
      });
      return () => split.revert();
    },
    { dependencies: [play, delay], scope: ref },
  );

  return (
    <h1 ref={ref} className={className}>
      {children}
    </h1>
  );
}
