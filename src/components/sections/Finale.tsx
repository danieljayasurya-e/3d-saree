"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import { Scene } from "@/components/Scene";
import { finale, site, weaves } from "@/content/site";
import { hanging } from "@/lib/hanging";
import "@/components/finale/finale.css";

/** Room between the tassels and the weave names, in pixels. */
const CLEAR = 18;
/** The canvas is taller than the window while a phone's address bar shows. */
const stageHeight = () => document.querySelector(".silk-stage")?.clientHeight || window.innerHeight;

/** The page ends on the saree's end piece, and this one the visitor can take hold of. */
export function Finale({ live }: { live: boolean }) {
  const names = useRef<HTMLFieldSetElement>(null);
  const mark = useRef<HTMLParagraphElement>(null);
  const [weave, setWeave] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    hanging.weave = weave;
  }, [weave, live]);

  useEffect(() => {
    if (!live) return;
    hanging.onPulled = () => setWeave((now) => (now + 1) % weaves.length);
    hanging.onCovered = (covered) => mark.current?.toggleAttribute("data-covered", covered);
    // The silk ends just above the names, whatever the screen.
    const measure = () => {
      if (names.current) hanging.foot = (names.current.offsetTop - CLEAR) / stageHeight();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(names.current!.parentElement!);
    return () => {
      observer.disconnect();
      hanging.onPulled = hanging.onCovered = null;
      hanging.weave = 0;
      hanging.hand = { x: 0, y: 0, present: false, down: false };
    };
  }, [live]);

  const reach = (event: PointerEvent, down: boolean) => {
    hanging.hand = {
      x: (event.clientX / window.innerWidth) * 2 - 1,
      y: 1 - (event.clientY / stageHeight()) * 2,
      present: true,
      down,
    };
  };
  const press = (event: PointerEvent<HTMLElement>) => {
    if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest("a, label")) return;
    // The silk stays in hand even when the hand leaves the footer.
    event.currentTarget.setPointerCapture(event.pointerId);
    reach(event, true);
    hanging.pressed = { x: hanging.hand.x, y: hanging.hand.y };
    setHeld(true);
  };
  const move = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    // The button was let go somewhere else.
    if (held && event.buttons === 0) setHeld(false);
    reach(event, hanging.hand.down && event.buttons > 0);
  };
  const letGo = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    hanging.hand = { ...hanging.hand, present: false, down: false };
    setHeld(false);
  };
  const hold = live && {
    onPointerDown: press,
    onPointerMove: move,
    onPointerUp: letGo,
    onPointerLeave: letGo,
    onPointerCancel: letGo,
  };

  return (
    <Scene
      scene="finale"
      label={`${site.name}, end of page`}
      back={
        live && (
          <p ref={mark} className="finale-mark brand-mark" lang="ta" aria-hidden="true">
            {site.mark}
          </p>
        )
      }
      front={
        <footer className="finale" data-held={held || undefined} {...hold}>
          {live ? (
            <>
              <fieldset ref={names} className="finale-weaves">
                <legend className="sr-only">{finale.legend}</legend>
                {weaves.map(({ id, name }, index) => (
                  <label key={id}>
                    <input type="radio" name="finale-weave" checked={index === weave} onChange={() => setWeave(index)} />
                    <span>{name}</span>
                  </label>
                ))}
              </fieldset>
              <p className="finale-hint">{finale.hint}</p>
            </>
          ) : (
            <Image className="finale-still" src="/media/pallu.webp" alt={finale.photoAlt} width={2400} height={1080} sizes="100vw" />
          )}
          <div className="footer-row">
            <p>
              <span className="brand-mark" lang="ta" aria-hidden="true">
                {site.mark}
              </span>{" "}
              {site.name}, handwoven silk sarees
            </p>
            <nav aria-label="Footer">
              <ul>
                {site.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </footer>
      }
    />
  );
}
