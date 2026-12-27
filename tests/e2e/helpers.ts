import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Opens the page, waits for the loader to lift, and returns every console problem seen from then on. */
export async function open(page: Page) {
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto("/");
  await expect(page.locator('[class$="loader"]')).toHaveCount(0, { timeout: 15_000 });
  return problems;
}

/** Jumps to a point within a pinned scene, 0 to 1. */
export const goTo = (page: Page, scene: string, progress: number) =>
  page.evaluate(
    ([id, p]) => {
      const element = document.querySelector<HTMLElement>(`[data-scene="${id}"]`)!;
      const top = element.offsetTop + (element.offsetHeight - window.innerHeight) * (p as number);
      window.scrollTo({ top, behavior: "instant" });
    },
    [scene, progress] as const,
  );

export const opacity = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => Number(getComputedStyle(element).opacity));

export async function seriousProblems(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter(({ impact }) => impact === "serious" || impact === "critical")
    .map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(", ")}`);
}
