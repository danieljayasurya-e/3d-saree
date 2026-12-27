import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setSceneStatus } from "@/scene/scene-status";
import { media } from "../../../tests/setup";
import { COVER_MS, Loader, LONGEST_WAIT_MS, POSE_MS } from "./Loader";
import { INVITE_MS, openedBy, SWEEP_MS } from "./use-sweep";

const GONE_BY_MS = 7500;
const loader = () => screen.queryByRole("status", { name: "Loading" });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  setSceneStatus("loading");
});
afterEach(() => {
  vi.useRealTimers();
  media.reducedMotion = false;
});

test("lifts once when the scene is ready, then leaves the page", () => {
  const onLift = vi.fn();
  render(<Loader onLift={onLift} />);
  wait(2700);
  act(() => setSceneStatus("drawing"));
  expect(loader()).not.toHaveAttribute("data-lifting");
  act(() => setSceneStatus("ready"));
  wait(1);
  expect(loader()).toHaveAttribute("data-lifting");
  expect(onLift).not.toHaveBeenCalled();
  wait(COVER_MS);
  expect(loader()).toHaveAttribute("data-held");
  expect(onLift).not.toHaveBeenCalled();
  wait(INVITE_MS);
  expect(onLift).toHaveBeenCalledTimes(1);
  wait(GONE_BY_MS);
  expect(onLift).toHaveBeenCalledTimes(1);
  expect(loader()).not.toBeInTheDocument();
});

test("finishes opening the train before handing over a scene that is ready early", () => {
  render(<Loader onLift={vi.fn()} />);
  wait(800);
  act(() => setSceneStatus("ready"));
  wait(POSE_MS - 800 - 1);
  expect(loader()).not.toHaveAttribute("data-lifting");
  wait(1);
  expect(loader()).toHaveAttribute("data-lifting");
});

test("counts from the first frame, not from when the script arrived", () => {
  const alreadyPlayed = 2000;
  const getAnimations = () => [{ currentTime: alreadyPlayed }] as unknown as Animation[];
  Object.defineProperty(HTMLElement.prototype, "getAnimations", { value: getAnimations, configurable: true });
  try {
    render(<Loader onLift={vi.fn()} />);
    act(() => setSceneStatus("ready"));
    wait(POSE_MS - alreadyPlayed);
    expect(loader()).toHaveAttribute("data-lifting");
  } finally {
    Reflect.deleteProperty(HTMLElement.prototype, "getAnimations");
  }
});

test("never traps a visitor when the 3D scene hangs", () => {
  const onLift = vi.fn();
  render(<Loader onLift={onLift} />);
  wait(LONGEST_WAIT_MS - 1);
  expect(onLift).not.toHaveBeenCalled();
  wait(1);
  wait(COVER_MS);
  wait(INVITE_MS);
  expect(onLift).toHaveBeenCalledTimes(1);
  wait(GONE_BY_MS - LONGEST_WAIT_MS - COVER_MS - INVITE_MS);
  expect(loader()).not.toBeInTheDocument();
});

test("does not lift twice when the scene turns up during a timed-out handover", () => {
  const onLift = vi.fn();
  render(<Loader onLift={onLift} />);
  wait(LONGEST_WAIT_MS);
  act(() => setSceneStatus("ready"));
  wait(COVER_MS);
  wait(INVITE_MS);
  wait(GONE_BY_MS);
  expect(onLift).toHaveBeenCalledTimes(1);
});

test("waits for nothing but the open pose when 3D is unavailable", () => {
  const onLift = vi.fn();
  render(<Loader onLift={onLift} />);
  act(() => setSceneStatus("failed"));
  wait(POSE_MS);
  wait(COVER_MS);
  wait(INVITE_MS);
  expect(onLift).toHaveBeenCalledTimes(1);
});

test("hands over at once for visitors who prefer reduced motion", () => {
  media.reducedMotion = true;
  const onLift = vi.fn();
  render(<Loader onLift={onLift} />);
  act(() => setSceneStatus("failed"));
  wait(1);
  expect(onLift).toHaveBeenCalledTimes(1);
  wait(1000);
  expect(loader()).not.toBeInTheDocument();
});

test("hides the artwork from assistive technology", () => {
  render(<Loader onLift={vi.fn()} />);
  expect(loader()?.firstElementChild).toHaveAttribute("aria-hidden", "true");
});

const hold = () => {
  const onLift = vi.fn();
  render(<Loader onLift={onLift} />);
  act(() => setSceneStatus("ready"));
  wait(POSE_MS);
  wait(COVER_MS);
  return onLift;
};

test("shows the name of the brand", () => {
  render(<Loader onLift={vi.fn()} />);
  expect(document.querySelector(".ml-name p")).toHaveTextContent("Mayil");
});

test.each([
  ["a tap", () => { fireEvent.pointerDown(loader()!, { pointerId: 1, isPrimary: true, clientX: 200 }); fireEvent.pointerUp(loader()!, { pointerId: 1, clientX: 200 }); }],
  ["a key", () => fireEvent.keyDown(window, { key: "Enter" })],
  ["a scroll", () => fireEvent.wheel(window, { deltaY: 40 })],
])("%s opens the covering silk at once", (_, act_) => {
  const onLift = hold();
  act(act_);
  expect(onLift).toHaveBeenCalledTimes(1);
  wait(SWEEP_MS);
  expect(loader()).not.toBeInTheDocument();
});

test("sliding left takes the silk left, and it stays under the hand until let go", () => {
  const onLift = hold();
  const silk = loader()!;
  act(() => {
    fireEvent.pointerDown(silk, { pointerId: 1, isPrimary: true, clientX: 600 });
    fireEvent.pointerMove(silk, { pointerId: 1, clientX: 400 });
  });
  expect(onLift).toHaveBeenCalledTimes(1);
  expect(silk.style.getPropertyValue("--ml-side")).toBe("-1");
  wait(INVITE_MS + SWEEP_MS);
  expect(loader()).toBeInTheDocument();
  act(() => void fireEvent.pointerUp(silk, { pointerId: 1, clientX: 380 }));
  wait(SWEEP_MS);
  expect(loader()).not.toBeInTheDocument();
});

test("a slide opens the silk in step with the hand", () => {
  expect(openedBy(-40, 1000)).toBe(0);
  expect(openedBy(375, 1000)).toBe(0.5);
  expect(openedBy(5000, 1000)).toBe(1);
});
