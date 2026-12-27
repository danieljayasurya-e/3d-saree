"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CloseUp, type Opened } from "@/components/galleries/CloseUp";
import { clamp, progressOf, stepFrom, useFrames, useLost, type Asked } from "@/components/galleries/motion";
import { nearestPhoto, progressTo, travelAt } from "@/components/galleries/passage-layout";
import type { Hand } from "@/components/galleries/RibbonScene";
import { SceneBoundary } from "@/components/galleries/SceneBoundary";
import { StillRow } from "@/components/galleries/StillRow";
import { useNear } from "@/components/galleries/use-near";
import "@/components/galleries/galleries.css";
import { Scene } from "@/components/Scene";
import { passage } from "@/content/looks";
import { useDocumentHidden } from "@/lib/browser-hooks";
import { scrollPage } from "@/lib/scroll";

const PassageScene = dynamic(() => import("@/components/galleries/PassageScene"), { ssr: false });

const COUNT = passage.looks.length;
const isTall = () => window.innerWidth < window.innerHeight * 0.9;

/** A saree rolled into a passage, with photographs hung along it. Scrolling walks through. */
export function Passage({ live }: { live: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const hand = useRef<Hand>({ x: 0, y: 0, present: false });
  const [current, setCurrent] = useState(0);
  const [ready, setReady] = useState(false);
  const view = useNear(scene, live);
  // Put away while far off: it fades in again when it is back.
  if (ready && !view.near) setReady(false);
  const [lost, lose] = useLost(scene);
  const asked = useRef<Asked | null>(null);
  const passing = useRef(0);
  const [pointed, setPointed] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const [opened, setOpened] = useState<Opened | null>(null);
  const hidden = useDocumentHidden();
  const walking = live && !lost;

  const arrive = useCallback(() => setReady(true), []);
  const travel = useCallback((tall: boolean) => (scene.current ? travelAt(progressOf(scene.current), COUNT, tall) : 0), []);
  const progress = useCallback(() => (scene.current ? progressOf(scene.current) : 0), []);
  const open = useCallback((index: number, from?: DOMRect) => setOpened({ look: passage.looks[index], from }), []);

  useEffect(() => {
    if (!walking) title.current?.removeAttribute("style");
  }, [walking]);

  useFrames(scene, () => {
    if (!walking || !title.current) return;
    const tall = isTall();
    const nearest = nearestPhoto(travel(tall), COUNT, tall);
    // The photo under a resting mouse has been walked past.
    if (nearest !== passing.current) setPointed(null);
    passing.current = nearest;
    setCurrent(nearest);
    // The words hang in the mouth of the roll, and are walked through first.
    const past = clamp(progressOf(scene.current!) / 0.085);
    title.current.style.transform = `scale(${(1 / (1 - past * 0.72)).toFixed(3)})`;
    title.current.style.opacity = clamp(1.6 - past * 1.6).toFixed(3);
  });

  const step = (by: number) => {
    const element = scene.current!;
    asked.current = stepFrom(asked.current, current, by, COUNT, performance.now());
    const { index } = asked.current;
    setSaid(passage.looks[index].caption);
    scrollPage(element.offsetTop + progressTo(index, COUNT, isTall()) * (element.offsetHeight - window.innerHeight));
  };

  return (
    <Scene
      ref={scene}
      scene="passage"
      label={passage.heading}
      front={
        <div
          className="passage"
          data-walking={walking || undefined}
          onWheel={() => (asked.current = null)}
          onTouchMove={() => (asked.current = null)}
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            hand.current = { x: event.clientX - box.left - box.width / 2, y: box.height / 2 - (event.clientY - box.top), present: event.pointerType === "mouse" };
          }}
          onPointerLeave={() => (hand.current = { ...hand.current, present: false })}
        >
          {walking && (
            <div className="passage-room" data-ready={ready || undefined} data-pointing={pointed !== null || undefined} aria-hidden="true">
              {view.near && (
                <SceneBoundary onFail={lose}>
                  <PassageScene looks={passage.looks} travel={travel} progress={progress} hand={hand} playing={view.onScreen && !hidden && !opened} onBuilt={view.built} onReady={arrive} onLost={lose} onPoint={setPointed} onOpen={open} />
                </SceneBoundary>
              )}
            </div>
          )}
          <div ref={title} className="passage-title">
            <h2>{passage.heading}</h2>
            <p>{walking ? passage.hint : passage.hintStill}</p>
          </div>
          {walking ? (
            <div className="passage-bar">
              <p>{passage.looks[pointed ?? current].caption}</p>
              <p role="status" className="sr-only">
                {said}
              </p>
              <div>
                <button type="button" onClick={() => step(-1)} aria-disabled={current === 0}>
                  Back
                </button>
                <button type="button" onClick={() => step(1)} aria-disabled={current === COUNT - 1}>
                  Next
                </button>
                <button type="button" onClick={() => open(current)}>
                  See it large
                </button>
              </div>
            </div>
          ) : (
            <StillRow looks={passage.looks} label={passage.heading} onOpen={setOpened} />
          )}
          {opened && <CloseUp opened={opened} onClosed={() => setOpened(null)} />}
        </div>
      }
    />
  );
}
