import { Color, DoubleSide, MeshPhysicalMaterial, Vector2, Vector4, type Texture } from "three";
import {
  FRAGMENT_HEAD,
  FRAGMENT_SURFACE,
  VERTEX_HEAD,
  VERTEX_NORMAL,
  VERTEX_POSITION,
} from "./silk-shader";

export interface WeaveStyle {
  readonly warp: string;
  readonly weft: string;
  readonly zari: string;
  /** Size of one motif repeat, in world units. */
  readonly tile: number;
}

export interface SilkFrame {
  readonly time: number;
  readonly sweep: number;
  /** Where the leading edge rests, in world x, once the cloth is gathered. */
  readonly gathered: number;
  readonly lift: number;
  readonly calm: number;
  readonly loom: number;
  readonly weave: { readonly from: number; readonly to: number; readonly wipe: number };
  /** Half the cloth's size in world units; it overhangs the screen on every side. */
  readonly half: readonly [number, number];
  readonly pointer: readonly [number, number];
  readonly press: number;
  readonly borderWidth: number;
  readonly hung: HungFrame | null;
  /** Threads per world unit, matched to the screen so each one is a few pixels wide. */
  readonly threads: number;
  readonly dye: {
    readonly from: WeaveStyle;
    readonly to: WeaveStyle;
    readonly spread: number;
    /** Where it landed, in cloth units from the bottom left corner. */
    readonly at: readonly [number, number];
  };
}

/** The cloth as the physics left it, for silk that hangs and can be held. */
export interface HungFrame {
  readonly points: Texture;
  readonly grid: readonly [number, number];
  /** The name's middle and half its size, on the cloth. */
  readonly nameAt: readonly [number, number, number, number];
}

/** The one weave whose colours the visitor chooses. */
const DYED_WEAVE = 0;
/** The motif of the last weave. */
const COINS = 3;

const toUniform = (style: WeaveStyle) => ({
  warp: new Color(style.warp),
  weft: new Color(style.weft),
  zari: new Color(style.zari),
  tile: style.tile,
});

const smoothstep = (value: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Physically lit silk whose shape and weave are computed in the shader. */
export class SilkMaterial extends MeshPhysicalMaterial {
  private readonly silk;
  private readonly weaves;
  private readonly dyes = new Map<WeaveStyle, ReturnType<typeof toUniform>>();
  private readonly buttas;

  constructor(styles: readonly WeaveStyle[], buttas: readonly Texture[], border: Texture) {
    super({
      color: "#ffffff",
      side: DoubleSide,
      transparent: true,
      forceSinglePass: true,
      anisotropy: 0.7,
      specularIntensity: 0.45,
    });
    this.weaves = styles.map(toUniform);
    this.buttas = buttas;
    this.silk = {
      uTime: { value: 0 },
      uSweep: { value: 0 },
      uPleat: { value: 0 },
      uCalm: { value: 0 },
      uLift: { value: 0 },
      uLoom: { value: 1 },
      uWipe: { value: 0 },
      uHalf: { value: new Vector2(4, 2.5) },
      uGathered: { value: 2 },
      uPointer: { value: new Vector2(99, 99) },
      uPress: { value: 0 },
      uFrom: { value: this.weaves[0] },
      uTo: { value: this.weaves[0] },
      uButtaFrom: { value: buttas[0] },
      uButtaTo: { value: buttas[0] },
      uBorder: { value: border },
      uBorderWidth: { value: 0.95 },
      uThreads: { value: 90 },
      uDye: { value: this.weaves[0] },
      uDyed: { value: new Vector2(1, 1) },
      uDyeAt: { value: new Vector2() },
      uDyeReach: { value: 8 },
      uDyeSpread: { value: 1 },
      uHung: { value: 0 },
      uPoints: { value: null as Texture | null },
      uGrid: { value: new Vector2(4, 4) },
      uName: { value: null as Texture | null },
      uNameAt: { value: new Vector4(0, 0, 1, 1) },
    };
    this.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.silk);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${VERTEX_HEAD}`)
        .replace("#include <beginnormal_vertex>", VERTEX_NORMAL)
        .replace("#include <begin_vertex>", VERTEX_POSITION);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${FRAGMENT_HEAD}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${FRAGMENT_SURFACE}`);
    };
    this.customProgramCacheKey = () => "silk";
  }

  /** Colours are converted once per mix, then reused every frame. */
  private dyed(style: WeaveStyle) {
    const known = this.dyes.get(style) ?? toUniform(style);
    this.dyes.set(style, known);
    return known;
  }

  /** The brand's name, woven into the silk that hangs at the end of the page. */
  weaveName(name: Texture): void {
    this.silk.uName.value = name;
  }

  setFrame(frame: SilkFrame): void {
    const { silk } = this;
    const [halfW, halfH] = frame.half;
    silk.uTime.value = frame.time;
    silk.uSweep.value = frame.sweep;
    silk.uGathered.value = frame.gathered;
    // Cloth only pleats as far as it is squeezed.
    silk.uPleat.value = smoothstep(1 - (halfW - frame.gathered) / (2 * halfW), 0.15, 0.7);
    silk.uLift.value = frame.lift;
    silk.uCalm.value = frame.calm;
    silk.uLoom.value = frame.loom;
    silk.uWipe.value = frame.weave.wipe;
    const { dye, weave } = frame;
    const styleOf = (index: number) => (index === DYED_WEAVE ? this.dyed(dye.from) : this.weaves[index]);
    silk.uFrom.value = styleOf(weave.from);
    silk.uTo.value = styleOf(weave.to);
    silk.uDye.value = this.dyed(dye.to);
    silk.uDyed.value.set(weave.from === DYED_WEAVE ? 1 : 0, weave.to === DYED_WEAVE ? 1 : 0);
    silk.uDyeAt.value.set(dye.at[0], dye.at[1]);
    // Far enough to reach the corner opposite to where it landed.
    silk.uDyeReach.value = Math.hypot(Math.max(dye.at[0], 2 * halfW - dye.at[0]), Math.max(dye.at[1], 2 * halfH - dye.at[1]));
    silk.uDyeSpread.value = dye.spread;
    silk.uThreads.value = frame.threads;
    silk.uButtaFrom.value = this.buttas[frame.weave.from];
    silk.uButtaTo.value = this.buttas[frame.weave.to];
    silk.uHalf.value.set(halfW, halfH);
    silk.uPointer.value.set(...(frame.pointer as [number, number]));
    silk.uPress.value = frame.press;
    silk.uBorderWidth.value = frame.borderWidth;
    const { hung } = frame;
    silk.uHung.value = hung ? 1 : 0;
    if (!hung) {
      silk.uPoints.value = null;
      return;
    }
    silk.uPoints.value = hung.points;
    silk.uGrid.value.set(...(hung.grid as [number, number]));
    silk.uNameAt.value.set(...(hung.nameAt as [number, number, number, number]));
    // The page ends without peacocks: the first weave wears gold coins here.
    if (weave.to === DYED_WEAVE) silk.uButtaFrom.value = silk.uButtaTo.value = this.buttas[COINS];
  }
}
