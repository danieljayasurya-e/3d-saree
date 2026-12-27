import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, expect, test, vi } from "vitest";
import { hanging } from "@/lib/hanging";
import { Finale } from "./Finale";

beforeAll(() => {
  // Not in jsdom.
  HTMLElement.prototype.setPointerCapture = vi.fn();
});
const pointer = (type: string, target: Element, clientX: number, clientY: number, { buttons = 0, isPrimary = true } = {}) =>
  fireEvent(target, Object.assign(new MouseEvent(type, { bubbles: true, clientX, clientY, buttons }), { pointerId: 1, isPrimary }));
const footer = () => screen.getByRole("contentinfo");

test("a weave name hangs that weave, and a hard pull moves on to the next", () => {
  const { unmount } = render(<Finale live />);
  fireEvent.click(screen.getByRole("radio", { name: "Chanderi" }));
  expect(hanging.weave).toBe(3);
  act(() => hanging.onPulled!());
  expect(hanging.weave).toBe(0);
  expect(screen.getByRole("radio", { name: "Kanjivaram" })).toBeChecked();
  unmount();
  expect(hanging.onPulled).toBeNull();
});

test("the visitor's hand reaches the silk, takes hold and lets go", () => {
  render(<Finale live />);
  pointer("pointermove", footer(), window.innerWidth, 0);
  expect(hanging.hand).toEqual({ x: 1, y: 1, present: true, down: false });
  pointer("pointerdown", footer(), window.innerWidth / 2, window.innerHeight / 2);
  expect(hanging.pressed).toEqual({ x: 0, y: 0 });
  pointer("pointermove", footer(), 0, window.innerHeight, { buttons: 1 });
  expect(hanging.hand).toEqual({ x: -1, y: -1, present: true, down: true });
  expect(footer()).toHaveAttribute("data-held");
  pointer("pointerup", footer(), 0, 0);
  expect(hanging.hand).toMatchObject({ present: false, down: false });
  expect(footer()).not.toHaveAttribute("data-held");
});

test("a second finger does not take the silk over, and a release that was missed is noticed", () => {
  render(<Finale live />);
  pointer("pointerdown", footer(), window.innerWidth / 2, window.innerHeight / 2);
  pointer("pointermove", footer(), 0, 0, { isPrimary: false, buttons: 1 });
  pointer("pointerup", footer(), 0, 0, { isPrimary: false });
  expect(hanging.hand).toEqual({ x: 0, y: 0, present: true, down: true });
  pointer("pointermove", footer(), 0, 0);
  expect(hanging.hand.down).toBe(false);
  expect(footer()).not.toHaveAttribute("data-held");
});

test("pressing a link or a name does not take hold of the silk", () => {
  render(<Finale live />);
  pointer("pointerdown", screen.getByRole("link", { name: "Weaves" }), 10, 10);
  pointer("pointerdown", screen.getByText("Paithani"), 10, 10);
  expect(hanging.hand.down).toBe(false);
});

test("the mark behind the silk hides once the silk covers it", () => {
  render(<Finale live />);
  const mark = document.querySelector(".finale-mark")!;
  act(() => hanging.onCovered!(true));
  expect(mark).toHaveAttribute("data-covered");
  act(() => hanging.onCovered!(false));
  expect(mark).not.toHaveAttribute("data-covered");
});

test("the still page shows a picture of the silk, with nothing that does not work", () => {
  render(<Finale live={false} />);
  expect(screen.getByRole("img", { name: /name Mayil woven/i })).toBeInTheDocument();
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.queryByText(/take hold/i)).toBeNull();
  expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
});
