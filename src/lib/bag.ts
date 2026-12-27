import { useSyncExternalStore } from "react";
import { findMix } from "./mix";

export interface BagLine {
  /** The id of a mix from mix.ts. */
  readonly id: string;
  readonly quantity: number;
}

export const MAX_EACH = 9;
const STORAGE_KEY = "mayil-bag";
const EMPTY: readonly BagLine[] = [];

const clamp = (quantity: number) => Math.min(MAX_EACH, Math.max(0, Math.floor(quantity)));

export function withQuantity(lines: readonly BagLine[], id: string, quantity: number): readonly BagLine[] {
  const wanted = clamp(quantity);
  if (wanted === 0) return lines.filter((line) => line.id !== id);
  if (!lines.some((line) => line.id === id)) return [...lines, { id, quantity: wanted }];
  return lines.map((line) => (line.id === id ? { id, quantity: wanted } : line));
}

export const quantityOf = (lines: readonly BagLine[], id: string) => lines.find((line) => line.id === id)?.quantity ?? 0;
export const countItems = (lines: readonly BagLine[]) => lines.reduce((sum, line) => sum + line.quantity, 0);
/** Prices always come from the catalogue, never from what was saved in the browser. */
export const subtotal = (lines: readonly BagLine[]) => lines.reduce((sum, line) => sum + (findMix(line.id)?.price ?? 0) * line.quantity, 0);

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export const formatPrice = (amount: number) => rupees.format(amount);

/** Saved bags can be old or tampered with, so anything unexpected is dropped. */
export function parseBag(saved: string | null): readonly BagLine[] {
  if (!saved) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return EMPTY;
    return parsed.reduce<readonly BagLine[]>((lines, entry: { id?: unknown; quantity?: unknown } | null) => {
      const mix = findMix(entry?.id);
      const quantity = entry?.quantity;
      return mix && typeof quantity === "number" && Number.isFinite(quantity) ? withQuantity(lines, mix.id, quantity) : lines;
    }, EMPTY);
  } catch {
    return EMPTY;
  }
}

let lines: readonly BagLine[] | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function read(): readonly BagLine[] {
  if (lines) return lines;
  try {
    lines = parseBag(localStorage.getItem(STORAGE_KEY));
  } catch {
    // Storage can be blocked; the bag then lasts for this visit only.
    lines = EMPTY;
  }
  return lines;
}

export function setQuantity(id: string, quantity: number): void {
  lines = withQuantity(read(), id, quantity);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // As above: keep going without saving.
  }
  notify();
}

export const addToBag = (id: string) => setQuantity(id, quantityOf(read(), id) + 1);

function subscribe(listener: () => void): () => void {
  // Keeps two open tabs in step.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    lines = parseBag(event.newValue);
    notify();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const useBag = () => useSyncExternalStore(subscribe, read, () => EMPTY);
