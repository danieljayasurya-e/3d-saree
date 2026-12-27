"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { scrollPage } from "@/lib/scroll";

gsap.registerPlugin(ScrollTrigger);

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
/** Closes a gap at the same rate whatever the frame rate. */
export const damp = (value: number, goal: number, speed: number, seconds: number) => goal + (value - goal) * Math.exp(-speed * seconds);
/** Brings a position back into a repeating band centred on zero. */
export const wrap = (value: number, size: number) => value - size * Math.floor(value / size + 0.5);

/** How far a pinned scene has been scrolled, from 0 to 1. */
export function progressOf(scene: HTMLElement): number {
  const { top, height } = scene.getBoundingClientRect();
  return clamp(-top / Math.max(1, height - window.innerHeight));
}

export interface Asked {
  readonly index: number;
  readonly at: number;
}
/** Milliseconds in which the page is still travelling to the photo that was asked for. */
const TRAVELLING = 1200;

/** The photo that Back or Next should go to. Quick presses add up, though the page has not arrived yet. */
export function stepFrom(asked: Asked | null, current: number, by: number, count: number, at: number): Asked {
  const from = asked && at - asked.at < TRAVELLING ? asked.index : current;
  return { index: clamp(from + by, 0, count - 1), at };
}

/** When a pinned scene loses its graphics it becomes a plain, shorter section: this keeps the visitor in it. */
export function useLost(scene: RefObject<HTMLElement | null>) {
  const [lost, setLost] = useState(false);
  const inside = useRef(false);
  const lose = useCallback(() => {
    const box = scene.current?.getBoundingClientRect();
    inside.current = box !== undefined && box.top <= 0 && box.bottom > 0;
    setLost(true);
  }, [scene]);
  useEffect(() => {
    if (!lost) return;
    ScrollTrigger.refresh();
    if (inside.current && scene.current) scrollPage(scene.current.offsetTop, true);
  }, [lost, scene]);
  return [lost, lose] as const;
}

/** Runs once a frame while the element is on screen. The browser itself stops frames in a hidden tab. */
export function useFrames(element: RefObject<HTMLElement | null>, frame: (seconds: number) => void): void {
  const latest = useRef(frame);
  useEffect(() => {
    latest.current = frame;
  });
  useEffect(() => {
    const target = element.current;
    if (!target) return;
    const tick = (_: number, elapsed: number) => latest.current(Math.min(0.05, elapsed / 1000));
    const observer = new IntersectionObserver((entries) => {
      // A busy page delivers several updates at once; the last one is the current state.
      gsap.ticker.remove(tick);
      if (entries[entries.length - 1].isIntersecting) gsap.ticker.add(tick);
    });
    observer.observe(target);
    return () => {
      observer.disconnect();
      gsap.ticker.remove(tick);
    };
  }, [element]);
}
