import { StrictMode } from "react";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { findMix } from "@/lib/mix";
import { FoldedSaree, type Flight } from "./FoldedSaree";

const flight: Flight = { mix: findMix("peacock.magenta.gold")!, x: 300, y: 300 };
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const PATIENT = { timeout: 9000 };
const stage = () => document.querySelector(".fold-stage");
const grip = () => document.querySelector(".fold-grip")!;

let bagButton: HTMLButtonElement;
beforeEach(() => {
  // jsdom cannot draw; the saree must still reach the bag.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  bagButton = document.createElement("button");
  bagButton.className = "bag-open";
  document.body.append(bagButton);
});
afterEach(() => {
  bagButton.remove();
  vi.restoreAllMocks();
});

test("goes into the bag by itself, once", async () => {
  const onLanded = vi.fn();
  render(<FoldedSaree flight={flight} onLanded={onLanded} />);
  expect(document.documentElement.dataset.bagging).toBe("true");
  await waitFor(() => expect(onLanded).toHaveBeenCalledTimes(1), PATIENT);
  await pause(600);
  expect(onLanded).toHaveBeenCalledTimes(1);
}, 12_000);

test.each([
  ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
  ["Enter", () => fireEvent.keyDown(window, { key: "Enter" })],
  ["a press elsewhere", () => fireEvent.pointerDown(document.body)],
])("%s sends it at once, and a second time ends it", async (_, send) => {
  const onLanded = vi.fn();
  render(<FoldedSaree flight={flight} onLanded={onLanded} />);
  send();
  expect(onLanded).not.toHaveBeenCalled();
  send();
  expect(onLanded).toHaveBeenCalledTimes(1);
  send();
  await pause(300);
  expect(onLanded).toHaveBeenCalledTimes(1);
});

test("a held key does not skip the animation", () => {
  const onLanded = vi.fn();
  render(<FoldedSaree flight={flight} onLanded={onLanded} />);
  fireEvent.keyDown(window, { key: "Enter", repeat: true });
  fireEvent.keyDown(window, { key: "Enter", repeat: true });
  expect(onLanded).not.toHaveBeenCalled();
});

test("waits for as long as it is held", async () => {
  const onLanded = vi.fn();
  render(<FoldedSaree flight={flight} onLanded={onLanded} />);
  fireEvent.pointerDown(grip(), { pointerId: 1, button: 0, clientX: 300, clientY: 300 });
  await pause(3600);
  expect(onLanded).not.toHaveBeenCalled();
  fireEvent.pointerUp(grip(), { pointerId: 1, clientX: 300, clientY: 300 });
  await waitFor(() => expect(onLanded).toHaveBeenCalledTimes(1), PATIENT);
}, 14_000);

test("lands straight away when the page is hidden", () => {
  const onLanded = vi.fn();
  render(<FoldedSaree flight={flight} onLanded={onLanded} />);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  fireEvent(document, new Event("visibilitychange"));
  expect(onLanded).toHaveBeenCalledTimes(1);
});

test("still adds the saree, once, when there is no bag button to fly to", async () => {
  bagButton.remove();
  const onLanded = vi.fn();
  render(
    <StrictMode>
      <FoldedSaree flight={flight} onLanded={onLanded} />
    </StrictMode>,
  );
  await waitFor(() => expect(onLanded).toHaveBeenCalledTimes(1));
  await pause(50);
  expect(onLanded).toHaveBeenCalledTimes(1);
});

test("leaves nothing behind and stays quiet after it is taken away", async () => {
  const onLanded = vi.fn();
  const { unmount } = render(<FoldedSaree flight={flight} onLanded={onLanded} />);
  fireEvent.keyDown(window, { key: "Escape" });
  unmount();
  expect(stage()).toBeNull();
  expect(document.documentElement.dataset.bagging).toBeUndefined();
  fireEvent.keyDown(window, { key: "Escape" });
  await pause(1200);
  expect(onLanded).not.toHaveBeenCalled();
});

test("pressing the busy Add button again leaves the flight alone", () => {
  const add = document.body.appendChild(document.createElement("button"));
  add.setAttribute("aria-disabled", "true");
  const onLanded = vi.fn();
  render(<FoldedSaree flight={flight} onLanded={onLanded} />);
  for (let i = 0; i < 4; i += 1) {
    fireEvent.pointerDown(add);
    fireEvent.keyDown(add, { key: "Enter" });
  }
  expect(onLanded).not.toHaveBeenCalled();
  add.remove();
});
