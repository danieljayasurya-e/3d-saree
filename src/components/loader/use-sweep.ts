import { useEffect, type RefObject } from "react";

/** Movement in pixels before a press becomes a slide. */
const SLIDE_AFTER = 6;
/** How far the silk leans towards a passing pointer, in degrees at the edge of the screen. */
const LEAN = 5;
/** How long the silk waits for a hand before it sweeps aside by itself. */
export const INVITE_MS = 1900;
/** The silk is out of sight before its animation formally ends. */
export const SWEEP_MS = 1250;

/** How far open the silk is, from 0 to 1, after sliding `distance` pixels. */
export const openedBy = (distance: number, screen: number) => Math.min(1, Math.max(0, distance) / (screen * 0.75));

/**
 * Lets a hand slide the covering silk aside. The sweep itself is a CSS animation, so it stays smooth while the
 * page is busy; a slide only holds that animation and moves it along. A tap, a key, a scroll or no answer opens it too.
 */
export function useSweep(root: RefObject<HTMLElement | null>, active: boolean, open: () => void, gone: () => void) {
  useEffect(() => {
    const element = root.current;
    if (!active || !element) return;
    let opened = false;
    let leaving = 0;
    let held: { id: number; x: number; side: number } | null = null;

    const sweeps = () => (element.getAnimations?.({ subtree: true }) ?? []).filter((one) => (one as CSSAnimation).animationName === "ml-sweep");
    const uncover = (side: number) => {
      if (opened) return;
      opened = true;
      window.clearTimeout(invite);
      element.style.setProperty("--ml-side", String(side));
      // Set here as well as by React, so the animations exist for the very next line that holds them.
      element.dataset.opening = "true";
      open();
    };
    const leave = (from = 0) => {
      sweeps().forEach((one) => one.play());
      leaving = window.setTimeout(gone, SWEEP_MS * (1 - from));
    };
    const openAlone = () => {
      if (opened) return;
      uncover(1);
      leave();
    };
    const invite = window.setTimeout(openAlone, INVITE_MS);

    const onDown = (event: PointerEvent) => {
      if (opened || !event.isPrimary) return;
      window.clearTimeout(invite);
      held = { id: event.pointerId, x: event.clientX, side: 0 };
      element.setPointerCapture?.(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      element.style.setProperty("--ml-lean", `${((event.clientX / window.innerWidth) * 2 - 1) * LEAN}deg`);
      if (!held || held.id !== event.pointerId) return;
      const moved = event.clientX - held.x;
      if (!held.side) {
        if (Math.abs(moved) < SLIDE_AFTER) return;
        held.side = Math.sign(moved);
        uncover(held.side);
      }
      const at = openedBy(moved * held.side, window.innerWidth) * SWEEP_MS;
      sweeps().forEach((one) => {
        one.pause();
        one.currentTime = at;
      });
    };
    const onUp = (event: PointerEvent) => {
      if (!held || held.id !== event.pointerId) return;
      const { x, side } = held;
      held = null;
      if (side) leave(openedBy((event.clientX - x) * side, window.innerWidth));
      else openAlone();
    };

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", onUp);
    element.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", openAlone);
    window.addEventListener("wheel", openAlone, { passive: true });
    return () => {
      window.clearTimeout(invite);
      window.clearTimeout(leaving);
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onUp);
      element.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", openAlone);
      window.removeEventListener("wheel", openAlone);
    };
  }, [root, active, open, gone]);
}
