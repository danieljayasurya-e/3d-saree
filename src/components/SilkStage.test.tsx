import { render, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { setSceneStatus } from "@/scene/scene-status";
import { SilkStage } from "./SilkStage";

vi.mock("@/scene/scene-status", () => ({ setSceneStatus: vi.fn() }));
vi.mock("next/dynamic", () => ({
  default: () => () => {
    throw new Error("texture missing");
  },
}));

test("a broken scene costs the 3D only and is reported", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const { container } = render(<SilkStage />);
  await waitFor(() => expect(setSceneStatus).toHaveBeenCalledWith("failed"));
  expect(container.querySelector(".silk-stage")).toBeEmptyDOMElement();
});
