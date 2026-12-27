import { useEffect } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { Bag } from "@/components/bag/Bag";
import { Reed } from "@/components/maker/Reed";
import { frameFigure } from "@/components/try-on/frame";
import { occasions, ribbon, wall } from "@/content/looks";
import { chosenDye, dyeSilk } from "@/lib/colourway";
import { MAX_EACH, setQuantity } from "@/lib/bag";
import { findMix } from "@/lib/mix";
import { setSceneStatus } from "@/scene/scene-status";
import { Film } from "./Film";
import { Lookbook } from "./Lookbook";
import { Maker } from "./Maker";
import { Occasions } from "./Occasions";
import { Passage } from "./Passage";
import { TryOn } from "./TryOn";
import { Wall } from "./Wall";

vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} /> }));
const graphics = vi.hoisted((): { lose?: () => void } => ({}));
// Stands in for every 3D scene: it is ready at once and draws nothing.
vi.mock("next/dynamic", () => ({
  default: () =>
    function Ready({ onReady, onLost }: { onReady?: () => void; onLost?: () => void }) {
      useEffect(() => onReady?.(), [onReady]);
      useEffect(() => void (graphics.lose = onLost), [onLost]);
      return null;
    },
}));

const [WIDTH, HEIGHT, SCENE] = [1440, 900, 9900];
let scrolled = 0;
const fix = (target: object, name: string, get: () => unknown) => Object.defineProperty(target, name, { get, configurable: true });

