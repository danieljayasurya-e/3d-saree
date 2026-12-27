import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { media } from "../../tests/setup";
import { anatomy, craft, site, weaves } from "@/content/site";
import { setSceneStatus } from "@/scene/scene-status";
import { Experience } from "./Experience";

const webgl = vi.hoisted(() => ({ available: true }));
vi.mock("@/scene/webgl", () => ({ canUseWebGL: () => webgl.available }));
vi.mock("next/dynamic", () => ({ default: () => () => <div data-testid="silk" /> }));
vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} /> }));

beforeEach(() => {
  webgl.available = true;
  setSceneStatus("loading");
});
afterEach(() => {
  media.reducedMotion = false;
});

const page = () => document.querySelector(".site");

test("shows the live silk with the headline, portrait and copy", () => {
  render(<Experience />);
  expect(screen.getByTestId("silk")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Six yards, woven to move");
  expect(screen.getByRole("img", { name: site.worn.photoAlt })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 2, name: site.worn.heading })).toBeInTheDocument();
});

test.each([
  ["reduced motion is preferred", () => (media.reducedMotion = true)],
  ["WebGL is missing", () => (webgl.available = false)],
])("falls back to the still page when %s", async (_, arrange) => {
  arrange();
  render(<Experience />);
  await waitFor(() => expect(page()).not.toHaveAttribute("data-live"));
  expect(document.querySelector(".silk-stage")).not.toBeInTheDocument();
  // Nothing is hidden behind a scroll position: every step reads as the current one.
  const steps = document.querySelectorAll(".scene li[data-active]");
  expect(steps).toHaveLength(weaves.length + anatomy.parts.length + craft.steps.length);
});

test("swaps to the still page if the graphics context is lost later", () => {
  render(<Experience />);
  act(() => setSceneStatus("ready"));
  expect(page()).toHaveAttribute("data-live");
  act(() => setSceneStatus("failed"));
  expect(page()).not.toHaveAttribute("data-live");
  expect(screen.queryByTestId("silk")).not.toBeInTheDocument();
});

test("the page cannot be reached with the keyboard while the loader covers it", () => {
  render(<Experience />);
  expect(document.querySelector("main")).toHaveAttribute("inert");
});

test("every menu link leads to a section that exists", () => {
  render(<Experience />);
  for (const { href } of site.links) expect(document.querySelector(href)).toBeInTheDocument();
  expect(document.querySelector(site.action.href)).toBeInTheDocument();
});

test("dyeing the silk from a swatch renames its colours, and pressing the silk moves on to the next", async () => {
  render(<Experience />);
  document.querySelector("main")!.removeAttribute("inert");
  const user = userEvent.setup();
  await user.click(screen.getByRole("radio", { name: "Leaf green and violet, gold zari" }));
  expect(screen.getByText(/from leaf green to violet/)).toBeInTheDocument();
  await user.click(screen.getByRole("heading", { level: 1 }));
  expect(screen.getByRole("radio", { name: "Midnight blue and copper, gold zari" })).toBeChecked();
  await user.click(screen.getByRole("radio", { name: "Peacock and magenta, gold zari" }));
});

test("the try-on re-dyes one thread at a time, prices it by its zari, and puts it in the bag", async () => {
  webgl.available = false;
  render(<Experience />);
  await waitFor(() => expect(page()).not.toHaveAttribute("data-live"));
  document.querySelector("main")!.removeAttribute("inert");
  const user = userEvent.setup();
  const tryOn = within(screen.getByRole("region", { name: "Try it on" }));
  await user.click(within(tryOn.getByRole("group", { name: "Silk" })).getByRole("radio", { name: "plum" }));
  await user.click(within(tryOn.getByRole("group", { name: "Zari" })).getByRole("radio", { name: "silver" }));
  expect(tryOn.getByText("₹24,500")).toBeInTheDocument();
  await user.click(tryOn.getByRole("button", { name: "Add to bag" }));
  expect(tryOn.getByRole("status")).toHaveTextContent("Plum and magenta, silver zari added to your bag.");
  expect(screen.getByRole("button", { name: "Bag, 1 saree" })).toBeInTheDocument();
  await user.click(tryOn.getByRole("button", { name: "Surprise me" }));
  expect(within(tryOn.getByRole("group", { name: "Silk" })).getByRole("radio", { name: "plum" })).not.toBeChecked();
});

const openStillPage = async () => {
  webgl.available = false;
  render(<Experience />);
  await waitFor(() => expect(page()).not.toHaveAttribute("data-live"));
  document.querySelector("main")!.removeAttribute("inert");
  return userEvent.setup();
};

test("without the 3D passage its photos still open and close", async () => {
  const user = await openStillPage();
  const passage = within(screen.getByRole("region", { name: "Step inside the roll" }));
  await user.click(passage.getAllByRole("button")[1]);
  expect(passage.getByRole("dialog", { name: "Leaf green, gold border" })).toBeInTheDocument();
  await user.click(passage.getByRole("button", { name: "Close" }));
  expect(passage.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a silk chosen for an occasion is put on her in the try-on", async () => {
  const user = await openStillPage();
  const occasions = within(screen.getByRole("region", { name: "Where will you wear it?" }));
  await user.click(occasions.getAllByRole("button", { name: "Try this silk on" })[3]);
  const tryOn = within(screen.getByRole("region", { name: "Try it on" }));
  expect(within(tryOn.getByRole("group", { name: "Silk" })).getByRole("radio", { name: "black" })).toBeChecked();
  expect(within(tryOn.getByRole("group", { name: "Zari" })).getByRole("radio", { name: "silver" })).toBeChecked();
});

test("one fewer never empties the bag, and removing a saree leaves the keyboard on Close", async () => {
  localStorage.clear();
  const user = await openStillPage();
  await user.click(screen.getByRole("button", { name: /^Add (to bag|another)$/ }));
  await user.click(screen.getByRole("button", { name: /^Bag, / }));
  const bag = within(screen.getByRole("dialog", { name: "Your bag" }));
  const lines = bag.getAllByRole("listitem").length;
  const fewer = bag.getAllByRole("button", { name: "One fewer" }).at(-1)!;
  await user.click(fewer);
  await user.click(fewer);
  expect(bag.getAllByRole("listitem")).toHaveLength(lines);
  await user.click(bag.getAllByRole("button", { name: /^Remove/ }).at(-1)!);
  expect(bag.getByRole("button", { name: "Close" })).toHaveFocus();
});

test("the film takes over the keyboard when it is played", async () => {
  const user = await openStillPage();
  await user.click(screen.getByRole("button", { name: "Play the film" }));
  expect(document.querySelector(".film-window iframe")).toHaveFocus();
});
