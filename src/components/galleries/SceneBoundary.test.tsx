import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { SceneBoundary } from "./SceneBoundary";

test("a scene that cannot load is removed without taking the page with it", () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const onFail = vi.fn();
  const Broken = () => {
    throw new Error("photo missing");
  };
  render(
    <main>
      <p>The rest of the page</p>
      <SceneBoundary onFail={onFail}>
        <Broken />
      </SceneBoundary>
    </main>,
  );
  expect(screen.getByText("The rest of the page")).toBeInTheDocument();
  expect(onFail).toHaveBeenCalledOnce();
  quiet.mockRestore();
});