beforeEach(() => {
  scrolled = 0;
  // Scenes wait for the silk behind the loading screen.
  setSceneStatus("ready");
  localStorage.clear();
  fix(window, "innerWidth", () => WIDTH);
  fix(window, "innerHeight", () => HEIGHT);
  fix(HTMLElement.prototype, "clientWidth", () => WIDTH);
  fix(HTMLElement.prototype, "clientHeight", () => HEIGHT);
  fix(HTMLElement.prototype, "offsetTop", () => 0);
  fix(HTMLElement.prototype, "offsetHeight", () => SCENE);
  Element.prototype.getBoundingClientRect = function () {
    return this.matches("section") ? new DOMRect(0, -scrolled, WIDTH, SCENE) : new DOMRect(0, 0, WIDTH, HEIGHT);
  };
  Element.prototype.setPointerCapture = () => undefined;
  vi.stubGlobal("scrollTo", ({ top }: ScrollToOptions) => (scrolled = top ?? 0));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private readonly told: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() {
        this.told([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
});

const at = (x: number, y: number, more = {}) => ({ clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, ...more });
const drag = (target: Element, from: [number, number], to: [number, number]) => {
  fireEvent.pointerDown(target, at(...from));
  for (let i = 1; i <= 4; i++) fireEvent.pointerMove(target, at(from[0] + ((to[0] - from[0]) * i) / 4, from[1] + ((to[1] - from[1]) * i) / 4));
};
const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;

test("the ribbon follows a drag, comes to rest on a photo, and opens the one that is pressed", async () => {
  render(<Lookbook live />);
  const room = find(".ribbon-room");
  drag(room, [900, 450], [500, 450]);
  expect(scrolled).toBeGreaterThan(0);
  fireEvent.pointerUp(room, at(500, 450, { buttons: 0 }));
  const share = (scrolled / (SCENE - HEIGHT)) * (ribbon.looks.length - 1);
  expect(share).toBeCloseTo(Math.round(share));
  await waitFor(() => expect(find(".ribbon-bar > p")).toHaveTextContent(ribbon.looks[Math.round(share)].caption));

  fireEvent.pointerDown(room, at(720, 450));
  fireEvent.pointerUp(room, at(720, 450, { buttons: 0 }));
  expect(screen.getByRole("dialog", { name: ribbon.looks[Math.round(share)].caption })).toBeInTheDocument();
});

test("the ribbon does not follow a mouse whose button was let go outside the window", () => {
  render(<Lookbook live />);
  const room = find(".ribbon-room");
  fireEvent.pointerDown(room, at(900, 450));
  fireEvent.pointerMove(room, at(400, 450, { buttons: 0 }));
  fireEvent.pointerMove(room, at(300, 450));
  expect(scrolled).toBe(0);
});

test.each([
  ["ribbon", Lookbook, "Previous"],
  ["passage", Passage, "Back"],
])("the %s stops at its first photo, and its buttons say which photo came up", async (_, Section, back) => {
  render(<Section live />);
  fireEvent.click(screen.getByRole("button", { name: back }));
  expect(scrolled).toBeLessThan(SCENE * 0.15);
  const first = screen.getByRole("status").textContent;
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByRole("status").textContent).not.toBe(first);
  expect(scrolled).toBeGreaterThan(0);
});

test("the wall moves with a drag without opening a photo, yet Enter still opens one afterwards", async () => {
  render(<Wall live />);
  await waitFor(() => expect(find(".wall-room")).toHaveAttribute("data-ready"));
  const [room, tile] = [find(".wall-room"), find(".wall-room button")];
  drag(room, [700, 400], [500, 460]);
  fireEvent.pointerUp(room, at(500, 460, { buttons: 0 }));
  fireEvent.click(tile, { detail: 1 });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(tile, { detail: 0 });
  expect(screen.getByRole("dialog", { name: wall.looks[0].caption })).toBeInTheDocument();
});

test("arrow keys move the wall, but Alt and an arrow is left to the browser", () => {
  render(<Wall live />);
  const room = find(".wall-room");
  expect(fireEvent.keyDown(room, { key: "ArrowLeft" })).toBe(false);
  expect(fireEvent.keyDown(room, { key: "ArrowLeft", altKey: true })).toBe(true);
  expect(fireEvent.keyDown(room, { key: "a" })).toBe(true);
});

test("dragging far enough rolls one sheet away, and a small pull lets it fall back", async () => {
  render(<Occasions live />);
  const room = find(".occasions");
  const shown = () => [...document.querySelectorAll<HTMLElement>(".occasions-days article")].filter((day) => day.style.visibility === "visible").map((day) => day.querySelector("h3")!.textContent);
  await waitFor(() => expect(shown()).toEqual([occasions.days[0].name]));
  drag(room, [1200, 400], [1050, 400]);
  fireEvent.pointerUp(room, at(1050, 400, { buttons: 0 }));
  expect(scrolled / (SCENE - HEIGHT)).toBeLessThan(0.05);
  drag(room, [1200, 400], [500, 400]);
  await waitFor(() => expect(shown()).toHaveLength(2));
  fireEvent.pointerUp(room, at(500, 400, { buttons: 0 }));
  await waitFor(() => expect(shown()).toEqual([occasions.days[1].name]), { timeout: 4000 });
  expect(screen.getByRole("button", { name: occasions.days[1].name })).toHaveAttribute("aria-current", "true");
});

test("turning the outer ring, or pressing a bundle on it, dyes the silk", async () => {
  act(() => dyeSilk(findMix("peacock.magenta.gold")!, [0.5, 0.5]));
  render(<TryOn live webgl />);
  const room = find(".tryon-room");
  await waitFor(() => expect(room).toHaveAttribute("data-ready"));
  const { wheel } = frameFigure(WIDTH, HEIGHT, window.matchMedia("(min-width: 768px)").matches ? 0.31 : 0.5);
  const spot = (angle: number): [number, number] => [wheel.x + Math.cos(angle) * wheel.radius * 0.9, wheel.y + Math.sin(angle) * wheel.radius * 0.9];
  const before = chosenDye().mix.id;
  fireEvent.pointerDown(room, at(...spot(-0.46)));
  for (let i = 1; i <= 8; i++) fireEvent.pointerMove(room, at(...spot(-0.46 + i * 0.1)));
  expect(room).toHaveAttribute("data-turning");
  fireEvent.pointerUp(room, at(...spot(0.34), { buttons: 0 }));
  expect(room).not.toHaveAttribute("data-turning");
  const turned = chosenDye().mix.id;
  expect(turned).not.toBe(before);
  expect(turned.split(".").slice(1)).toEqual(before.split(".").slice(1));
});

test("a saree is sent to the bag once, however often the button is pressed while it folds", async () => {
  render(
    <>
      <Bag />
      <TryOn live webgl />
    </>,
  );
  const add = screen.getByRole("button", { name: "Add to bag" });
  fireEvent.click(add);
  expect(add).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(add);
  await waitFor(() => expect(JSON.stringify({ ...localStorage })).toContain("quantity"), { timeout: 4000 });
  expect(JSON.stringify({ ...localStorage })).not.toMatch(/quantity\D+2/);
});

test("the reed weaves when it is pressed, pulled or keyed, and ignores a release that began elsewhere", () => {
  const onWeave = vi.fn();
  render(<Reed ref={null} yards={1} woven={() => 0.2} onWeave={onWeave} />);
  const reed = screen.getByRole("slider");
  fireEvent.pointerUp(reed, at(0, 0));
  expect(onWeave).not.toHaveBeenCalled();
  fireEvent.pointerDown(reed, at(0, 500));
  fireEvent.pointerUp(reed, at(0, 500));
  expect(onWeave).toHaveBeenLastCalledWith(0.4, true);
  drag(reed, [0, 500], [0, 300]);
  expect(onWeave.mock.lastCall![0]).toBeGreaterThan(0.3);
  expect(onWeave.mock.lastCall![1]).toBe(false);
  fireEvent.pointerUp(reed, at(0, 300));
  fireEvent.keyDown(reed, { key: "End" });
  expect(onWeave).toHaveBeenLastCalledWith(1, true);
});

test("the weaver's picture offers its reed once it is ready", async () => {
  render(<Maker live />);
  fireEvent.keyDown(await screen.findByRole("slider"), { key: "End" });
  expect(scrolled).toBeGreaterThan(SCENE * 0.5);
});

test("the film goes back to a plain picture when motion is switched off", async () => {
  const { rerender } = render(<Film live />);
  scrolled = 3000;
  await waitFor(() => expect(find(".film-window").style.transform).not.toBe(""));
  rerender(<Film live={false} />);
  expect(find(".film-window")).not.toHaveAttribute("style");
  expect(find("[data-scene=film]")).not.toHaveAttribute("data-open");
});

test.each([
  ["passage", Passage],
  ["occasions", Occasions],
])("the %s becomes its still page, with the visitor still in it, when the graphics are lost", (scene, Section) => {
  render(<Section live />);
  scrolled = 4000;
  act(() => graphics.lose?.());
  expect(find(`[data-scene=${scene}] [data-ready]`)).toBeNull();
  expect(find(`[data-scene=${scene}]`).querySelectorAll('[role="img"]').length).toBeGreaterThan(4);
  expect(scrolled).toBe(0);
});

test("the try-on shows her photograph and drops its light and lens when the graphics are lost", async () => {
  render(<TryOn live webgl />);
  fireEvent.click(await screen.findByRole("button", { name: "Look closer" }));
  act(() => graphics.lose?.());
  expect(find(".tryon-room")).not.toHaveAttribute("data-ready");
  expect(find(".tryon-room")).not.toHaveAttribute("data-magnify");
  expect(screen.queryByRole("button", { name: "Lamplight" })).toBeNull();
  expect(screen.getAllByRole("radio").length).toBeGreaterThan(5);
});

test("a thread chosen by hand is not overwritten by a surprise still under way", () => {
  vi.useFakeTimers();
  try {
    render(<TryOn live webgl />);
    fireEvent.click(screen.getByRole("button", { name: "Surprise me" }));
    act(() => void vi.advanceTimersByTime(300));
    const other = [findMix("black.crimson.silver"), findMix("leaf.violet.gold")].find((mix) => mix && mix.id !== chosenDye().mix.id)!;
    act(() => dyeSilk(other, [0.5, 0.5]));
    act(() => void vi.advanceTimersByTime(3000));
    expect(chosenDye().mix.id).toBe(other.id);
  } finally {
    vi.useRealTimers();
  }
});

test("a bag that is full of this saree says so instead of pretending to add one", () => {
  render(<TryOn live={false} webgl={false} />);
  act(() => setQuantity(chosenDye().mix.id, MAX_EACH));
  const button = screen.getByRole("button", { name: `${MAX_EACH} in your bag` });
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("status")).toHaveTextContent(/as many of this saree/);
  act(() => setQuantity(chosenDye().mix.id, 0));
});
