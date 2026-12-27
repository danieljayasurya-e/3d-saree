import { useRef } from "react";
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { SECTIONS } from "./silk-director";
import { stage, useStage } from "./stage";

const SCREEN = 1000;

function Page({ live }: { live: boolean }) {
  const page = useRef<HTMLElement>(null);
  useStage(page, live);
  return (
    <main ref={page}>
      {SECTIONS.map((section, index) => (
        <section
          key={section}
          data-scene={section}
          ref={(element) => {
            if (!element) return;
            Object.defineProperty(element, "offsetTop", { value: index * SCREEN * 2, configurable: true });
            Object.defineProperty(element, "offsetHeight", { value: SCREEN * 2, configurable: true });
          }}
        />
      ))}
    </main>
  );
}

const setWindow = (name: "scrollY" | "innerHeight" | "innerWidth", value: number) =>
  Object.defineProperty(window, name, { value, configurable: true });
const scrollTo = (y: number) =>
  act(() => {
    setWindow("scrollY", y);
    fireEvent.scroll(window);
  });

afterEach(() => setWindow("scrollY", 0));

test("tells the cloth which scene is on screen and keeps the header readable over it", () => {
  setWindow("innerHeight", SCREEN);
  setWindow("innerWidth", 1600);
  const { unmount } = render(<Page live />);
  const root = document.documentElement;
  expect(stage.position).toMatchObject({ section: 0, pinned: 0 });
  expect(root.dataset.toneStart).toBe("mist");

  scrollTo(SECTIONS.indexOf("weaves") * SCREEN * 2 + SCREEN / 2);
  expect(stage.position).toMatchObject({ section: 1, pinned: 0.5 });
  expect([root.dataset.toneStart, root.dataset.toneEnd]).toEqual(["ink", "mist"]);

  scrollTo(SECTIONS.indexOf("lookbook") * SCREEN * 2 + SCREEN / 2);
  expect(root.dataset.toneEnd).toBe("ink");

  unmount();
  expect(root.dataset.toneStart).toBeUndefined();
});

test("leaves the header alone on the still page", () => {
  render(<Page live={false} />);
  expect(document.documentElement.dataset.toneStart).toBeUndefined();
});
