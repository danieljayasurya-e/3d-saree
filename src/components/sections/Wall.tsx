"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Image from "next/image";
import { CloseUp, type Opened } from "@/components/galleries/CloseUp";
import { damp, progressOf, useFrames, wrap } from "@/components/galleries/motion";
import { StillRow } from "@/components/galleries/StillRow";
import { tileCentre, wallPlan } from "@/components/galleries/wall-layout";
import "@/components/galleries/galleries.css";
import { Scene } from "@/components/Scene";
import { wall } from "@/content/looks";

const DRAG_AFTER = 8;
/** How quickly a throw slows down. */
const FRICTION = 2.1;
const STEPS: Record<string, readonly [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

interface Grip {
  readonly pointer: number;
  readonly startX: number;
  readonly startY: number;
  readonly x: number;
  readonly y: number;
  readonly time: number;
}

/** An endless wall of photos, seen from inside its curve. */
export function Wall({ live }: { live: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const room = useRef<HTMLUListElement>(null);
  const grip = useRef<Grip | null>(null);
  const dragged = useRef(false);
  /** Where the wall has been pushed, how fast it still moves, and a place it has been asked to go to. */
  const push = useRef({ x: 0, y: 0, vx: -520, vy: 160, goal: null as readonly [number, number] | null });
  const [opened, setOpened] = useState<Opened | null>(null);

  const fromScroll = () => (progressOf(scene.current!) - 0.5) * window.innerHeight * -0.9;

  useFrames(scene, (seconds) => {
    const list = room.current;
    if (!list) return;
    const { clientWidth: width, clientHeight: height } = list;
    const plan = wallPlan(width, height);
    const state = push.current;
    if (state.goal) {
      state.x = damp(state.x, state.goal[0], 6, seconds);
      state.y = damp(state.y, state.goal[1], 6, seconds);
    } else if (!grip.current) {
      state.x += state.vx * seconds;
      state.y += state.vy * seconds;
      const slowed = Math.exp(-FRICTION * seconds);
      state.vx *= slowed;
      state.vy *= slowed;
    }
    const scrolled = fromScroll();
    (Array.from(list.children) as HTMLElement[]).forEach((tile, i) => {
      const [cx, cy] = tileCentre(i, plan);
      const x = wrap(cx + state.x, plan.band.x);
      const y = wrap(cy + state.y + scrolled, plan.band.y);
      const [nx, ny] = [x / width, y / height];
      tile.style.width = `${plan.tile.width}px`;
      tile.style.height = `${plan.tile.height}px`;
      tile.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${((nx * nx + ny * ny) * 260).toFixed(1)}px) rotateY(${(-nx * 26).toFixed(2)}deg) rotateX(${(ny * 18).toFixed(2)}deg)`;
    });
    list.dataset.ready = "";
  });

  const onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return;
    dragged.current = false;
    grip.current = { pointer: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, time: event.timeStamp };
    Object.assign(push.current, { vx: 0, vy: 0, goal: null });
  };
  const onPointerMove = (event: PointerEvent<HTMLUListElement>) => {
    const held = grip.current;
    if (!held || held.pointer !== event.pointerId) return;
    // The button was let go somewhere else.
    if (event.pointerType === "mouse" && event.buttons === 0) {
      grip.current = null;
      return;
    }
    if (!dragged.current && Math.hypot(event.clientX - held.startX, event.clientY - held.startY) < DRAG_AFTER) return;
    if (!dragged.current) event.currentTarget.setPointerCapture(event.pointerId);
    dragged.current = true;
    const state = push.current;
    // A finger only moves the wall sideways: up and down belong to the page.
    const [dx, dy] = [event.clientX - held.x, event.pointerType === "touch" ? 0 : event.clientY - held.y];
    const seconds = Math.max(0.004, (event.timeStamp - held.time) / 1000);
    Object.assign(state, { x: state.x + dx, y: state.y + dy, vx: state.vx * 0.6 + (dx / seconds) * 0.4, vy: state.vy * 0.6 + (dy / seconds) * 0.4 });
    grip.current = { ...held, x: event.clientX, y: event.clientY, time: event.timeStamp };
  };
  const letGo = (event: PointerEvent) => {
    const held = grip.current;
    grip.current = null;
    // Held still before letting go: it stays where it was put.
    if (held && event.timeStamp - held.time > 90) Object.assign(push.current, { vx: 0, vy: 0 });
  };
  /** Brings a tile to the middle for someone moving with the keyboard. */
  const show = (index: number) => {
    const { clientWidth, clientHeight } = room.current!;
    const plan = wallPlan(clientWidth, clientHeight);
    const [cx, cy] = tileCentre(index, plan);
    const { x, y } = push.current;
    push.current.goal = [x - wrap(cx + x, plan.band.x), y - wrap(cy + y + fromScroll(), plan.band.y)];
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const { tile } = wallPlan(room.current!.clientWidth, room.current!.clientHeight);
    const { x, y, goal } = push.current;
    const [fromX, fromY] = goal ?? [x, y];
    push.current.goal = [fromX + step[0] * tile.width, fromY + step[1] * tile.height * 0.5];
  };

  return (
    <Scene
      ref={scene}
      scene="wall"
      label={wall.heading}
      front={
        <div className="wall">
          <div className="wall-title">
            <h2>{live ? wall.heading : wall.stillHeading}</h2>
            {live ? (
              <>
                <p className="for-mouse">{wall.hint}</p>
                <p className="for-touch">{wall.hintTouch}</p>
              </>
            ) : (
              <p>{wall.stillHint}</p>
            )}
          </div>
          {live ? (
            <ul ref={room} className="wall-room" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={letGo} onPointerCancel={letGo} onKeyDown={onKeyDown}>
              {wall.looks.map((look, i) => (
                <li key={look.file}>
                  <button
                    type="button"
                    onFocus={(event) => event.currentTarget.matches(":focus-visible") && show(i)}
                    onClick={(event) => (event.detail === 0 || !dragged.current) && setOpened({ look, from: event.currentTarget.getBoundingClientRect() })}
                  >
                    <Image src={`/media/looks/${look.file}.jpg`} alt={look.alt} fill draggable={false} quality={90} sizes="max(28vw, 42svh)" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <StillRow looks={wall.looks} label={wall.stillHeading} onOpen={setOpened} />
          )}
          {opened && <CloseUp opened={opened} onClosed={() => setOpened(null)} />}
        </div>
      }
    />
  );
}
