"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { createPortal } from "react-dom";
import type { Mix } from "@/lib/mix";
import { startFlight } from "./bag-flight";
import { BagBack, BagFront } from "./CarrierBag";
import "./folded-saree.css";

export interface Flight {
  readonly mix: Mix;
  /** Where the cloth appears, in screen pixels. */
  readonly x: number;
  readonly y: number;
}

/** The chosen silk drops in, folds itself like a saree in a shop, and goes into the bag: thrown by the visitor, or by itself. */
export function FoldedSaree({ flight, onLanded }: { flight: Flight; onLanded: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const cloth = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const grip = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const land = useEffectEvent(onLanded);
  const { x, y, mix } = flight;

  useEffect(() => {
    const bagButton = document.querySelector<HTMLElement>(".bag-open");
    if (!bagButton) {
      // Deferred, so that a remount cannot add the saree twice.
      const soon = setTimeout(() => land());
      return () => clearTimeout(soon);
    }
    document.documentElement.dataset.bagging = "true";
    const parts = { stage: stage.current!, cloth: cloth.current!, canvas: canvas.current!, grip: grip.current!, hint: hint.current! };
    const stop = startFlight(parts, bagButton, { x, y }, mix.silk, () => land());
    return () => {
      stop();
      delete document.documentElement.dataset.bagging;
    };
  }, [x, y, mix]);

  return createPortal(
    <div ref={stage} className="fold-stage" aria-hidden="true">
      <BagBack />
      <div ref={cloth} className="fold-cloth">
        <canvas ref={canvas} />
      </div>
      <BagFront />
      <p ref={hint} className="fold-hint">
        Throw it in the bag
      </p>
      <div ref={grip} className="fold-grip" />
    </div>,
    document.body,
  );
}
