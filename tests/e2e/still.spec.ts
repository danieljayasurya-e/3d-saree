import { expect, test, type Page } from "@playwright/test";
import { open, opacity, seriousProblems } from "./helpers";

const expectStill = async (page: Page) => {
  await expect(page.locator(".site")).not.toHaveAttribute("data-live");
  await expect(page.locator(".silk-stage canvas")).toHaveCount(0);
  await expect(page.locator(".hero-still")).toHaveCSS("background-image", /silk-peacock/);
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
};

test("the still page is complete when reduced motion is preferred", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await open(page)).toEqual([]);
  await expectStill(page);
  await page.getByRole("radio", { name: "Black and crimson, silver zari" }).click();
  await expect(page.locator(".hero-still")).toHaveCSS("background-image", /silk-jet/);
  await page.getByRole("link", { name: "See it worn" }).click();
  await expect(page.getByRole("heading", { name: "The colour is in the crossing" })).toBeInViewport();
  expect(await opacity(page, ".hero-copy")).toBe(1);
  expect(await seriousProblems(page)).toEqual([]);
});

test("the still page is used when WebGL is missing", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : Reflect.apply(original, this, [type, ...rest]);
    } as typeof original;
  });
  expect(await open(page)).toEqual([]);
  await expectStill(page);
});

test("losing the graphics card mid-visit falls back to the still page", async ({ page }) => {
  await open(page);
  await page.locator(".silk-stage canvas").evaluate((canvas: HTMLCanvasElement) =>
    canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext(),
  );
  await expect(page.locator(".site")).not.toHaveAttribute("data-live");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
