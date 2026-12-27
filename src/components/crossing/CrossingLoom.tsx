"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import dynamic from "next/dynamic";
import { SceneBoundary } from "@/components/galleries/SceneBoundary";
import { useFrames } from "@/components/galleries/motion";
import { useNear } from "@/components/galleries/use-near";
import { dyeNext } from "@/lib/colourway";
import { createLoom, type LoomView, type Stage } from "./loom";
import styles from "./CrossingLoom.module.css";

const CurtainScene = dynamic(() => import("./CurtainScene"), { ssr: false });

/** The strands drop first; then one throw shows what the loom does. */
const INVITE_MS = 1300;

interface CrossingLoomProps {
  /** False with reduced motion or without 3D: finished silk, shown as a photograph of the cloth. */
  readonly live: boolean;
  /** The same silk, already woven. */
  readonly still: string;
}

export function CrossingLoom({ live, still }: CrossingLoomProps) {
  const host = useRef<HTMLDivElement>(null);
  const shuttle = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>("weaving");
  const [loom] = useState(() => createLoom(setStage));
  const [lost, setLost] = useState(false);
  const [seen, setSeen] = useState(false);
  const [shown, setShown] = useState(false);
  // Frames stop arriving once it is scrolled away, so leaving the screen is watched for separately.
  const { near, onScreen, built } = useNear(host, live, true);
  const drawn = live && !lost;
  const finished = stage === "finished" || stage === "finishing";

  // The scene around it fades this panel in and out by hand, which no observer reports.
  useFrames(host, () => {
    const visible = host.current?.parentElement?.style.visibility !== "hidden";
    if (visible !== shown) setShown(visible);
    if (visible && !seen) setSeen(true);
  });
  useEffect(() => {
    if (!seen || !drawn) return;
    const timer = window.setTimeout(() => loom.throwShuttle(), INVITE_MS);
    return () => window.clearTimeout(timer);
  }, [seen, drawn, loom]);

  const place = useCallback(({ shuttle: at }: LoomView, width: number, height: number) => {
    if (!shuttle.current) return;
    shuttle.current.style.transform = `translate3d(${at.u * width}px, ${at.v * height}px, 0) translate(-50%, -50%) scaleX(${at.lean < 0 ? -1 : 1}) rotate(${(1 - Math.abs(at.lean)) * -14}deg)`;
    shuttle.current.style.opacity = String(at.shown);
  }, []);
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    loom.hand({ u: (event.clientX - box.left) / box.width, v: (event.clientY - box.top) / box.height });
  };
  const leave = () => loom.hand(null);
  const press = () => {
    if (!finished) return loom.throwShuttle();
    const box = host.current!.getBoundingClientRect();
    dyeNext([(box.left + box.width * 0.5) / window.innerWidth, Math.max(0, box.top) / window.innerHeight]);
    loom.restart();
  };

  return (
    <div ref={host} className={styles.stage}>
      <div className={styles.loom} data-live={drawn || undefined} {...(drawn && { onPointerDown: follow, onPointerMove: follow, onPointerLeave: leave, onPointerCancel: leave })}>
        {!drawn && <div className={styles.still} style={{ backgroundImage: still }} />}
        {drawn && (seen || near) && (
          <SceneBoundary onFail={() => setLost(true)}>
            <CurtainScene loom={loom} onFrame={place} playing={shown && onScreen} onBuilt={built} onLost={() => setLost(true)} />
          </SceneBoundary>
        )}
        {drawn && (
          <div ref={shuttle} className={styles.shuttle} aria-hidden="true">
            <Shuttle />
          </div>
        )}
      </div>
      {drawn && (
        <div className={styles.controls}>
          <button type="button" className={styles.button} onClick={press}>
            {finished ? "Weave the next colour" : "Throw the shuttle"}
          </button>
          <p className={styles.hint}>{finished ? "Move over the cloth and the colour turns" : "or sweep your hand across the silk"}</p>
        </div>
      )}
      <p className="sr-only" role="status">
        {drawn && finished ? "The silk is woven, with gold peacocks and a zari border." : ""}
      </p>
    </div>
  );
}

/** A boxwood boat with brass tips, wound with whatever silk is crossing. */
function Shuttle() {
  return (
    <svg viewBox="0 0 150 34">
      <defs>
        <linearGradient id="shuttle-wood" x2="0" y2="1">
          <stop offset="0" stopColor="#f0c08a" />
          <stop offset="0.3" stopColor="#b8753f" />
          <stop offset="0.75" stopColor="#7a4320" />
          <stop offset="1" stopColor="#45220f" />
        </linearGradient>
        <linearGradient id="shuttle-brass" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="0.45" stopColor="#d6a23a" />
          <stop offset="1" stopColor="#6e4711" />
        </linearGradient>
        <linearGradient id="shuttle-round" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.15" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#000" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <path d="M1 17C24 7 44 3 75 3s51 4 74 14C126 27 106 31 75 31S24 27 1 17Z" fill="url(#shuttle-wood)" />
      <path d="M1 17C8 14 14 11.600 21 9.500v15C14 22.400 8 20 1 17ZM149 17c-7-3-13-5.400-20-7.500v15c7-2.100 13-4.500 20-7.500Z" fill="url(#shuttle-brass)" />
      <rect x="38" y="9" width="74" height="16" rx="8" fill="#2a1408" />
      <rect x="43" y="10.500" width="64" height="13" rx="4" className={styles.bobbin} />
      <path d="M47 10.500v13M51 10.500v13M55 10.500v13M59 10.500v13M63 10.500v13M67 10.500v13M71 10.500v13M75 10.500v13M79 10.500v13M83 10.500v13M87 10.500v13M91 10.500v13M95 10.500v13M99 10.500v13M103 10.500v13" stroke="#000" strokeOpacity="0.22" strokeWidth="1.200" />
      <rect x="43" y="10.500" width="64" height="13" rx="4" fill="url(#shuttle-round)" />
      <path d="M14 13C36 7 52 5.500 75 5.500S114 7 136 13" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="1.400" strokeLinecap="round" />
    </svg>
  );
}
