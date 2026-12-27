"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { FoldedSaree, type Flight } from "@/components/bag/FoldedSaree";
import { SceneBoundary } from "@/components/galleries/SceneBoundary";
import { useNear } from "@/components/galleries/use-near";
import { Scene } from "@/components/Scene";
import { frameFigure } from "@/components/try-on/frame";
import { Strands, type StrandsHandle } from "@/components/try-on/Strands";
import { ThreadLine } from "@/components/try-on/ThreadLine";
import { dyeEntry, useRoom } from "@/components/try-on/use-room";
import { tryOn } from "@/content/site";
import { addToBag, formatPrice, MAX_EACH, quantityOf, useBag } from "@/lib/bag";
import { chosenDye, dyeSilk, useMix } from "@/lib/colourway";
import { PARTS, surprise, withThread, type Part } from "@/lib/mix";
import { useScrap } from "@/lib/scrap";

const DressRoom = dynamic(() => import("@/components/try-on/DressRoom"), { ssr: false });

const NUDGE: Record<string, readonly [number, number]> = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] };
const within = (value: number) => Math.min(1, Math.max(0, value));

const WIDE = "(min-width: 768px)";
const useWide = () =>
  useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );

/** Space above the folding cloth, so it never starts under the header. */
const FOLD_ROOM = 210;
/** Milliseconds between the rings of a surprise, so each new thread is seen soaking in. */
const SURPRISE_BEAT = 420;

