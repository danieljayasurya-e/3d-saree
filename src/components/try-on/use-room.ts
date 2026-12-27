"use client";

import { useCallback, useRef, useState, type PointerEvent } from "react";
import { threads } from "@/content/site";
import { chosenDye, dyeNext, dyeSilk } from "@/lib/colourway";
import { withThread, type Part } from "@/lib/mix";
import type { Hand } from "./DressRoom";
import { frameFigure, isOnHer, type Frame } from "./frame";
import { drag, NOTCHES, release, restingWheel, ringAt, RINGS, threadAt, threadAtNotch, turnTo, type Wheel } from "./wheel";

const START: Hand = { x: 0.2, y: 0.2, present: false, magnify: false, lamp: false, over: null };
/** Movement in pixels before a press becomes a turn. */
const DRAG_AFTER = 6;
const TICK_MS = 7;

interface Grip {
  readonly pointer: number;
  readonly part: Part | null;
  readonly x: number;
  readonly y: number;
  readonly time: number;
  readonly turning: boolean;
}

export const middleOf = (part: Part) => (RINGS[part][0] + RINGS[part][1]) / 2;
const shortest = (angle: number) => angle - Math.PI * 2 * Math.round(angle / (Math.PI * 2));

/** Where new dye enters the saree: the shoulder beside the notches. */
export function dyeEntry(box: DOMRect, frame: Frame): readonly [number, number] {
  const { x, y, radius } = frame.wheel;
  return [(box.left + x + radius * 0.25) / window.innerWidth, (box.top + y + radius * 0.25) / window.innerHeight];
}

/** Everything a hand can do in the room: turn a ring, press a skein, press her, move the light. */
export function useRoom(centre: number, ready: boolean) {
  const room = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLSpanElement>(null);
  const hand = useRef<Hand>(START);
  const [first] = useState(() => restingWheel(chosenDye().mix.picks, NOTCHES));
  const wheel = useRef<Wheel>(first);
  const grip = useRef<Grip | null>(null);
  const [turning, setTurning] = useState(false);

  /** Turns a ring to a thread the long way round, for show. */
  const whirl = (part: Part, index: number, turns: number) => {
    wheel.current = { ...wheel.current, [part]: turnTo(part, wheel.current[part], index, turns) };
  };
  const turn = useCallback((next: (wheel: Wheel) => Wheel) => (wheel.current = next(wheel.current)), []);
  const adjust = (change: Partial<Hand>) => {
    hand.current = { ...hand.current, ...change };
  };

  const look = (event: PointerEvent) => {
    const box = room.current!.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    const frame = frameFigure(box.width, box.height, centre);
    const [dx, dy] = [x - frame.wheel.x, y - frame.wheel.y];
    const onHer = isOnHer(frame, x, y);
    return { box, frame, x, y, dx, dy, onHer, angle: Math.atan2(dy, dx), part: onHer ? undefined : ringAt(Math.hypot(dx, dy) / frame.wheel.radius) };
  };
  const pick = (part: Part, index: number, box: DOMRect, frame: Frame) => {
    const { mix } = chosenDye();
    if (mix.picks[part] === index) return false;
    dyeSilk(withThread(mix, part, index), dyeEntry(box, frame));
    return true;
  };
  const showTag = (text: string, x = 0, y = 0) => {
    const label = tag.current;
    if (!label) return;
    label.toggleAttribute("data-shown", text !== "");
    if (text) {
      label.textContent = text;
      label.style.transform = `translate(${x}px, ${y}px)`;
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const { part, x, y, box } = look(event);
    hand.current = { ...hand.current, x: x / box.width, y: y / box.height, present: true };
    if (!ready || hand.current.magnify || !event.isPrimary) return;
    grip.current = { pointer: event.pointerId, part: part ?? null, x: event.clientX, y: event.clientY, time: event.timeStamp, turning: false };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const at = look(event);
    const { x, y, box, frame, part } = at;
    const over = ready && part && !hand.current.magnify ? { part, index: threadAt(part, wheel.current[part], at.angle) } : null;
    hand.current = { ...hand.current, x: x / box.width, y: y / box.height, present: true, over: event.pointerType === "mouse" ? over : null };
    room.current!.dataset.over = over ? "ring" : at.onHer ? "her" : "";
    // The button was let go somewhere else.
    if (event.pointerType === "mouse" && event.buttons === 0 && !grip.current?.turning) grip.current = null;
    const held = grip.current;
    if (!held || held.pointer !== event.pointerId) {
      showTag(over && event.pointerType === "mouse" ? threads[over.part][over.index].name : "", x, y);
      return;
    }
    if (!held.part || (!held.turning && Math.hypot(event.clientX - held.x, event.pointerType === "touch" ? 0 : event.clientY - held.y) < DRAG_AFTER)) return;

    const ring = wheel.current[held.part];
    const [fromX, fromY] = [held.x - box.left - frame.wheel.x, held.y - box.top - frame.wheel.y];
    // A mouse turns the ring like a real wheel. A finger only moves sideways here, because up and down scroll the page.
    const by =
      event.pointerType === "mouse"
        ? shortest(at.angle - Math.atan2(fromY, fromX))
        : ((event.clientX - held.x) / (middleOf(held.part) * frame.wheel.radius)) * (fromY > 0 ? -1 : 1) * 1.4;
    const turned = drag(ring, by, (event.timeStamp - held.time) / 1000);
    wheel.current = { ...wheel.current, [held.part]: turned };
    if (!held.turning) {
      room.current!.setPointerCapture(event.pointerId);
      setTurning(true);
      showTag("");
    }
    grip.current = { ...held, x: event.clientX, y: event.clientY, time: event.timeStamp, turning: true };
    const changed = pick(held.part, threadAtNotch(held.part, turned), box, frame);
    if (changed && event.pointerType === "touch") navigator.vibrate?.(TICK_MS);
  };

  const letGo = (event: PointerEvent<HTMLDivElement>, pressed: boolean) => {
    const held = grip.current;
    if (!held || held.pointer !== event.pointerId) return;
    grip.current = null;
    if (event.pointerType !== "mouse") hand.current = { ...hand.current, present: false };
    const { box, frame, angle, onHer } = look(event);
    if (held.part && held.turning) {
      const { ring, index } = release(held.part, wheel.current[held.part]);
      wheel.current = { ...wheel.current, [held.part]: ring };
      pick(held.part, index, box, frame);
      setTurning(false);
    } else if (held.part && pressed) {
      const index = threadAt(held.part, wheel.current[held.part], angle);
      wheel.current = { ...wheel.current, [held.part]: turnTo(held.part, wheel.current[held.part], index) };
      pick(held.part, index, box, frame);
    } else if (onHer && pressed) dyeNext([event.clientX / window.innerWidth, event.clientY / window.innerHeight]);
  };

  const onPointerLeave = () => {
    hand.current = { ...hand.current, present: false, over: null };
    showTag("");
  };

  return {
    room,
    tag,
    hand,
    turn,
    turning,
    whirl,
    adjust,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (event: PointerEvent<HTMLDivElement>) => letGo(event, true),
      onPointerCancel: (event: PointerEvent<HTMLDivElement>) => letGo(event, false),
      onPointerLeave,
    },
  };
}
