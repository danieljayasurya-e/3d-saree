"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { shuttleShape } from "@/components/film/shuttle";
import { clamp, damp, progressOf, useFrames } from "@/components/galleries/motion";
import "@/components/film/film.css";
import { Scene } from "@/components/Scene";
import { film } from "@/content/looks";

/** The play button is gone once pressed, so the keyboard carries on in the film. */
const takeFocus = (element: HTMLIFrameElement | null) => element?.focus({ preventScroll: true });
const ease = (t: number) => t * t * (3 - 2 * t);

/** A shuttle slides along its thread, opens into a window on the loom, and then into the film itself. */
export function Film({ live }: { live: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const window_ = useRef<HTMLDivElement>(null);
  const shown = useRef(-1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (live) return;
    shown.current = -1;
    window_.current?.removeAttribute("style");
    scene.current?.style.removeProperty("--open");
    scene.current?.removeAttribute("data-open");
  }, [live]);

  useFrames(scene, (seconds) => {
    const element = window_.current;
    if (!element || !live) return;
    const goal = playing ? 1 : clamp(progressOf(scene.current!) / 0.62);
    const next = shown.current < 0 ? goal : damp(shown.current, goal, 9, seconds);
    if (Math.abs(next - shown.current) < 0.0004) return;
    shown.current = next;
    const open = ease(clamp((next - 0.12) / 0.88));
    const flown = 1 - ease(clamp(next / 0.22));
    element.style.clipPath = open >= 1 ? "none" : shuttleShape(open);
    element.style.transform = `translate3d(${(-62 * flown).toFixed(2)}vw, 0, 0)`;
    scene.current!.style.setProperty("--open", open.toFixed(3));
    scene.current!.toggleAttribute("data-open", open > 0.7);
  });

  return (
    <Scene
      ref={scene}
      scene="film"
      id="film"
      label={film.heading}
      front={
        <div className="film">
          <span className="film-thread" aria-hidden="true" />
          <div ref={window_} className="film-window">
            {playing ? (
              <iframe
                ref={takeFocus}
                src={`https://www.youtube-nocookie.com/embed/${film.youtube}?autoplay=1&rel=0&playsinline=1`}
                title={`${film.title}. ${film.channel.name}`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <>
                <Image src="/media/looks/film-poster.jpg" alt="Pink, turquoise and yellow threads stretched through a wooden handloom" fill quality={90} sizes="100vw" />
                <div className="film-words">
                  <h2>{film.heading}</h2>
                  <p>{film.body}</p>
                  <button type="button" onClick={() => setPlaying(true)}>
                    <svg viewBox="0 0 120 44" aria-hidden="true">
                      <path d="M2 22C22 4 40 2 60 2s38 2 58 20C98 40 80 42 60 42S22 40 2 22Z" />
                      <path className="film-triangle" d="m53 12 17 10-17 10Z" />
                    </svg>
                    {film.play}
                  </button>
                </div>
              </>
            )}
          </div>
          <p className="film-credit">
            {film.title}. Film by{" "}
            <a href={film.channel.url} target="_blank" rel="noreferrer">
              {film.channel.name}
            </a>
            .{" "}
            <a href={`https://www.youtube.com/watch?v=${film.youtube}`} target="_blank" rel="noreferrer">
              Watch on YouTube
            </a>
            .
            {!playing && <span> {film.privacy}</span>}
          </p>
        </div>
      }
    />
  );
}
