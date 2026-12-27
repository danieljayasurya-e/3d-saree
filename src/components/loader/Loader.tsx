"use client";

import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { site } from "@/content/site";
import { useReducedMotion } from "@/lib/browser-hooks";
import { useSceneStatus } from "@/scene/scene-status";
import { SELVEDGE, THREAD } from "./paths";
import { useSweep } from "./use-sweep";
import "./thread.css";
import "./loader.css";

/** When train and cloth are fully open, counted from the first frame. Handing over earlier would cut the gesture off. */
export const POSE_MS = 2300;
/** Never hold a visitor longer than this before the cloth sweeps over, whatever the 3D is doing. */
export const LONGEST_WAIT_MS = 3600;
/** From the start of the handover until the cloth covers everything. */
export const COVER_MS = 560;
/** Reduced motion only: the finished pose fades, and the hero shows through from the start of it. */
const FADE_MS = 400;

const ART = ["train-outer", "train-inner", "bird", "pleat"].map((name) => `/media/loader/${name}.avif`);
/** Fifteen places in the fan, numbered from the middle: -7 is far left, 7 far right. */
const FAN = Array.from({ length: 15 }, (_, i) => i - 7);
const place = (i: number) => ({ "--i": i, "--d": Math.abs(i) }) as CSSProperties;

/**
 * A gold thread draws a peacock and lifts the name, its train opens over a pleated pallu, and the pallu covers
 * the screen for the visitor to slide aside; left alone, it opens by itself. All of it is CSS on pre-drawn art, transforms and opacity only, so it starts with
 * the server's HTML and keeps moving while the 3D scene keeps the main thread busy.
 */
export function Loader({ onLift }: { onLift: () => void }) {
  const status = useSceneStatus();
  const reducedMotion = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const startedAt = useRef(0);
  const [timedOut, setTimedOut] = useState(false);
  const [stage, setStage] = useState<"playing" | "lifting" | "held" | "opening" | "gone">("playing");
  const finished = timedOut || status === "ready" || status === "failed";
  ART.forEach((href) => preload(href, { as: "image", fetchPriority: "high" }));

  useEffect(() => {
    // The animation began with the server's HTML, long before this code ran.
    const played = Number(root.current?.getAnimations?.()[0]?.currentTime ?? 0);
    startedAt.current = performance.now() - played;
    const timer = window.setTimeout(() => setTimedOut(true), LONGEST_WAIT_MS - played);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!finished) return;
    // Once the cloth is opening or gone, a later change of motion setting must not bring it back.
    const advance = (to: "lifting" | "held" | "gone") => setStage((now) => (now === "opening" || now === "gone" ? now : to));
    if (reducedMotion) {
      onLift();
      const timers = [window.setTimeout(() => advance("lifting")), window.setTimeout(() => advance("gone"), FADE_MS)];
      return () => timers.forEach((timer) => window.clearTimeout(timer));
    }
    const lift = Math.max(0, startedAt.current + POSE_MS - performance.now());
    const timers = [window.setTimeout(() => advance("lifting"), lift), window.setTimeout(() => advance("held"), lift + COVER_MS)];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [finished, onLift, reducedMotion]);

  const open = useCallback(() => {
    setStage("opening");
    onLift();
  }, [onLift]);
  const gone = useCallback(() => setStage("gone"), []);
  useSweep(root, stage === "held" || stage === "opening", open, gone);

  if (stage === "gone") return null;
  return (
    <div
      ref={root}
      className="mayil-loader"
      data-lifting={stage !== "playing" || undefined}
      data-held={stage === "held" || undefined}
      data-opening={stage === "opening" || undefined}
      role="status"
      aria-label="Loading"
    >
      <div aria-hidden="true">
        <div className="ml-night" />
        <div className="ml-cloth">
          <Selvedge side="left" />
          {FAN.map((i) => <span key={i} className="ml-pleat" style={place(i)} />)}
          <Selvedge side="right" />
        </div>
        <div className="ml-train">
          {FAN.map((i) => <span key={i} className="ml-feather ml-outer" style={place(i)} />)}
          {FAN.map((i) => <span key={i} className="ml-feather ml-inner" style={place(i)} />)}
        </div>
        <div className="ml-shade" />
        <div className="ml-bird">
          <span className="ml-body" />
          <span className="ml-gild">
            <span className="ml-woven" />
          </span>
        </div>
        <Thread />
        <Name />
      </div>
    </div>
  );
}

/** Each letter stands in its own window and rises out of the thread below it. */
function Name() {
  return (
    <div className="ml-name">
      <p>
        {[...site.name].map((letter, i) => (
          <span key={i} className="ml-letter" style={{ "--n": i } as CSSProperties}>
            <span>{letter}</span>
          </span>
        ))}
        <span className="ml-line" />
      </p>
      <p className="ml-hint">Slide the silk aside</p>
    </div>
  );
}

function Thread() {
  return (
    <div className="ml-thread">
      <Stretch name="enter" viewBox="0 0 1000 300" />
      <Stretch name="climb" viewBox="-100 -485 240 725" />
      <Stretch name="fall" viewBox="-100 -485 240 725" />
      <Stretch name="leave" viewBox="0 0 1000 300" />
      <span className="ml-bead" />
    </div>
  );
}

function Stretch({ name, viewBox }: { name: keyof typeof THREAD; viewBox: string }) {
  return (
    <span className={`ml-stretch ml-${name}`}>
      <svg viewBox={viewBox} preserveAspectRatio="none">
        <path d={THREAD[name]} />
        <path className="ml-twist" d={THREAD[name]} />
      </svg>
    </span>
  );
}

/** Stroked widest first, one path gives the border its bands: shadow, gold, silk, gold, silk, spires. */
const SELVEDGE_BANDS = ["shadow", "shadow-near", "gold", "silk", "gold-inner", "silk-inner", "spires"];

function Selvedge({ side }: { side: keyof typeof SELVEDGE }) {
  return (
    <span className="ml-pleat ml-selvedge" style={place(side === "left" ? FAN[0] : -FAN[0])}>
      <svg viewBox="-195 -1000 390 1000">
        {SELVEDGE_BANDS.map((band) => <path key={band} className={`ml-band-${band}`} d={SELVEDGE[side]} />)}
      </svg>
    </span>
  );
}
