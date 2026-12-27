import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { media } from "../../tests/setup";
import { Header } from "./Header";

const scrollTo = (y: number) =>
  act(() => {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    fireEvent.scroll(window);
  });

afterEach(() => {
  media.reducedMotion = false;
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

test("hides on the way down and returns on the way up", () => {
  render(<Header />);
  const header = screen.getByRole("banner");
  scrollTo(600);
  expect(header).toHaveAttribute("data-hidden");
  scrollTo(500);
  expect(header).not.toHaveAttribute("data-hidden");
  expect(header).toHaveAttribute("data-compact");
});

test("opens the menu, holds the page still, and releases it on close", async () => {
  media.reducedMotion = true;
  const user = userEvent.setup();
  render(<Header />);
  await user.click(screen.getByRole("button", { name: "Menu" }));
  const dialog = await screen.findByRole("dialog", { name: "Menu" });
  expect(document.documentElement.style.overflow).toBe("hidden");

  await user.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(dialog).not.toHaveAttribute("open"));
  expect(document.documentElement.style.overflow).toBe("");
});

test("Esc closes the menu through the animated path", async () => {
  media.reducedMotion = true;
  const user = userEvent.setup();
  render(<Header />);
  await user.click(screen.getByRole("button", { name: "Menu" }));
  const dialog = await screen.findByRole("dialog", { name: "Menu" });
  const cancel = new Event("cancel", { cancelable: true });
  act(() => void dialog.dispatchEvent(cancel));
  expect(cancel.defaultPrevented).toBe(true);
  await waitFor(() => expect(dialog).not.toHaveAttribute("open"));
});

test("choosing a menu link closes the menu, then goes to that section", async () => {
  media.reducedMotion = true;
  const user = userEvent.setup();
  const target = document.createElement("div");
  target.id = "weaves";
  let arrivedWith: string | null = null;
  target.scrollIntoView = () => {
    arrivedWith = document.documentElement.style.overflow;
  };
  document.body.append(target);
  render(<Header />);
  await user.click(screen.getByRole("button", { name: "Menu" }));
  const dialog = await screen.findByRole("dialog", { name: "Menu" });
  await user.click(dialog.querySelector<HTMLAnchorElement>('a[href="#weaves"]')!);
  await waitFor(() => expect(arrivedWith).toBe(""));
  target.remove();
});
