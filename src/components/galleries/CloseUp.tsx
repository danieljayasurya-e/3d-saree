"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Image from "next/image";
import type { Look } from "@/content/looks";
import { setScrollLocked } from "@/lib/scroll";

export interface Opened {
  readonly look: Look;
  /** Where the photo was pressed, so it can grow from there. */
  readonly from?: DOMRect;
}

const GROW_MS = 620;
const SHRINK_RATE = -1.9;

/** One photo, as large as the screen allows. It grows out of the gallery and goes back into it. */
export function CloseUp({ opened: { look, from }, onClosed }: { opened: Opened; onClosed: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const figure = useRef<HTMLElement>(null);
  /** A press that began outside, such as the end of a drag, does not count. */
  const pressed = useRef(false);
  const flight = useRef<Animation | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
    setScrollLocked(true);
    const picture = figure.current?.firstElementChild;
    if (from && picture?.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const box = picture.getBoundingClientRect();
      const x = from.left + from.width / 2 - box.left - box.width / 2;
      const y = from.top + from.height / 2 - box.top - box.height / 2;
      flight.current = picture.animate(
        [{ transform: `translate(${x}px, ${y}px) scale(${from.height / box.height})` }, { transform: "none" }],
        { duration: GROW_MS, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" },
      );
    }
    return () => setScrollLocked(false);
  }, [from]);

  const close = () => {
    const shut = () => dialog.current?.close();
    if (!flight.current) return shut();
    dialog.current!.dataset.leaving = "";
    flight.current.updatePlaybackRate(SHRINK_RATE);
    flight.current.play();
    flight.current.finished.then(shut, shut);
  };

  return (
    <dialog
      ref={dialog}
      className="closeup"
      aria-label={look.caption}
      onClose={onClosed}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onPointerDown={() => (pressed.current = true)}
      onClick={(event) => pressed.current && !(event.target as Element).closest("img, button") && close()}
    >
      <figure ref={figure} style={{ "--ratio": 1600 / look.height } as CSSProperties}>
        <Image src={`/media/looks/${look.file}.jpg`} alt={look.alt} width={1600} height={look.height} quality={90} sizes={`min(92vw, ${Math.round((84 * 1600) / look.height)}svh)`} />
        <figcaption>
          {look.caption}
          <button type="button" onClick={close}>
            Close
          </button>
        </figcaption>
      </figure>
    </dialog>
  );
}
