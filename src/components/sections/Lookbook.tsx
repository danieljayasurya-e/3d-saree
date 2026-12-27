"use client";

import { useCallback, useRef, useState, type PointerEvent } from "react";
import dynamic from "next/dynamic";
import { CloseUp, type Opened } from "@/components/galleries/CloseUp";
import { clamp, progressOf, useFrames, stepFrom, type Asked } from "@/components/galleries/motion";
import { cellAt, RIBBON_MIDDLE, ribbonSize, scrollShare } from "@/components/galleries/ribbon-layout";
import { SceneBoundary } from "@/components/galleries/SceneBoundary";
import type { Hand } from "@/components/galleries/RibbonScene";
import { StillRow } from "@/components/galleries/StillRow";
import { useNear } from "@/components/galleries/use-near";
import "@/components/galleries/galleries.css";
import { Scene } from "@/components/Scene";
import { ribbon } from "@/content/looks";
import { useDocumentHidden } from "@/lib/browser-hooks";
import { scrollPage } from "@/lib/scroll";

const RibbonScene = dynamic(() => import("@/components/galleries/RibbonScene"), { ssr: false });

const COUNT = ribbon.looks.length;
const FILES = ribbon.looks.map((look) => look.file);
/** Movement in pixels before a press becomes a drag. */
const DRAG_AFTER = 6;
/** How far a flick carries, in seconds of its own speed. */
const CARRY = 0.28;

interface Grip {
  readonly pointer: number;
  readonly from: number;
  readonly place: number;
  readonly x: number;
  readonly time: number;
  /** Photos a second. */
  readonly speed: number;
  readonly dragging: boolean;
}

export function Lookbook({ live }: { live: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const grip = useRef<Grip | null>(null);
  const asked = useRef<Asked | null>(null);
  const hand = useRef<Hand>({ x: 0, y: 0, present: false });
  const [current, setCurrent] = useState(0);
  const [ready, setReady] = useState(false);
  const view = useNear(scene, live);
  // Put away while far off: it fades in again when it is back.
  if (ready && !view.near) setReady(false);
  const [lost, setLost] = useState(false);
  const [said, setSaid] = useState("");
  const [opened, setOpened] = useState<Opened | null>(null);
  const hidden = useDocumentHidden();

  const arrive = useCallback(() => setReady(true), []);
  const lose = useCallback(() => setLost(true), []);
  const place = useCallback(() => (scene.current ? progressOf(scene.current) * (COUNT - 1) : 0), []);
  useFrames(scene, () => setCurrent(Math.round(place())));

  const goTo = (index: number, immediate = false) => {
    const element = scene.current!;
    scrollPage(element.offsetTop + scrollShare(index, COUNT) * (element.offsetHeight - window.innerHeight), immediate);
  };
  const step = (by: number) => {
    asked.current = stepFrom(asked.current, current, by, COUNT, performance.now());
    const { index } = asked.current;
    goTo(index);
    setSaid(ribbon.looks[index].caption);
  };
  const cell = () => ribbonSize(room.current!.clientWidth, room.current!.clientHeight).cell;
  const open = (index: number) => {
    const { clientWidth, clientHeight } = room.current!;
    const size = ribbonSize(clientWidth, clientHeight);
    const tall = size.tall * 0.86;
    const x = room.current!.getBoundingClientRect().left + clientWidth / 2 + (index - place()) * size.cell;
    setOpened({ look: ribbon.looks[index], from: new DOMRect(x - tall / 3, clientHeight * RIBBON_MIDDLE - tall / 2, (tall * 2) / 3, tall) });
  };

  const onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return;
    asked.current = null;
    grip.current = { pointer: event.pointerId, from: event.clientX, place: place(), x: event.clientX, time: event.timeStamp, speed: 0, dragging: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    hand.current = { x: event.clientX - box.left - box.width / 2, y: box.height / 2 - (event.clientY - box.top), present: event.pointerType === "mouse" };
    const held = grip.current;
    if (!held || held.pointer !== event.pointerId) return;
    // The button was let go somewhere else.
    if (event.pointerType === "mouse" && event.buttons === 0) {
      grip.current = null;
      return;
    }
    if (!held.dragging && Math.abs(event.clientX - held.from) < DRAG_AFTER) return;
    if (!held.dragging) event.currentTarget.setPointerCapture(event.pointerId);
    const seconds = Math.max(0.001, (event.timeStamp - held.time) / 1000);
    const speed = -(event.clientX - held.x) / cell() / seconds;
    grip.current = { ...held, x: event.clientX, time: event.timeStamp, speed: held.speed * 0.6 + speed * 0.4, dragging: true };
    goTo(held.place - (event.clientX - held.from) / cell(), true);
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const held = grip.current;
    grip.current = null;
    if (!held || held.pointer !== event.pointerId) return;
    if (held.dragging) {
      const still = event.timeStamp - held.time > 80;
      return goTo(clamp(Math.round(place() + (still ? 0 : held.speed * CARRY)), 0, COUNT - 1));
    }
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = cellAt(event.clientX - left, width, cell(), place(), COUNT);
    if (index !== undefined) open(index);
  };

  return (
    <Scene
      ref={scene}
      scene="lookbook"
      id="lookbook"
      label="Lookbook"
      front={
        <div className="ribbon" data-still={lost || undefined}>
          <h2>{ribbon.heading}</h2>
          {live && !lost ? (
            <>
              <div
                ref={room}
                className="ribbon-room"
                data-ready={ready || undefined}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={() => (grip.current = null)}
                onPointerLeave={() => (hand.current = { ...hand.current, present: false })}
              >
                {view.near && (
                  <div aria-hidden="true">
                    <SceneBoundary onFail={lose}>
                      <RibbonScene files={FILES} place={place} hand={hand} playing={view.onScreen && !hidden && !opened} onBuilt={view.built} onReady={arrive} onLost={lose} />
                    </SceneBoundary>
                  </div>
                )}
              </div>
              <div className="ribbon-bar">
                <p>{ribbon.looks[current].caption}</p>
                <p role="status" className="sr-only">
                  {said}
                </p>
                <div>
                  <button type="button" onClick={() => step(-1)} aria-disabled={current === 0}>
                    Previous
                  </button>
                  <button type="button" onClick={() => step(1)} aria-disabled={current === COUNT - 1}>
                    Next
                  </button>
                  <button type="button" onClick={() => open(current)}>
                    See it large
                  </button>
                </div>
                <p className="gallery-hint">{ribbon.hint}</p>
              </div>
            </>
          ) : (
            <StillRow looks={ribbon.looks} label={ribbon.heading} onOpen={setOpened} />
          )}
          {opened && <CloseUp opened={opened} onClosed={() => setOpened(null)} />}
        </div>
      }
    />
  );
}
