import { expect, test } from "@playwright/test";
import { goTo, opacity, open } from "./helpers";

test("loads the live silk without errors or sideways scroll", async ({ page }) => {
  const problems = await open(page);
  await expect(page.locator(".silk-stage canvas")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect(problems).toEqual([]);
});

test("the silk can be dyed from a swatch, by touching it, and with the arrow keys", async ({ page }) => {
  await open(page);
  await page.getByRole("radio", { name: "Temple red and turmeric, gold zari" }).click();
  await expect(page.getByText(/from temple red to turmeric/)).toBeVisible();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(page.getByRole("radio", { name: "Leaf green and violet, gold zari" })).toBeChecked();
  await page.getByRole("radio", { name: "Leaf green and violet, gold zari" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Midnight blue and copper, gold zari" })).toBeChecked();
});

test("scrolling pulls the silk aside and brings in a sharp portrait", async ({ page }) => {
  await open(page);
  expect(await opacity(page, ".hero-copy")).toBe(0);
  await goTo(page, "hero", 1);
  await expect.poll(() => opacity(page, ".hero-copy")).toBe(1);
  await expect(page.locator(".hero-title")).toBeHidden();
  const photo = page.locator(".hero-photo img");
  await expect(photo).toBeInViewport();
  // Guards against a low-resolution portrait: the file must have the pixels it is shown on.
  const stretch = await photo.evaluate(async (img: HTMLImageElement) => {
    const file = await createImageBitmap(await (await fetch(img.currentSrc)).blob());
    const { width, height } = img.getBoundingClientRect();
    return Math.max(width / file.width, height / file.height) * window.devicePixelRatio;
  });
  expect(stretch).toBeLessThanOrEqual(1.1);
});

test("the loom weaves a band for each throw, then dyes the whole silk for the next one", async ({ page }) => {
  const problems = await open(page);
  await goTo(page, "hero", 1);
  const button = page.locator(".hero-loom button");
  await expect(button).toBeVisible();
  await expect(page.locator(".hero-loom canvas")).toBeVisible();
  const weft = () => page.locator(".hero-loom").evaluate((loom: HTMLElement) => loom.style.getPropertyValue("--weft"));
  const first = await weft();
  // The loom throws once by itself, so how many presses are left to finish the cloth varies.
  await expect(async () => {
    if ((await button.textContent()) === "Throw the shuttle") await button.click();
    await expect(button).toHaveText("Weave the next colour", { timeout: 900 });
  }).toPass({ timeout: 20_000 });
  expect(await weft()).toBe(first);
  await button.click();
  await expect(button).toHaveText("Throw the shuttle", { timeout: 5_000 });
  expect(await weft()).not.toBe(first);
  expect(problems).toEqual([]);
});

test("the hero button travels to the portrait", async ({ page }) => {
  await open(page);
  await page.getByRole("link", { name: "See it worn" }).click();
  await expect.poll(() => opacity(page, ".hero-copy"), { timeout: 8_000 }).toBe(1);
});

test("the header leaves on the way down and returns on the way up", async ({ page }) => {
  await open(page);
  const header = page.getByRole("banner");
  await goTo(page, "hero", 0.6);
  await expect(header).not.toBeInViewport();
  await goTo(page, "hero", 0.4);
  await expect(header).toBeInViewport();
});

test("the menu fills the screen, keeps focus, and Esc hands focus back", async ({ page }) => {
  await open(page);
  const opener = page.getByRole("button", { name: "Menu" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Menu" });
  await expect(dialog).toBeVisible();
  const size = page.viewportSize()!;
  expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, ...size });
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press("Tab");
    // A modal dialog lets focus reach the browser's own controls (body), never the page behind.
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});
