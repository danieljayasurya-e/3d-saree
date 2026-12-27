import { Color, ShaderMaterial, Vector2, Vector3, Vector4, type Texture } from "three";
import { threads } from "@/content/site";
import { PARTS, type Mix, type Part } from "@/lib/mix";
import { DRESS_FRAGMENT, DRESS_VERTEX } from "./dress-shader";
import type { Frame } from "./frame";
import { RINGS, type Wheel } from "./wheel";

export interface DressFrame {
  readonly size: readonly [number, number];
  /** Canvas pixels for each screen pixel. */
  readonly dpr: number;
  readonly figure: Frame;
  readonly wheel: Wheel;
  /** 0 = no wheel yet, 1 = fully wound. */
  readonly open: number;
  readonly dye: { readonly from: Mix; readonly to: Mix; readonly spread: number; readonly at: readonly [number, number] };
  readonly light: { readonly at: readonly [number, number]; readonly glow: number; readonly lamp: number };
  readonly lensRadius: number;
  /** The skein under the pointer: ring, thread and strength. Null keeps the last one while it fades. */
  readonly over: { readonly part: Part; readonly index: number } | null;
  readonly overStrength: number;
}

/** The same pink as --studio in globals.css, so the room has no edges. */
const STUDIO = "#f295b1";
const LENS_ZOOM = 2.6;
/** The finest grain of the silk, in screen pixels, and the fewest canvas pixels that still draw it cleanly. */
const THREAD_PITCH = 1.9;
const FINEST_PITCH = 3;

const SKEINS = PARTS.flatMap((part) => threads[part].map(({ dye }) => new Color(dye)));

/** Her photograph, re-dyed, with the wheel of silk standing behind her. */
export class DressMaterial extends ShaderMaterial {
  private readonly dyes = new Map<string, Record<Part, Color>>();

  constructor(photo: Texture, cloth: Texture) {
    super({
      vertexShader: DRESS_VERTEX,
      fragmentShader: DRESS_FRAGMENT,
      defines: { RING_THREADS: SKEINS.length },
      depthTest: false,
      uniforms: {
        uPhoto: { value: photo },
        uThreads: { value: cloth },
        uStudio: { value: new Color(STUDIO) },
        uFrom: { value: null },
        uTo: { value: null },
        uSize: { value: new Vector2() },
        uFrame: { value: new Vector4() },
        uDyeAt: { value: new Vector2() },
        uSpread: { value: 1 },
        uLight: { value: new Vector2() },
        uGlow: { value: 0 },
        uLamp: { value: 0 },
        uLens: { value: new Vector4() },
        uWheel: { value: new Vector3() },
        uRings: { value: PARTS.map(() => new Vector4()) },
        uSkeins: { value: SKEINS },
        uHover: { value: new Vector3(-1, -1, 0) },
        uOpen: { value: 0 },
        uPitch: { value: 4 },
      },
    });
  }

  /** Colours are converted once per mix, then reused every frame. */
  private dyed({ id, silk }: Mix): Record<Part, Color> {
    const known = this.dyes.get(id) ?? { warp: new Color(silk.warp), weft: new Color(silk.weft), zari: new Color(silk.zari) };
    this.dyes.set(id, known);
    return known;
  }

  setFrame({ size, dpr, figure, wheel, open, dye, light, lensRadius, over, overStrength }: DressFrame): void {
    const { uniforms } = this;
    uniforms.uSize.value.set(...size);
    uniforms.uFrame.value.set(figure.left, figure.top, figure.width, figure.height);
    uniforms.uWheel.value.set(figure.wheel.x, figure.wheel.y, figure.wheel.radius);
    PARTS.forEach((part, i) => uniforms.uRings.value[i].set(...RINGS[part], wheel[part].angle, wheel[part].notch));
    uniforms.uOpen.value = open;
    uniforms.uPitch.value = Math.max(FINEST_PITCH, THREAD_PITCH * dpr);
    if (over) uniforms.uHover.value.set(PARTS.indexOf(over.part), over.index, overStrength);
    else uniforms.uHover.value.z = overStrength;
    uniforms.uFrom.value = this.dyed(dye.from);
    uniforms.uTo.value = this.dyed(dye.to);
    uniforms.uSpread.value = dye.spread;
    uniforms.uDyeAt.value.set(...dye.at);
    uniforms.uLight.value.set(...light.at);
    uniforms.uGlow.value = light.glow;
    uniforms.uLamp.value = light.lamp < 0.004 ? 0 : light.lamp;
    uniforms.uLens.value.set(...light.at, lensRadius, LENS_ZOOM);
  }
}
