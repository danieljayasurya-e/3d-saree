import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { chosenDye } from "@/lib/colourway";
import { CrossingLoom } from "./CrossingLoom";
import type { Loom, LoomView } from "./loom";

const FRAME = 1 / 60;
const scene = vi.hoisted((): { loom?: Loom; onFrame?: (view: LoomView, width: number, height: number) => void; onLost?: () => void; playing?: boolean } => ({}));
vi.mock("next/dynamic", () => ({
  default: () =>
    function Curtain(props: typeof scene) {
      Object.assign(scene, props);
      return <canvas />;
    },
}));
// Every frame is asked for by the test itself.
const frames = vi.hoisted((): { tick?: (seconds: number) => void } => ({}));
vi.mock("@/components/galleries/motion", () => ({ useFrames: (_: unknown, tick: (seconds: number) => void) => void (frames.tick = tick) }));

const button = () => screen.getByRole("button");
const run = (seconds: number) =>
  act(() => {
    for (let t = 0; t < seconds; t += FRAME) scene.onFrame!(scene.loom!.advance(FRAME, 1.5), 600, 400);
  });
const show = () => {
  const view = render(<CrossingLoom live still="url(silk.webp)" />);
  act(() => frames.tick!(FRAME));
  return view;
};

const watched = new Set<(entries: { isIntersecting: boolean }[]) => void>();
const appear = (isIntersecting: boolean) => act(() => watched.forEach((tell) => tell([{ isIntersecting }])));

beforeEach(() => {
  vi.useFakeTimers();
  watched.clear();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private readonly tell: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() {
        watched.add(this.tell);
      }
      disconnect() {
        watched.delete(this.tell);
      }
    },
  );
});
afterEach(() => vi.useRealTimers());

test("throws once by itself to show what it does, and again for every press", () => {
  const { container } = show();
  expect(button()).toHaveTextContent("Throw the shuttle");
  act(() => vi.advanceTimersByTime(1500));
  run(0.4);
  expect((container.querySelector("svg")!.parentElement as HTMLElement).style.opacity).toBe("1");
  for (let i = 0; i < 4; i += 1) fireEvent.click(button());
  run(4);
  expect(button()).toHaveTextContent("Weave the next colour");
  expect(screen.getByRole("status")).toHaveTextContent("The silk is woven");
});

test("weaving the next colour re-dyes the whole page and empties the loom", () => {
  show();
  for (let i = 0; i < 5; i += 1) fireEvent.click(button());
  run(4);
  const before = chosenDye().mix;
  fireEvent.click(button());
  run(2);
  expect(chosenDye().mix).not.toBe(before);
  expect(button()).toHaveTextContent("Throw the shuttle");
});

test("draws only while it can be seen", () => {
  show();
  appear(true);
  expect(scene.playing).toBe(true);
  appear(false);
  expect(scene.playing).toBe(false);
});

test("a hand moving over the silk weaves it", () => {
  const { container } = show();
  const silk = container.querySelector("canvas")!.parentElement!;
  silk.getBoundingClientRect = () => new DOMRect(0, 0, 600, 400);
  for (let row = 0; row < 7; row += 1) {
    for (const clientX of row % 2 ? [590, 10] : [10, 590]) {
      fireEvent(silk, new MouseEvent("pointermove", { bubbles: true, clientX, clientY: 30 + row * 57 }));
      run(0.4);
    }
  }
  fireEvent.pointerLeave(silk);
  run(3);
  expect(button()).toHaveTextContent("Weave the next colour");
});

test("without motion, or once the graphics are lost, it is a picture of the finished silk", () => {
  const { container, rerender } = show();
  act(() => scene.onLost!());
  expect(screen.queryByRole("button")).toBeNull();
  expect(container.querySelector("canvas")).toBeNull();
  expect(container.innerHTML).toContain("silk.webp");
  rerender(<CrossingLoom live={false} still="url(other.webp)" />);
  expect(container.innerHTML).toContain("other.webp");
});
