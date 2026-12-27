"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from "react";
import { maker } from "@/content/site";
import { NUDGE, PRESS, wovenByDrag, YARDS } from "./weaving";

interface ReedProps {
  readonly ref: Ref<HTMLDivElement>;
  readonly yards: number;
  readonly woven: () => number;
  /** Weaves or unpicks to this point: at once under a dragging hand, otherwise smoothly. */
  readonly onWeave: (woven: number, smooth: boolean) => void;
}

/** Further than this and a press has become a pull. */
const PULL_PX = 6;
const KEYS: Record<string, (woven: number) => number> = {
  ArrowUp: (w) => w + NUDGE,
  ArrowRight: (w) => w + NUDGE,
  ArrowDown: (w) => w - NUDGE,
  ArrowLeft: (w) => w - NUDGE,
  PageUp: (w) => w + PRESS,
  PageDown: (w) => w - PRESS,
  Home: () => 0,
  End: () => 1,
};

/** The grip on the reed. Pull it to weave, press it to weave a yard or so, or use the arrow keys. */
export function Reed({ ref, yards, woven, onWeave }: ReedProps) {
  const grip = useRef({ y: 0, woven: 0, pulled: false });
  const [held, setHeld] = useState(false);
  const done = yards >= YARDS;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    grip.current = { y: event.clientY, woven: woven(), pulled: false };
    setHeld(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!held) return;
    const from = grip.current;
    const up = from.y - event.clientY;
    if (!from.pulled && Math.abs(up) < PULL_PX) return;
    from.pulled = true;
    onWeave(wovenByDrag(from.woven, up / window.innerHeight, window.innerWidth < window.innerHeight * 0.9), false);
  };
  const onPointerUp = () => {
    if (!held) return;
    setHeld(false);
    if (!grip.current.pulled) onWeave(done ? 0 : woven() + PRESS, true);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const press = event.key === "Enter" || event.key === " " ? (w: number) => (done ? 0 : w + PRESS) : KEYS[event.key];
    if (!press) return;
    event.preventDefault();
    onWeave(press(woven()), true);
  };

  return (
    <div
      ref={ref}
      className="maker-reed"
      role="slider"
      tabIndex={0}
      aria-label={maker.reed.label}
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={YARDS}
      aria-valuenow={yards}
      aria-valuetext={maker.reed.value(yards)}
      data-held={held || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setHeld(false)}
      onKeyDown={onKeyDown}
    >
      <span className="maker-grip">{done ? maker.reed.done : yards < 0.2 ? maker.reed.start : maker.reed.value(yards)}</span>
    </div>
  );
}
