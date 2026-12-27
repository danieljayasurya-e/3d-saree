"use client";

import { useRef, type CSSProperties, type RefObject } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { maker } from "@/content/site";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const letters = (word: string) => Array.from(word, (letter, i) => <span key={i} style={{ "--i": i, "--off": i - (word.length - 1) / 2 } as CSSProperties}>{letter}</span>);

/** The sentence is woven with the picture: each word starts as a few upright threads and fills in. */
export function Statement({ scene, live }: { scene: RefObject<HTMLElement | null>; live: boolean }) {
  const text = useRef<HTMLParagraphElement>(null);
  useGSAP(
    () => {
      if (!live) return;
      const scrub = { trigger: scene.current, start: "top 60%", end: "bottom 130%", scrub: 0.4 };
      gsap.fromTo(".maker-word", { "--close": 0.16, y: "-0.22em" }, { "--close": 1.15, y: 0, ease: "none", duration: 3, stagger: 0.7, scrollTrigger: scrub });
      gsap.fromTo("[data-set=tight] .maker-word > span", { x: (_, letter: HTMLElement) => `${Number(letter.style.getPropertyValue("--off")) * 0.03}em` }, { x: 0, ease: "power2.in", scrollTrigger: { ...scrub, start: "center bottom" } });
    },
    { scope: text, dependencies: [live], revertOnUpdate: true },
  );
  return (
    <p ref={text} className="maker-statement">
      <span className="sr-only">{maker.statement.map(({ text }) => text).join(" ")}</span>
      <span aria-hidden="true">
        {maker.statement.map(({ text, set }) => (
          <span key={text} data-set={set}>
            {text.split(" ").map((word, i) => [
              <span key={i} className="maker-word">
                {set === "plain" ? word : letters(word)}
              </span>,
              " ",
            ])}
          </span>
        ))}
      </span>
    </p>
  );
}
