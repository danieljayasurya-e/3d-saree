/** A real piece of the photographed saree, re-dyed on the CPU so any mix can be shown in the bag. */
import { useEffect, useState } from "react";
import type { Mix } from "./mix";

const SOURCE = "/media/bride-scrap.webp";

type Rgb = readonly [number, number, number];
const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const toSrgb = (value: number) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => toLinear(i / 255));
const parse = (hex: string): Rgb => [1, 3, 5].map((at) => LINEAR[parseInt(hex.slice(at, at + 2), 16)]) as unknown as Rgb;

/** Turns amounts of thread into dyed cloth: the same model as `dyeCloth` in dress-shader.ts, so keep them in step. */
export function dyePixels(amounts: Uint8ClampedArray, silk: Mix["silk"]): Uint8ClampedArray<ArrayBuffer> {
  const [warp, weft, zari] = [silk.warp, silk.weft, silk.zari].map(parse);
  const ramp = (value: number, from: number, to: number) => {
    const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  const out = new Uint8ClampedArray(amounts.length);
  for (let i = 0; i < amounts.length; i += 4) {
    const [body, crossing, metal] = [0, 1, 2].map((c) => 4 * (amounts[i + c] / 255) ** 2);
    const fold = 0.4 * ramp(body, 1, 2.6);
    const satin = body * (0.75 + 0.55 * ramp(body, 0.4, 1.8));
    for (let c = 0; c < 3; c += 1) {
      const thread = (warp[c] + (weft[c] - warp[c]) * fold) * satin + 0.012 * satin * satin + weft[c] * crossing;
      out[i + c] = 255 * toSrgb(Math.min(1, thread + zari[c] * metal * 1.05));
    }
    out[i + 3] = amounts[i + 3];
  }
  return out;
}

let source: Promise<ImageData> | undefined;
async function loadSource(): Promise<ImageData> {
  const image = new Image();
  image.src = SOURCE;
  await image.decode();
  const canvas = new OffscreenCanvas(image.naturalWidth, image.naturalHeight);
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

const scraps = new Map<string, Promise<string>>();
async function dyeScrap({ silk }: Mix): Promise<string> {
  const { data, width, height } = await (source ??= loadSource());
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext("2d")!.putImageData(new ImageData(dyePixels(data, silk), width, height), 0, 0);
  // There are at most 192 mixes, so the addresses are kept for the visit.
  return URL.createObjectURL(await canvas.convertToBlob({ type: "image/webp", quality: 0.85 }));
}

function scrapOf(mix: Mix): Promise<string> {
  const known = scraps.get(mix.id) ?? dyeScrap(mix);
  scraps.set(mix.id, known);
  return known;
}

/** The address of the dyed picture, or undefined until it is ready (or if this browser cannot draw it). */
export function useScrap(mix: Mix): string | undefined {
  const [ready, setReady] = useState<{ mix: Mix; url: string }>();
  useEffect(() => {
    let wanted = true;
    scrapOf(mix).then(
      (url) => wanted && setReady({ mix, url }),
      () => {
        // The plain colour behind the picture stays, and the next request tries again.
        scraps.delete(mix.id);
        source = undefined;
      },
    );
    return () => {
      wanted = false;
    };
  }, [mix]);
  return ready?.mix === mix ? ready.url : undefined;
}
