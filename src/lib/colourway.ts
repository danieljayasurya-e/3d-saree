import { useSyncExternalStore } from "react";
import { presets, type Mix } from "./mix";

export interface DyeChoice {
  readonly mix: Mix;
  /** Where the dye lands, as a fraction of the screen from its top left. */
  readonly at: readonly [number, number];
}

const FIRST: DyeChoice = { mix: presets[0], at: [0.5, 0.5] };
let choice = FIRST;
const listeners = new Set<() => void>();

/** Read every frame by the cloth, so choosing a colour never re-renders the scene. */
export const chosenDye = (): DyeChoice => choice;

export function dyeSilk(mix: Mix, at: DyeChoice["at"]): void {
  if (mix === choice.mix) return;
  choice = { mix, at };
  listeners.forEach((notify) => notify());
}

/** Moves on to the next colourway from the top of the page. */
export const dyeNext = (at: DyeChoice["at"]): void => dyeSilk(presets[(presets.indexOf(choice.mix) + 1) % presets.length], at);

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export const useMix = (): Mix => useSyncExternalStore(subscribe, () => choice.mix, () => FIRST.mix);

/** One dye soaking into another. */
export interface DyeBath extends DyeChoice {
  readonly from: Mix;
  /** 0 = just touched the cloth, 1 = soaked through. */
  readonly spread: number;
}

export const settledBath = (mix: Mix): DyeBath => ({ mix, from: mix, at: FIRST.at, spread: 1 });

const SOAK_SECONDS = 2.1;
/** A newer choice hurries the current dye along instead of cutting it off. */
const HURRY = 6;

export function soak(bath: DyeBath, wanted: DyeChoice, seconds: number): DyeBath {
  const waiting = wanted.mix !== bath.mix;
  if (bath.spread >= 1) return waiting ? { ...wanted, from: bath.mix, spread: 0 } : bath;
  return { ...bath, spread: Math.min(1, bath.spread + (seconds / SOAK_SECONDS) * (waiting ? HURRY : 1)) };
}
