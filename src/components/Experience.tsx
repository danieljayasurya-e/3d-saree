"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/browser-hooks";
import { useSmoothScroll } from "@/lib/scroll";
import { useStage } from "@/lib/stage";
import { setSceneStatus, useSceneStatus } from "@/scene/scene-status";
import { canUseWebGL } from "@/scene/webgl";
import { Header } from "./Header";
import { Loader } from "./loader/Loader";
import { Anatomy } from "./sections/Anatomy";
import { Craft } from "./sections/Craft";
import { Film } from "./sections/Film";
import { Finale } from "./sections/Finale";
import { Hero } from "./sections/Hero";
import { Lookbook } from "./sections/Lookbook";
import { Maker } from "./sections/Maker";
import { Occasions } from "./sections/Occasions";
import { Passage } from "./sections/Passage";
import { TryOn } from "./sections/TryOn";
import { Wall } from "./sections/Wall";
import { Weaves } from "./sections/Weaves";
import { SilkStage } from "./SilkStage";

export function Experience() {
  const page = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();
  const status = useSceneStatus();
  /** Unknown on the server, which therefore sends the complete still page. */
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [revealed, setRevealed] = useState(false);
  const reveal = useCallback(() => setRevealed(true), []);

  const live = webgl === true && !reducedMotion && status !== "failed";
  const covered = webgl !== null && !revealed;

  useEffect(() => {
    const available = canUseWebGL();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser can answer this
    setWebgl(available);
    if (!available) setSceneStatus("failed");
    // Nothing to wait for: the loader can lift straight away.
    else if (reducedMotion) setSceneStatus("ready");
  }, [reducedMotion]);

  useSmoothScroll(!reducedMotion);
  useStage(page, live);

  return (
    <div className="site" data-live={live || undefined}>
      <Loader onLift={reveal} />
      <div inert={covered}>
        <Header />
      </div>
      {live && <SilkStage />}
      <main ref={page} inert={covered}>
        <Hero live={live} revealed={revealed} />
        <Weaves live={live} />
        <Anatomy live={live} />
        <Maker live={live} />
        <Craft live={live} />
        <Film live={live} />
        <Lookbook live={live} />
        <Passage live={live} />
        <Wall live={live} />
        <Occasions live={live} />
        <TryOn live={live} webgl={webgl === true} />
        <Finale live={live} />
      </main>
    </div>
  );
}
