import { act, renderHook } from "@testing-library/react";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { setSceneStatus } from "@/scene/scene-status";
import { takeTurn } from "./build-turns";
import { useNear } from "./use-near";

const seen: ((near: boolean) => void)[] = [];
beforeAll(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(tell: (entries: { isIntersecting: boolean }[]) => void) {
        seen.push((isIntersecting) => tell([{ isIntersecting }]));
      }
      observe() {}
      disconnect() {}
    },
  );
  setSceneStatus("ready");
});
afterAll(() => setSceneStatus("loading"));

test("a scene reached before its turn came is kept once it is built", () => {
  // Another scene is being built, so this one's turn does not come.
  const release = takeTurn(() => undefined);
  const element = { current: document.createElement("section") };
  const { result, unmount } = renderHook(() => useNear(element, true));
  expect(result.current.near).toBe(false);
  act(() => seen[0](true));
  expect(result.current.near).toBe(true);
  act(() => result.current.built());
  act(() => seen[0](false));
  expect(result.current.near).toBe(true);
  unmount();
  release();
});
