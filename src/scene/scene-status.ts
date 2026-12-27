import { useSyncExternalStore } from "react";

/** "drawing" means the 3D code has arrived and the first frames are being prepared. */
export type SceneStatus = "loading" | "drawing" | "ready" | "failed";

let status: SceneStatus = "loading";
const listeners = new Set<() => void>();

export function setSceneStatus(next: SceneStatus): void {
  if (next === status) return;
  status = next;
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export const useSceneStatus = (): SceneStatus =>
  useSyncExternalStore(subscribe, () => status, () => "loading");
