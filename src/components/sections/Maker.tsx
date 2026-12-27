"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SceneBoundary } from "@/components/galleries/SceneBoundary";
import { useNear } from "@/components/galleries/use-near";
import { Reed } from "@/components/maker/Reed";
import { Statement } from "@/components/maker/Statement";
import type { Loom } from "@/components/maker/WarpPicture";
import { scrolledAt, wovenAt, yardsAt } from "@/components/maker/weaving";
import "@/components/maker/maker.css";
import { Scene } from "@/components/Scene";
import { maker } from "@/content/site";
import { useDocumentHidden } from "@/lib/browser-hooks";
import weaver from "../../../public/media/weaver.jpg";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const WarpPicture = dynamic(() => import("@/components/maker/WarpPicture"), { ssr: false });

/** The grip stays clear of the header and of the bottom of the screen. */
const HIGHEST = 0.84;
const LOWEST = 0.07;

/** The weaver's photograph is woven, thread by thread, as the page is scrolled or the reed is pulled. */
export function Maker({ live }: { live: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const reed = useRef<HTMLDivElement>(null);
  const loom = useRef<Loom>({ woven: 0, hand: { x: 0, y: 0, present: false } });
  const [yards, setYards] = useState(0);
  const [ready, setReady] = useState(false);
  const arrive = useCallback(() => setReady(true), []);
  const view = useNear(scene, live, true);
  const hidden = useDocumentHidden();

  useEffect(() => () => setReady(false), [live]);

  useGSAP(
    () => {
      if (!live) return;
      const follow = ({ progress }: ScrollTrigger) => {
        loom.current.woven = wovenAt(progress);
        setYards(yardsAt(loom.current.woven));
      };
      ScrollTrigger.create({ trigger: scene.current, start: "top top", end: "bottom bottom", onUpdate: follow, onRefresh: follow });
    },
    { dependencies: [live], revertOnUpdate: true },
  );

  const weave = useCallback((woven: number, smooth: boolean) => {
    const element = scene.current;
    if (!element) return;
    const top = element.offsetTop + scrolledAt(woven) * (element.offsetHeight - window.innerHeight);
    window.scrollTo({ top, behavior: smooth ? "smooth" : "instant" });
  }, []);

  const placeReed = useCallback((height: number) => {
    const at = Math.min(HIGHEST, Math.max(LOWEST, height));
    reed.current?.style.setProperty("transform", `translateY(${(-at * window.innerHeight).toFixed(1)}px)`);
  }, []);

  const reach = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    loom.current.hand = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height, present: true };
  };
  const withdraw = () => {
    loom.current.hand = { ...loom.current.hand, present: false };
  };

  return (
    <Scene
      ref={scene}
      scene="maker"
      id="making"
      label="Making"
      front={
        <div className="maker-front" onPointerMove={reach} onPointerDown={reach} onPointerLeave={withdraw} onPointerCancel={withdraw} onPointerUp={(event) => event.pointerType !== "mouse" && withdraw()}>
          <Statement scene={scene} live={live} />
          {live && ready && <Reed ref={reed} yards={yards} woven={() => loom.current.woven} onWeave={weave} />}
        </div>
      }
      back={
        <div className="maker-photo" data-ready={ready || undefined}>
          <Image src={weaver} alt={maker.photoAlt} fill placeholder="blur" quality={90} sizes="max(100vw, 160svh)" />
          {live && view.near && (
            <div className="maker-warp" aria-hidden="true">
              <SceneBoundary onFail={() => setReady(false)}>
                <WarpPicture loom={loom} playing={view.onScreen && !hidden} onReed={placeReed} onBuilt={view.built} onReady={arrive} />
              </SceneBoundary>
            </div>
          )}
        </div>
      }
    />
  );
}
