export const TASSEL_VERTEX = /* glsl */ `
attribute vec3 roots;
attribute vec3 heads;
attribute vec3 tips;
varying vec2 vAt;
varying float vWidth;
varying float vSeed;

/** A knotted bead, a tight neck, then a skirt that opens. */
float outline(float t) {
  float bead = sqrt(max(0.0, 1.0 - pow((t - 0.15) / 0.115, 2.0)));
  float skirt = mix(0.5, 1.0, smoothstep(0.27, 0.8, t)) * step(0.24, t);
  return max(max(bead * 0.78, skirt), 0.12);
}

void main() {
  float t = 0.5 - position.y;
  vSeed = fract(float(gl_InstanceID) * 0.618034);
  // It starts a little above the hem, behind the cloth, so it is seen to be sewn on.
  vec3 from = roots + vec3(0.0, 0.02, -0.012);
  vec3 bend = heads + (heads - roots) * 0.6;
  vec3 at = mix(mix(from, bend, t), mix(bend, tips, t), t);
  vec3 along = mix(bend - from, tips - bend, t);
  vec2 side = normalize(vec2(-along.y, along.x) + vec2(1e-5, 0.0));
  vWidth = outline(t);
  vAt = vec2(position.x * 1.15, t);
  at.xy += side * position.x * 1.15 * 0.058;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}
`;

export const TASSEL_FRAGMENT = /* glsl */ `
uniform vec3 uWarp;
uniform vec3 uWeft;
uniform vec3 uZari;
varying vec2 vAt;
varying float vWidth;
varying float vSeed;

float hash(float x) { return fract(sin(x * 127.1 + vSeed * 311.7) * 43758.5); }
float strands(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }

void main() {
  float t = vAt.y;
  float x = vAt.x / vWidth;
  float edge = (1.0 - abs(x)) / fwidth(x);
  float round_ = sqrt(max(0.0, 1.0 - x * x));

  // Silk: fine strands that each catch the light at their own height.
  float strand = strands(x * 7.0 + 3.0);
  float fine = strands(x * 17.0 + 40.0);
  float sheen = exp(-pow((t - 0.5 - strand * 0.12) * 5.5, 2.0)) * (0.35 + 0.65 * fine);
  vec3 silk = mix(uWeft, uWarp, step(0.72, strand) * 0.7);
  silk *= (0.32 + 0.8 * round_) * (0.62 + 0.6 * fine);
  silk += mix(uWeft, vec3(1.0, 0.93, 0.82), 0.45) * sheen * round_ * 0.62;
  silk *= mix(0.55, 1.0, smoothstep(0.26, 0.42, t));

  // Zari wound round the bead and the neck.
  float wire = 0.5 + 0.5 * sin(t * 190.0 + x * 1.4);
  float spot = exp(-(pow(x + 0.28, 2.0) * 7.0 + pow((t - 0.12) * 17.0, 2.0)));
  vec3 gold = uZari * (0.28 + 0.85 * round_) * (0.72 + 0.42 * wire) + vec3(1.0, 0.9, 0.66) * spot * 0.75;
  float bound = 1.0 - smoothstep(0.29, 0.3, t);

  float ends = 0.93 + 0.07 * strands(x * 9.0 + 80.0);
  float alpha = clamp(edge, 0.0, 1.0) * (1.0 - smoothstep(ends - 0.03, ends, t));
  // What is nearly clear must not hide the tassel behind it.
  if (alpha < 0.35) discard;
  gl_FragColor = vec4(mix(silk, gold, bound), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
