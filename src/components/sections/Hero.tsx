"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CrossingLoom } from "@/components/crossing/CrossingLoom";
import { SplitText } from "@/components/react-bits/SplitText";
import { Scene } from "@/components/Scene";
import { colourways, site } from "@/content/site";
import { dyeNext, useMix } from "@/lib/colourway";
import { heroPhases } from "@/lib/hero-phases";
import { presets, threadName } from "@/lib/mix";
import { Colourways } from "./Colourways";
import portrait from "../../../public/media/hero-portrait-clean.jpg";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function Hero({ live, revealed }: { live: boolean; revealed: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const chosen = useMix();
  // Only the six colourways have a captured still; the live cloth can show any mix.
  const mix = live || presets.includes(chosen) ? chosen : presets[0];
  const file = `/media/silk-${colourways[Math.max(0, presets.indexOf(mix))].id}`;
  const still = { "--still": `url("${file}.webp")`, "--still-tall": `url("${file}-tall.webp")` };

  // Pressing the silk itself drops the next dye exactly there. The swatches do the same from the keyboard.
  useEffect(() => {
    const element = scene.current;
    if (!live || !element) return;
    const onClick = (event: MouseEvent) => {
      if (window.scrollY > window.innerHeight * 0.4 || (event.target as Element).closest("a, button, label, input")) return;
      dyeNext([event.clientX / window.innerWidth, event.clientY / window.innerHeight]);
    };
    element.addEventListener("click", onClick);
    return () => element.removeEventListener("click", onClick);
  }, [live]);

  useGSAP(
    () => {
      if (!live) return;
      const apply = ({ progress }: ScrollTrigger) => {
        const phases = heroPhases(progress);
        gsap.set(".hero-title", { autoAlpha: phases.headline, y: (phases.headline - 1) * 90 });
        gsap.set(".scene-hero .shade", { opacity: phases.headline });
        gsap.set(".hero-copy", { opacity: phases.copy, y: (1 - phases.copy) * 40 });
        // Out of reach of the keyboard until it can be seen.
        gsap.set(".hero-loom", { visibility: phases.copy > 0.05 ? "visible" : "hidden" });
        gsap.set(".hero-photo img", { scale: 1.16 - phases.sweep * 0.16 });
      };
      ScrollTrigger.create({ trigger: scene.current, start: "top top", end: "bottom bottom", onUpdate: apply, onRefresh: apply });
    },
    { dependencies: [live], revertOnUpdate: true },
  );

  return (
    <Scene
      ref={scene}
      scene="hero"
      id="top"
      label={site.name}
      front={
        <>
          <div className="hero-still" style={still as CSSProperties} aria-hidden="true" />
          <div className="shade" aria-hidden="true" />
          <div className="hero-title">
            <SplitText play={revealed}>
              <span>{site.headline[0]}</span> <span>{site.headline[1]}</span>
            </SplitText>
            <p aria-live="polite">{site.intro(threadName(mix, "warp"), threadName(mix, "weft"))}</p>
            <Colourways name="hero-silk" legend="Touch the silk to dye it" />
            <a className="button" href={site.action.href}>
              {site.action.label}
            </a>
          </div>
        </>
      }
      back={
        <div className="hero-worn">
          <div className="hero-photo">
            <Image
              src={portrait}
              alt={site.worn.photoAlt}
              fill
              loading="eager"
              fetchPriority="low"
              placeholder="blur"
              quality={90}
              // Phones pick a file before they know their own width, so they are told it in plain pixels.
              sizes="(max-device-width: 767px) 600px, (min-width: 768px) max(56vw, 100svh), max(115vw, 64svh)"
            />
          </div>
          <div className="hero-copy">
            <div className="hero-loom" style={{ "--weft": mix.silk.weft } as CSSProperties}>
              <CrossingLoom live={live} still={still["--still"]} />
            </div>
            <h2>{site.worn.heading}</h2>
            <p>{site.worn.body}</p>
          </div>
        </div>
      }
    >
      <span id="worn" className="hero-anchor" tabIndex={-1} />
    </Scene>
  );
}
