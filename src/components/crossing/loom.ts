import { BANDS, complete, coverage, newField, stroke, swing, unravel, type Place, type SilkField } from "./silk-field";

export type Stage = "weaving" | "finishing" | "finished" | "unravelling";

export interface Shuttle extends Place {
  /** Which way it is heading, from -1 to 1. */
  readonly lean: number;
  readonly shown: number;
}

export interface LoomView {
  readonly field: SilkField;
  readonly stage: Stage;
  readonly shuttle: Shuttle;
  /** 0 = held on the loom, 1 = hanging free as finished silk. */
  readonly free: number;
}

export interface Loom {
  /** The visitor's hand, or null once it has gone. */
  hand(at: Place | null): void;
  /** Sends the shuttle through the emptiest part of the loom. */
  throwShuttle(): void;
  /** Draws the weft back out, ready to weave again. */
  restart(): void;
  advance(seconds: number, aspect: number): LoomView;
}

interface Flight {
  readonly v: number;
  readonly way: 1 | -1;
  readonly progress: number;
}

const THROW_SECONDS = 0.72;
/** It starts and ends out of sight. */
const [OUTSIDE, SPAN] = [-0.16, 1.32];
const FINISH_SECONDS = 1.1;
const UNRAVEL_SECONDS = 1.2;
/** Enough cloth to call it done; the rest closes by itself. */
const ENOUGH = 0.8;
const FOLLOW = 20;

const damp = (value: number, goal: number, speed: number, seconds: number) => goal + (value - goal) * Math.exp(-speed * seconds);
const ease = (t: number) => t * t * (3 - 2 * t);
const placeOf = ({ v, way, progress }: Flight): Place => ({ u: way > 0 ? OUTSIDE + SPAN * ease(progress) : 1 - OUTSIDE - SPAN * ease(progress), v: v + Math.sin(progress * Math.PI) * 0.02 });

export function createLoom(onStage: (stage: Stage) => void): Loom {
  const field = newField();
  let stage: Stage = "weaving";
  let progress = 0;
  let flight: Flight | null = null;
  let way: Flight["way"] = 1;
  let wanted: Place | null = null;
  let held: Place | null = null;
  let shuttle: Shuttle = { u: OUTSIDE, v: 0.2, lean: 1, shown: 0 };
  let free = 0;
  /** A throw asked for while the last cloth was still being drawn out. */
  let waiting = false;
  let aspect = 1.5;

  const enter = (next: Stage) => {
    stage = next;
    progress = 0;
    onStage(next);
  };

  /** Finishes a throw at once, so quick presses each weave their own row. */
  const land = () => {
    if (!flight) return;
    stroke(field, placeOf(flight), placeOf({ ...flight, progress: 1 }), aspect, THROW_SECONDS);
    flight = null;
  };

  const flyOn = (seconds: number) => {
    if (!flight) return;
    const next = { ...flight, progress: Math.min(1, flight.progress + seconds / THROW_SECONDS) };
    const at = placeOf(next);
    stroke(field, placeOf(flight), at, aspect, seconds);
    shuttle = { ...at, lean: next.way, shown: 1 };
    flight = next.progress === 1 ? null : next;
  };

  const follow = (seconds: number) => {
    if (!wanted) {
      held = null;
      return;
    }
    const from = held ?? wanted;
    const to = { u: damp(from.u, wanted.u, FOLLOW, seconds), v: damp(from.v, wanted.v, FOLLOW, seconds) };
    // Finished silk only sways; it is not woven twice.
    stroke(field, from, to, aspect, seconds);
    held = to;
    if (flight) return;
    const heading = Math.max(-1, Math.min(1, ((to.u - from.u) / seconds) * 3));
    shuttle = { ...to, lean: damp(shuttle.lean, Math.abs(heading) > 0.1 ? Math.sign(heading) : shuttle.lean, 9, seconds), shown: damp(shuttle.shown, 1, 12, seconds) };
  };

  const throwShuttle = () => {
    waiting = stage === "unravelling";
    if (stage !== "weaving") return;
    land();
    const done = coverage(field);
    flight = { v: (done.indexOf(Math.min(...done)) + 0.5) / BANDS, way, progress: 0 };
    way = way === 1 ? -1 : 1;
  };

  return {
    throwShuttle,
    hand(at) {
      wanted = at;
    },
    restart() {
      if (stage === "finished" || stage === "finishing") enter("unravelling");
    },
    advance(seconds, shape) {
      aspect = shape;
      if (seconds > 0) {
        flyOn(seconds);
        follow(seconds);
        if (!flight && !wanted) shuttle = { ...shuttle, shown: damp(shuttle.shown, 0, 6, seconds) };
        swing(field, seconds);
      }
      if (stage === "finishing" || stage === "unravelling") {
        progress = Math.min(1, progress + seconds / (stage === "finishing" ? FINISH_SECONDS : UNRAVEL_SECONDS));
        if (stage === "finishing") complete(field, shuttle, aspect, progress);
        else unravel(field, progress);
        if (progress === 1) {
          enter(stage === "finishing" ? "finished" : "weaving");
          if (waiting) throwShuttle();
        }
      } else if (stage === "weaving" && coverage(field).reduce((sum, share) => sum + share, 0) / BANDS > ENOUGH) {
        land();
        enter("finishing");
      }
      free = damp(free, stage === "finished" ? 1 : 0, stage === "finished" ? 1.6 : 5, seconds);
      return { field, stage, shuttle, free };
    },
  };
}
