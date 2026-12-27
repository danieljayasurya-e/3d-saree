// Photographs the live silk for the version of the page without 3D. Re-run after changing the cloth.
// Run with the dev server up: node tools/capture-stills.mjs [url]
import { chromium } from "@playwright/test";
import sharp from "sharp";

const url = process.argv[2] ?? "http://localhost:3210";
const WIDE = { width: 1920, height: 1200 };
const TALL = { width: 1080, height: 1920 };
const BESIDE_TEXT = { left: 900, top: 0, width: 1020, height: 1200 };

/** Same order as `colourways` in src/content/site.ts. */
const COLOURWAYS = ["peacock", "vermilion", "leaf", "midnight", "jamun", "jet"];
const heroShots = (size, suffix) =>
  COLOURWAYS.map((id, dye) => ({ file: `silk-${id}${suffix}`, scene: "hero", at: 0, size, dye }));

const shots = [
  ...heroShots(WIDE, ""),
  ...heroShots(TALL, "-tall"),
  { file: "weave-kanjivaram", scene: "weaves", at: 0.08, size: WIDE, crop: BESIDE_TEXT },
  { file: "weave-banarasi", scene: "weaves", at: 0.33, size: WIDE, crop: BESIDE_TEXT },
  { file: "weave-paithani", scene: "weaves", at: 0.58, size: WIDE, crop: BESIDE_TEXT },
  { file: "weave-chanderi", scene: "weaves", at: 0.9, size: WIDE, crop: BESIDE_TEXT },
  { file: "silk-border", scene: "anatomy", at: 0.95, size: WIDE, crop: { left: 0, top: 60, width: 1920, height: 620 } },
  { file: "silk-loom", scene: "craft", at: 0.6, size: WIDE, crop: { ...BESIDE_TEXT, top: 240, height: 760 } },
];

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: WIDE });
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.locator('[class$="loader"]').waitFor({ state: "detached", timeout: 20_000 });
await page.addStyleTag({ content: ".header, .scene-front { visibility: hidden !important }" });
let dyed = 0;
for (const { file, scene, at, size, crop, dye = 0 } of shots) {
  await page.setViewportSize(size);
  await page.evaluate(([id, progress]) => {
    const element = document.querySelector(`[data-scene="${id}"]`);
    window.scrollTo({ top: element.offsetTop + (element.offsetHeight - innerHeight) * progress, behavior: "instant" });
  }, [scene, at]);
  if (dye !== dyed) {
    await page.evaluate((index) => document.querySelectorAll('input[name="hero-silk"]')[index].click(), dye);
    dyed = dye;
    await page.waitForTimeout(3200);
  }
  await page.waitForTimeout(1200);
  const image = sharp(await page.screenshot());
  const { size: bytes } = await (crop ? image.extract(crop) : image).webp({ quality: 72 }).toFile(`public/media/${file}.webp`);
  console.log(file, Math.round(bytes / 1024), "KB");
}
await browser.close();
