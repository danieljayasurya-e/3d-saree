import { expect, test } from "@playwright/test";
import { goTo, open, seriousProblems } from "./helpers";

test("a menu link closes the menu and lands on its section", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Lookbook" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Eight sarees on one ribbon" })).toBeInViewport({ timeout: 8_000 });
  await expect(page.locator("#lookbook")).toBeFocused();
});

test("choosing a weave brings it up", async ({ page }) => {
  await open(page);
  await goTo(page, "weaves", 0.05);
  await expect(page.getByRole("button", { name: "Kanjivaram" })).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Chanderi" }).click();
  await expect(page.getByRole("button", { name: "Chanderi" })).toHaveAttribute("aria-current", "true", { timeout: 8_000 });
  await expect(page.getByText("Sheer silk and cotton")).toBeVisible();
});

test("the ribbon turns with its buttons, and a photo opens and gives focus back", async ({ page }) => {
  await open(page);
  await goTo(page, "lookbook", 0);
  const ribbon = page.locator("#lookbook");
  await ribbon.getByRole("button", { name: "Next" }).click();
  await expect(ribbon.locator("p:not(.sr-only)", { hasText: "Ivory and gold, red blouse" })).toBeVisible({ timeout: 8_000 });
  const opener = ribbon.getByRole("button", { name: "See it large" });
  await opener.click();
  await expect(page.getByRole("dialog", { name: "Ivory and gold, red blouse" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(opener).toBeFocused();
});

test("nothing is loaded from YouTube until the film is played", async ({ page }) => {
  const asked: string[] = [];
  await page.route(/youtube|ytimg|googlevideo/, (route) => {
    asked.push(route.request().url());
    return route.abort();
  });
  await open(page);
  await goTo(page, "film", 0.9);
  const play = page.getByRole("button", { name: "Play the film" });
  await expect(play).toBeVisible();
  expect(asked).toEqual([]);
  await play.click();
  await expect.poll(() => asked[0]).toContain("youtube-nocookie.com/embed/");
});

test("turning a ring of silk dyes her saree, and it goes into the bag", async ({ page }) => {
  test.slow(); // waits for the wheel, the dye and the bag, one after another
  const problems = await open(page);
  await goTo(page, "tryon", 0.5);
  const room = page.locator(".tryon-room");
  await expect(room).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await page.waitForTimeout(2500); // the wheel winds itself on
  const silk = page.getByRole("group", { name: "Silk" });
  await expect(silk.getByRole("radio", { name: "peacock" })).toBeChecked();

  // Press the bundle below the one at rest on the outer ring.
  const { x, y, width, height } = (await room.boundingBox())!;
  const wide = width >= 768;
  const tall = Math.min(height * 0.86, (width * 0.97) / 0.8);
  const centre = { x: x + width * (wide ? 0.31 : 0.5), y: y + height * 0.97 - tall * 0.68 };
  const reach = tall * 0.4 * 0.9;
  await page.mouse.click(centre.x + reach * Math.cos(0.33), centre.y + reach * Math.sin(0.33));
  await expect(silk.getByRole("radio", { name: "peacock" })).not.toBeChecked();

  await page.getByRole("button", { name: "Add to bag" }).click();
  const opener = page.getByRole("button", { name: "Bag, 1 saree" });
  await expect(opener).toBeAttached({ timeout: 8_000 });
  await opener.click();
  const bag = page.getByRole("dialog", { name: "Your bag" });
  await expect(bag.getByRole("listitem")).toHaveCount(1);
  await bag.getByRole("button", { name: "One more" }).click();
  await expect(bag.getByText("₹53,600")).toBeVisible();
  await bag.getByRole("button", { name: "Checkout" }).click();
  await expect(bag.getByText(/not connected/)).toBeVisible();
  await bag.getByRole("button", { name: /^Remove/ }).click();
  await expect(bag.getByText(/Your bag is empty/)).toBeVisible();
  expect(problems).toEqual([]);
});

test("the passage is walked with its buttons, and a photo opens and gives focus back", async ({ page }) => {
  const problems = await open(page);
  await goTo(page, "passage", 0);
  await expect(page.locator(".passage-room")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const passage = page.getByRole("region", { name: "Step inside the roll" });
  const caption = passage.locator(".passage-bar > p").first();
  await expect(caption).toHaveText("Bridal red under the lights");
  await passage.getByRole("button", { name: "Next" }).click();
  await expect(caption).toHaveText("Leaf green, gold border", { timeout: 8_000 });
  const opener = passage.getByRole("button", { name: "See it large" });
  await opener.click();
  await expect(page.getByRole("dialog", { name: "Leaf green, gold border" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(opener).toBeFocused();
  expect(problems).toEqual([]);
});

test("a day's silk is drawn across, and goes on her in the try-on", async ({ page }) => {
  const problems = await open(page);
  await goTo(page, "occasions", 0);
  await expect(page.locator(".occasions-room")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "A wedding", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dinner out" }).click();
  await expect(page.getByRole("heading", { name: "Dinner out" })).toBeVisible({ timeout: 8_000 });
  await expect(page.getByRole("heading", { name: "A wedding", exact: true })).toBeHidden();
  await page.waitForTimeout(1500); // the cloth finishes its sweep
  await page.getByRole("button", { name: "Try this silk on" }).click();
  await expect(page.getByRole("heading", { name: "Try it on" })).toBeInViewport({ timeout: 8_000 });
  await expect(page.getByRole("group", { name: "Silk" }).getByRole("radio", { name: "black" })).toBeChecked();
  expect(problems).toEqual([]);
});

test("the last silk can be pulled off its hooks, and a name hangs another", async ({ page }) => {
  test.slow(); // the silk falls and unrolls in real time
  const problems = await open(page);
  await goTo(page, "finale", 1);
  await expect(page.locator(".finale-mark[data-covered]")).toBeAttached({ timeout: 15_000 });
  await expect(page.getByRole("navigation", { name: "Footer" })).toBeInViewport({ ratio: 1 });
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width * 0.5, height * 0.3);
  await page.mouse.down();
  await page.waitForTimeout(150); // a hand is slower than a frame; without this the whole pull can fall between two
  await page.mouse.move(width * 0.5, height * 0.95, { steps: 20 });
  await expect(page.getByRole("radio", { name: "Banarasi" })).toBeChecked({ timeout: 8_000 });
  await page.mouse.up();
  await expect(page.locator(".finale-mark[data-covered]")).toBeAttached({ timeout: 15_000 });
  await page.locator(".finale-weaves label", { hasText: "Paithani" }).click();
  await expect(page.getByRole("radio", { name: "Paithani" })).toBeChecked();
  await expect(page.locator(".finale-mark:not([data-covered])")).toBeAttached();
  await page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Weaves" }).click();
  await expect(page.getByRole("heading", { name: "Four towns, four ways to weave silk" })).toBeInViewport({ timeout: 8_000 });
  expect(problems).toEqual([]);
});

const STOPS = [["hero", 0], ["hero", 1], ["weaves", 0.4], ["anatomy", 0.9], ["maker", 0.9], ["craft", 0.6], ["film", 0.9], ["lookbook", 0.4], ["passage", 0.5], ["wall", 0.5], ["occasions", 0.5], ["tryon", 0.5], ["finale", 0.8]] as const;
for (const leg of [STOPS.slice(0, 3), STOPS.slice(3, 6), STOPS.slice(6, 9), STOPS.slice(9, 11), STOPS.slice(11)]) {
  test(`has no serious accessibility problems from ${leg[0][0]} to ${leg.at(-1)![0]}`, async ({ page }) => {
    test.slow(); // axe reads the whole page at every stop
    await open(page);
    await page.waitForTimeout(1800); // axe reads mid-animation opacity as low contrast
    for (const [scene, progress] of leg) {
      await goTo(page, scene, progress);
      await page.waitForTimeout(900);
      expect.soft(await seriousProblems(page), `${scene} at ${progress}`).toEqual([]);
    }
  });
}
