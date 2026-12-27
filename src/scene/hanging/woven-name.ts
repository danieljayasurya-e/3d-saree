import { CanvasTexture, LinearMipmapLinearFilter } from "three";
import { site } from "@/content/site";

const [WIDTH, HEIGHT] = [2048, 860];
export const NAME_SHAPE = WIDTH / HEIGHT;

/** The name as a mask, white where the zari goes, in the page's own typeface. */
export function wovenName(onReady: (name: CanvasTexture) => void): () => void {
  let wanted = true;
  const family = getComputedStyle(document.body).fontFamily;
  const font = (size: number) => `600 ${size}px ${family}`;
  const draw = () => {
    if (!wanted) return;
    const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
    const pen = canvas.getContext("2d");
    if (!pen) return;
    pen.fillRect(0, 0, WIDTH, HEIGHT);
    pen.fillStyle = "#fff";
    pen.textAlign = "center";
    if ("fontStretch" in pen) pen.fontStretch = "expanded";
    pen.font = font(400);
    const box = pen.measureText(site.name);
    const scale = Math.min((WIDTH * 0.94) / box.width, (HEIGHT * 0.94) / (box.actualBoundingBoxAscent + box.actualBoundingBoxDescent));
    pen.font = font(400 * scale);
    pen.fillText(site.name, WIDTH / 2, HEIGHT / 2 + ((box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2) * scale);
    const name = new CanvasTexture(canvas);
    name.minFilter = LinearMipmapLinearFilter;
    name.anisotropy = 16;
    onReady(name);
  };
  // Drawn in whatever typeface there is if the page's own does not arrive.
  document.fonts.load(font(400), site.name).then(draw, draw);
  return () => {
    wanted = false;
  };
}
