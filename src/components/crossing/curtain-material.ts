import { Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, ShaderMaterial, Vector2, type Texture } from "three";
import type { DyeBath } from "@/lib/colourway";
import type { Mix } from "@/lib/mix";
import { CURTAIN_FRAGMENT, CURTAIN_VERTEX } from "./curtain-shader";
import type { LoomView } from "./loom";
import { COLS, ROWS } from "./silk-field";

export interface CurtainFrame {
  readonly view: LoomView;
  readonly bath: DyeBath;
  /** Where the dye landed, in canvas pixels. */
  readonly dyeAt: readonly [number, number];
  readonly size: readonly [number, number];
  readonly pitch: number;
  readonly time: number;
  readonly open: number;
}

/** The curtain of silk, drawn from the loom's grid. */
export class CurtainMaterial extends ShaderMaterial {
  private readonly grid = new Uint16Array(COLS * ROWS * 4);
  private readonly field: DataTexture;
  private readonly dyes = new Map<string, { warp: Color; weft: Color; zari: Color }>();

  constructor(butta: Texture) {
    super({
      vertexShader: CURTAIN_VERTEX,
      fragmentShader: CURTAIN_FRAGMENT,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      uniforms: {
        uFrom: { value: null },
        uTo: { value: null },
        uSpread: { value: 1 },
        uDyeAt: { value: new Vector2() },
        uSize: { value: new Vector2() },
        uPitch: { value: 12 },
        uTime: { value: 0 },
        uField: { value: null },
        uButta: { value: butta },
        uHand: { value: new Vector2() },
        uPresent: { value: 0 },
        uOpen: { value: 0 },
        uFree: { value: 0 },
      },
    });
    this.field = new DataTexture(this.grid, COLS, ROWS, RGBAFormat, HalfFloatType);
    this.field.minFilter = LinearFilter;
    this.field.magFilter = LinearFilter;
    this.uniforms.uField.value = this.field;
  }

  /** Colours are converted once per mix, then reused every frame. */
  private dyed({ id, silk }: Mix) {
    const known = this.dyes.get(id) ?? { warp: new Color(silk.warp), weft: new Color(silk.weft), zari: new Color(silk.zari) };
    this.dyes.set(id, known);
    return known;
  }

  setFrame({ view, bath, dyeAt, size, pitch, time, open }: CurtainFrame): void {
    const { uniforms, grid } = this;
    const { bend, woven, fresh } = view.field;
    for (let i = 0; i < bend.length; i += 1) {
      grid[i * 4] = DataUtils.toHalfFloat(bend[i]);
      grid[i * 4 + 1] = DataUtils.toHalfFloat(woven[i]);
      grid[i * 4 + 2] = DataUtils.toHalfFloat(fresh[i]);
    }
    this.field.needsUpdate = true;
    uniforms.uFrom.value = this.dyed(bath.from);
    uniforms.uTo.value = this.dyed(bath.mix);
    uniforms.uSpread.value = bath.spread;
    uniforms.uDyeAt.value.set(...dyeAt);
    uniforms.uSize.value.set(...size);
    uniforms.uPitch.value = pitch;
    uniforms.uTime.value = time;
    uniforms.uHand.value.set(view.shuttle.u * size[0], view.shuttle.v * size[1]);
    uniforms.uPresent.value = view.shuttle.shown;
    uniforms.uOpen.value = open;
    uniforms.uFree.value = view.free;
  }

  override dispose(): void {
    this.field.dispose();
    super.dispose();
  }
}