/** `webgl` is separate from `live`: with reduced motion the colours still change, just without the movement. */
export function TryOn({ live, webgl }: { live: boolean; webgl: boolean }) {
  const strands = useRef<StrandsHandle>(null);
  const timers = useRef<readonly number[]>([]);
  const centre = useWide() ? 0.31 : 0.5;
  const [ready, setReady] = useState(false);
  const arrive = useCallback(() => setReady(true), []);
  const [lost, setLost] = useState(false);
  const drawn = webgl && !lost;
  const { room, tag, hand, turn, turning, handlers, whirl, adjust } = useRoom(centre, ready);
  const { near, onScreen, built } = useNear(room, drawn, true);
  const [magnify, setMagnify] = useState(false);
  const [lamp, setLamp] = useState(false);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [said, setSaid] = useState("");
  const mix = useMix();
  const scrap = useScrap(mix);
  const inBag = quantityOf(useBag(), mix.id);
  const full = inBag >= MAX_EACH;

  const previous = useRef(mix);
  useEffect(() => {
    PARTS.filter((part) => mix.picks[part] !== previous.current.picks[part]).forEach((part) => strands.current?.pluck(part));
    previous.current = mix;
  }, [mix]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const entry = () => {
    const box = room.current!.getBoundingClientRect();
    return dyeEntry(box, frameFigure(box.width, box.height, centre));
  };
  const pick = (part: Part, index: number) => dyeSilk(withThread(chosenDye().mix, part, index), entry());
  const surpriseMe = () => {
    const next = surprise(mix, Math.random);
    timers.current.forEach(clearTimeout);
    let left = mix.id;
    if (!live) dyeSilk(next, entry());
    else {
      timers.current = PARTS.map((part, i) => {
        whirl(part, next.picks[part], i % 2 ? -1 : 1);
        return window.setTimeout(() => {
          const now = chosenDye().mix;
          // A choice made by hand meanwhile wins, and the rings still to come turn back to it.
          if (now.id !== left) return whirl(part, now.picks[part], 0);
          pick(part, next.picks[part]);
          left = chosenDye().mix.id;
        }, 260 + i * SURPRISE_BEAT);
      });
    }
    setSaid(next.name);
  };
  const toggleLamp = () => {
    adjust({ lamp: !lamp });
    setLamp(!lamp);
  };
  const toggleLens = () => {
    adjust({ magnify: !magnify, over: null, ...(magnify ? {} : { x: centre + 0.03, y: 0.62 }) });
    setMagnify(!magnify);
  };
  /** The photograph takes over, with the plain controls beside it. */
  const lose = () => {
    setLost(true);
    setReady(false);
    setMagnify(false);
    setLamp(false);
    adjust({ magnify: false, lamp: false, over: null });
  };
  const nudge = (event: KeyboardEvent) => {
    const move = NUDGE[event.key];
    if (!magnify || !move) return;
    event.preventDefault();
    const { x, y } = hand.current;
    adjust({ x: within(x + move[0]), y: within(y + move[1]) });
  };
  const add = () => {
    if (flight) return;
    if (full) return setSaid(tryOn.full);
    const box = room.current?.getBoundingClientRect();
    if (live && box) setFlight({ mix, x: box.left + box.width * centre, y: Math.max(FOLD_ROOM, (Math.max(box.top, 0) + Math.min(box.bottom, window.innerHeight)) / 2) });
    else addToBag(mix.id);
    const added = `${mix.name} added to your bag.`;
    // The same words twice would not be read out again.
    setSaid((last) => (last === added ? `${added}\u00a0` : added));
  };
  const landed = () => {
    if (flight) addToBag(flight.mix.id);
    setFlight(null);
  };

  return (
    <Scene
      scene="tryon"
      id="try-on"
      label={tryOn.heading}
      front={
        <div className="tryon" data-lamp={lamp || undefined} data-ready={ready || undefined}>
          <Strands ref={strands} room={room} centre={centre} ready={ready} mix={mix} live={live} />
          <div className="tryon-panel">
            <h2>{tryOn.heading}</h2>
            <p className="tryon-how">{drawn ? tryOn.body : tryOn.bodyStill}</p>
            {!drawn && scrap && <div className="tryon-scrap" role="img" aria-label={mix.name} style={{ backgroundImage: `url("${scrap}")` }} />}
            <div className="tryon-choice">
              {PARTS.map((part) => (
                <ThreadLine key={part} part={part} mix={mix} onPick={pick} onTouch={(touched) => strands.current?.pluck(touched)} />
              ))}
            </div>
            <div className="tryon-buy">
              <button type="button" className="button" onClick={add} aria-disabled={flight !== null || full}>
                {full ? `${MAX_EACH} in your bag` : inBag > 0 ? "Add another" : "Add to bag"}
              </button>
              <p>{formatPrice(mix.price)}</p>
            </div>
            <div className="tryon-tools">
              <button type="button" onClick={surpriseMe}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 7h3.5c5 0 5.5 10 10.5 10H21M3 17h3.5c1.8 0 3-1.3 3.9-3M21 7h-4c-1.8 0-3 1.3-3.9 3M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5" />
                </svg>
                Surprise me
              </button>
              {ready && (
                <>
                  <button type="button" aria-pressed={lamp} onClick={toggleLamp}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 3c2.3 2.6 3 4 3 5.3a3 3 0 0 1-6 0C9 7 9.7 5.6 12 3ZM3 13.5h18c-.6 4-4 6.5-9 6.5s-8.4-2.5-9-6.5Z" />
                    </svg>
                    Lamplight
                  </button>
                  <button type="button" aria-pressed={magnify} onClick={toggleLens} onKeyDown={nudge}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13ZM15.3 15.3 21 21" />
                    </svg>
                    Look closer
                  </button>
                </>
              )}
            </div>
            <p className="tryon-note">{tryOn.note}</p>
            <p role="status" className="sr-only">
              {said}
            </p>
          </div>
          {flight && <FoldedSaree flight={flight} onLanded={landed} />}
        </div>
      }
      back={
        <div ref={room} className="tryon-room" data-ready={ready || undefined} data-magnify={magnify || undefined} data-turning={turning || undefined} {...handlers}>
          <Image src="/media/bride-cut.avif" alt={tryOn.photoAlt} fill quality={90} sizes="max(26svh, 32vw)" />
          {drawn && near && (
            <div className="tryon-canvas" aria-hidden="true">
              <SceneBoundary onFail={lose}>
                <DressRoom hand={hand} turn={turn} centre={centre} animated={live} playing={onScreen} onBuilt={built} onReady={arrive} onLost={lose} />
              </SceneBoundary>
            </div>
          )}
          <span ref={tag} className="tryon-tag" aria-hidden="true" />
        </div>
      }
    />
  );
}
