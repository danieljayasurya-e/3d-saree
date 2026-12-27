import { Color, DoubleSide, PlaneGeometry, ShaderMaterial, Vector2, Vector3, type Texture } from "three";
import type { Mix } from "@/lib/mix";
import { RIBBON_MIDDLE, ribbonSize } from "./ribbon-layout";
import { RIBBON_FRAGMENT, RIBBON_VERTEX } from "./ribbon-shader";

/** Plain silk beyond the first and last photo, so the ribbon never ends in view. */
const PLAIN = 4;
const KNOTS = [48, 14] as const;

/** The ribbon's cells and everything they share. */
export class RibbonCloth {
  readonly geometry = new PlaneGeometry(1, 1, ...KNOTS);
  readonly cells: readonly { readonly index: number; readonly material: ShaderMaterial }[];
  private readonly dye = new Color();
  private readonly shared = {
    uRoom: { value: new Vector2(1, 1) },
    uCell: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uSpeed: { value: 0 },
    uMiddle: { value: 0.5 - RIBBON_MIDDLE },
    uHand: { value: new Vector3() },
    uWarp: { value: new Color() },
    uWeft: { value: new Color() },
    uZari: { value: new Color() },
  };

  constructor(photos: readonly Texture[], silk: Mix["silk"]) {
    this.soak(silk, 1);
    this.cells = Array.from({ length: photos.length + PLAIN * 2 }, (_, slot) => {
      const index = slot - PLAIN;
      const photo = photos[index] ?? null;
      const uniforms = { ...this.shared, uAlong: { value: 0 }, uPhoto: { value: photo }, uPlain: { value: photo ? 0 : 1 } };
      return { index, material: new ShaderMaterial({ vertexShader: RIBBON_VERTEX, fragmentShader: RIBBON_FRAGMENT, side: DoubleSide, uniforms }) };
    });
  }

  /** Takes on the colours chosen elsewhere on the page. */
  soak(silk: Mix["silk"], amount: number): void {
    this.shared.uWarp.value.lerp(this.dye.set(silk.warp), amount);
    this.shared.uWeft.value.lerp(this.dye.set(silk.weft), amount);
    this.shared.uZari.value.lerp(this.dye.set(silk.zari), amount);
  }

  setFrame(frame: { width: number; height: number; place: number; speed: number; time: number; hand: readonly [number, number, number] }): void {
    const { tall, cell } = ribbonSize(frame.width, frame.height);
    this.shared.uRoom.value.set(frame.width, frame.height);
    this.shared.uCell.value.set(cell, tall);
    this.shared.uTime.value = frame.time;
    this.shared.uSpeed.value = frame.speed;
    this.shared.uHand.value.set(frame.hand[0], frame.hand[1] - frame.height * this.shared.uMiddle.value, frame.hand[2]);
    this.cells.forEach(({ index, material }) => {
      material.uniforms.uAlong.value = (index - frame.place) * cell;
    });
  }

  dispose(): void {
    this.geometry.dispose();
    this.cells.forEach(({ material }) => material.dispose());
  }
}
