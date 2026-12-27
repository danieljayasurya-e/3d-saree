import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import type { WeaveStyle } from "../silk-material";
import { MAX_TASSELS, type HangingCloth } from "./hanging-cloth";
import { TASSEL_FRAGMENT, TASSEL_VERTEX } from "./tassel-shader";

const PARTS = ["roots", "heads", "tips"] as const;

/** Knotted silk along the hem, each one swinging by itself. One strip of triangles, repeated by the graphics card. */
export class TasselRow extends Mesh<InstancedBufferGeometry, ShaderMaterial> {
  constructor() {
    const strip = new PlaneGeometry(2, 1, 2, 14);
    const geometry = new InstancedBufferGeometry();
    geometry.index = strip.index;
    geometry.instanceCount = 0;
    geometry.setAttribute("position", strip.getAttribute("position"));
    for (const part of PARTS) geometry.setAttribute(part, new InstancedBufferAttribute(new Float32Array(MAX_TASSELS * 3), 3).setUsage(DynamicDrawUsage));
    super(
      geometry,
      new ShaderMaterial({
        vertexShader: TASSEL_VERTEX,
        fragmentShader: TASSEL_FRAGMENT,
        transparent: true,
        uniforms: { uWarp: { value: new Color() }, uWeft: { value: new Color() }, uZari: { value: new Color() } },
      }),
    );
    this.frustumCulled = false;
    this.renderOrder = 1;
  }

  follow(cloth: HangingCloth | null, { warp, weft, zari }: WeaveStyle): void {
    const { geometry, material } = this;
    geometry.instanceCount = cloth?.tassels.count ?? 0;
    if (!cloth) return;
    for (const part of PARTS) {
      const attribute = geometry.getAttribute(part) as InstancedBufferAttribute;
      (attribute.array as Float32Array).set(cloth.tassels[part]);
      attribute.needsUpdate = true;
    }
    material.uniforms.uWarp.value.set(warp);
    material.uniforms.uWeft.value.set(weft);
    material.uniforms.uZari.value.set(zari);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
