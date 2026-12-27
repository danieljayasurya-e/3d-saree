import { expect, test, vi } from "vitest";
import { scrollToSection, scrollToStep } from "./scroll";

test("a step comes to rest inside its own share of the scene", () => {
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  const scene = document.createElement("section");
  Object.defineProperty(scene, "offsetTop", { value: 5000 });
  Object.defineProperty(scene, "offsetHeight", { value: window.innerHeight + 4000 });
  scrollToStep(scene, 2, 4);
  expect(scrollTo).toHaveBeenCalledWith(0, 7300);
  scrollTo.mockRestore();
});

test("a missing section is ignored", () => {
  expect(() => scrollToSection("#nowhere")).not.toThrow();
});
