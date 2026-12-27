"use client";

import { useSyncExternalStore } from "react";

/** Browser subscriptions with server-safe defaults. Adapted from the real-estate project. */
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeVisibility(notify: () => void): () => void {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
}

export const useDocumentHidden = (): boolean =>
  useSyncExternalStore(subscribeVisibility, () => document.hidden, () => false);

function subscribeReducedMotion(notify: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

export const useReducedMotion = (): boolean =>
  useSyncExternalStore(subscribeReducedMotion, () => window.matchMedia(REDUCED_MOTION).matches, () => false);
