"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { clamp, damp, progressOf, useFrames, useLost } from "@/components/galleries/motion";
import { besidePallu, drawnAt, palluAt, progressFor, type Pallu } from "@/components/galleries/pallu";
import type { Hand } from "@/components/galleries/RibbonScene";
import { SceneBoundary } from "@/components/galleries/SceneBoundary";
import { useNear } from "@/components/galleries/use-near";
import "@/components/galleries/galleries.css";
import { Scene } from "@/components/Scene";
import { occasions } from "@/content/looks";
import { useDocumentHidden } from "@/lib/browser-hooks";
import { dyeSilk } from "@/lib/colourway";
import { findMix } from "@/lib/mix";
import { scrollPage, scrollToSection } from "@/lib/scroll";

const SheetScene = dynamic(() => import("@/components/galleries/SheetScene"), { ssr: false });

const { days } = occasions;
const COUNT = days.length;
const SHEETS = days.map(({ look, mix, keep }) => ({ file: look.file, height: look.height, silk: findMix(mix)!.silk, keep }));
const DRAG_AFTER = 8;
/** Letting go this far across finishes the sweep. */
const ENOUGH = 0.28;

interface Grip {
  readonly pointer: number;
  readonly x: number;
  readonly from: number;
  readonly dragging: boolean;
}

/** One hanging silk and one photo for each kind of day. Scrolling or dragging draws a pallu across, and the next day is behind it. */
export function Occasions({ live }: { live: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const hand = useRef<Hand>({ x: 0, y: 0, present: false });
  const grip = useRef<Grip | null>(null);
  const pallu = useRef<{ upper: number; pallu: Pallu } | null>(null);
  const now = useRef({ drawn: Number.NaN, peek: 0, time: 0, swing: 0 });
  const [current, setCurrent] = useState(0);
  const [ready, setReady] = useState(false);
  const view = useNear(scene, live);
  // Put away while far off: it fades in again when it is back.
  if (ready && !view.near) setReady(false);
  const [lost, lose] = useLost(scene);
  const hidden = useDocumentHidden();
  const moving = live && !lost;

  const arrive = useCallback(() => setReady(true), []);
  const wanted = () => drawnAt(progressOf(scene.current!), COUNT);

  useEffect(() => {
    if (!moving) (Array.from(words.current?.children ?? []) as HTMLElement[]).forEach((day) => day.removeAttribute("style"));
  }, [moving]);

  useFrames(scene, (seconds) => {
    if (!moving || !words.current) return;
    const state = now.current;
    const goal = wanted();
    const before = Number.isNaN(state.drawn) ? goal : state.drawn;
    state.drawn = damp(before, goal, 7, seconds);
    if (Math.abs(state.drawn - goal) < 0.0004) state.drawn = goal;
    // The hem trails behind while the cloth is pulled, and swings back when it stops.
    state.swing = damp(state.swing, clamp((state.drawn - before) / Math.max(seconds, 0.004), -1, 1), 3.5, seconds);
    state.time += seconds;
    const upper = Math.min(COUNT - 1, Math.floor(state.drawn));
    const part = state.drawn - upper;
    const { clientWidth: width, clientHeight: height } = words.current;
    // While a day rests the next pallu waits at the edge, and comes further in when a hand is near.
    const reach = hand.current.present ? clamp((hand.current.x / width - 0.6) / 0.4) : 0;
    state.peek = damp(state.peek, upper === COUNT - 1 ? 0 : 1 + reach * 0.9, 4, seconds);
    const at = palluAt(part, width, height, state);
    pallu.current = { upper, pallu: at };
    (Array.from(words.current.children) as HTMLElement[]).forEach((day, i) => {
      const shown = i === upper || (i === upper + 1 && part > 0);
      day.style.visibility = shown ? "visible" : "hidden";
      if (shown) day.style.clipPath = part === 0 ? "none" : besidePallu(at, i === upper ? "before" : "after", width, height);
    });
    setCurrent(Math.min(COUNT - 1, Math.round(state.drawn)));
  });

  const goTo = (drawn: number, immediate = false) => {
    const element = scene.current!;
    scrollPage(element.offsetTop + progressFor(clamp(drawn, 0, COUNT - 1), COUNT) * (element.offsetHeight - window.innerHeight), immediate);
  };
  const tryOn = (id: string) => {
    dyeSilk(findMix(id)!, [0.5, 0.5]);
    scrollToSection("#try-on");
  };

  const onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest("button")) return;
    grip.current = { pointer: event.pointerId, x: event.clientX, from: wanted(), dragging: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    hand.current = { x: event.clientX - box.left, y: event.clientY - box.top, present: event.pointerType === "mouse" };
    const held = grip.current;
    if (!held || held.pointer !== event.pointerId) return;
    // The button was let go somewhere else.
    if (event.pointerType === "mouse" && event.buttons === 0) {
      grip.current = null;
      return;
    }
    if (!held.dragging && Math.abs(event.clientX - held.x) < DRAG_AFTER) return;
    if (!held.dragging) event.currentTarget.setPointerCapture(event.pointerId);
    grip.current = { ...held, dragging: true };
    const pulled = (held.x - event.clientX) / (box.width * 0.8);
    goTo(clamp(held.from + pulled, Math.ceil(held.from) - 1, Math.floor(held.from) + 1), true);
  };
  const onPointerUp = (event: PointerEvent) => {
    const held = grip.current;
    grip.current = null;
    if (!held?.dragging || held.pointer !== event.pointerId) return;
    const [at, forward] = [wanted(), event.clientX < held.x];
    const whole = Math.floor(at);
    goTo(whole + (at - whole > (forward ? ENOUGH : 1 - ENOUGH) ? 1 : 0));
  };

  return (
    <Scene
      ref={scene}
      scene="occasions"
      label={occasions.heading}
      front={
        <div
          className="occasions"
          data-moving={moving || undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (grip.current = null)}
          onPointerLeave={() => (hand.current = { ...hand.current, present: false })}
        >
          {moving && (
            <div className="occasions-room" data-ready={ready || undefined} aria-hidden="true">
              {view.near && (
                <SceneBoundary onFail={lose}>
                  <SheetScene sheets={SHEETS} pallu={pallu} hand={hand} playing={view.onScreen && !hidden} onBuilt={view.built} onReady={arrive} onLost={lose} />
                </SceneBoundary>
              )}
            </div>
          )}
          <h2>{occasions.heading}</h2>
          <div ref={words} className="occasions-days">
            {days.map(({ name, silk, mix, look }) => (
              <article key={name}>
                {!moving && <Image src={`/media/looks/${look.file}.jpg`} alt={look.alt} width={1600} height={look.height} quality={90} sizes="(min-width: 768px) 34vw, 92vw" />}
                <h3>{name}</h3>
                <p>{silk}</p>
                <button type="button" className="button" onClick={() => tryOn(mix)}>
                  Try this silk on
                </button>
              </article>
            ))}
          </div>
          {moving && (
            <ul className="occasions-swatches">
              {days.map(({ name, mix }, i) => {
                const dyes = findMix(mix)!.silk;
                return (
                  <li key={name}>
                    <button type="button" aria-label={name} aria-current={i === current || undefined} onClick={() => goTo(i)} style={{ "--warp": dyes.warp, "--weft": dyes.weft, "--thread": dyes.zari } as CSSProperties} />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      }
    />
  );
}
