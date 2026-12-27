const BEND = /* glsl */ `
/** Kept in step with bendAt in passage-layout.ts. */
vec2 bendAt(float depth, float here) {
  float there = here + depth;
  return vec2(
    1.7 * (sin(there * 0.15) - sin(here * 0.15) - depth * 0.15 * cos(here * 0.15)),
    0.8 * (sin(there * 0.11 + 1.0) - sin(here * 0.11 + 1.0) - depth * 0.11 * cos(here * 0.11 + 1.0)));
}
`;

const DAYLIGHT = /* glsl */ `
uniform vec3 uZari;
/** What the far end of the roll fades into: dark on the way in, daylight on the way out. */
uniform vec3 uFar;
float haze(float depth) { return 1.0 - exp(-pow(depth / 13.5, 3.2)); }
`;

/** The inside of a rolled saree. The geometry is a flat 1 by 1 grid: across is round the roll, up is along it. */
export const ROLL_VERTEX = /* glsl */ `
uniform float uTravel;
uniform float uRadius;
uniform float uTime;
varying vec2 vCloth;
varying float vDepth;
${BEND}
void main() {
  float angle = uv.x * 6.2831853;
  float depth = 0.15 + 34.0 * uv.y * uv.y;
  float along = depth + uTravel;
  float r = uRadius + 0.2 * sin(angle * 7.0 + along * 0.32 + sin(along * 0.4)) + 0.06 * sin(uTime * 0.7 + along * 0.9 + angle * 2.0);
  vCloth = vec2(angle, along);
  vDepth = depth;
  gl_Position = projectionMatrix * viewMatrix * vec4(vec2(cos(angle), sin(angle)) * r + bendAt(depth, uTravel), -depth, 1.0);
}
`;

export const ROLL_FRAGMENT = /* glsl */ `
uniform vec3 uWarp;
uniform vec3 uWeft;
uniform float uTime;
uniform float uRadius;
varying vec2 vCloth;
varying float vDepth;
${DAYLIGHT}
float folds(vec2 p) {
  return 0.2 * sin(p.x * 7.0 + p.y * 0.32 + sin(p.y * 0.4)) + 0.07 * sin(p.x * 17.0 - p.y * 0.5) + 0.035 * sin(p.x * 31.0 + p.y * 0.8);
}
void main() {
  float e = 0.02;
  float h = folds(vCloth);
  float round_ = (folds(vCloth + vec2(e, 0.0)) - h) / e;
  float along = (folds(vCloth + vec2(0.0, e)) - h) / e;
  float slope = clamp(round_ * 0.32, -1.0, 1.0);

  // Two colours of silk: one shows on one side of every fold, the other on the other.
  vec3 silk = mix(uWarp, uWeft, smoothstep(-0.75, 1.0, slope) * 0.92);
  float lit = 0.36 + 0.52 * smoothstep(-1.0, 1.0, slope) + along * 0.9;
  silk *= lit;
  silk += uWeft * pow(max(0.0, 1.0 - abs(slope - 0.25) * 2.6), 3.0) * 0.4;

  // Flowers in zari between hoops of temple border, which is what makes the speed readable.
  float shine = 0.5 + 0.8 * smoothstep(-0.8, 0.9, slope) + 0.3 * sin(vCloth.x * 5.0 + vCloth.y * 0.6 + uTime * 0.9);
  float gold = 0.0;
  float hoop = mod(vCloth.y, 4.7);
  vec2 grid = vec2(vCloth.x / 6.2831853 * 32.0, vCloth.y / 0.62);
  vec2 cell = fract(grid + vec2(mod(floor(grid.y), 2.0) * 0.5, 0.0)) - 0.5;
  cell.y *= 1.08;
  float r = length(cell);
  float turn = atan(cell.y, cell.x);
  float petal = 0.15 + 0.045 * cos(turn * 10.0);
  float w = fwidth(r) + 0.002;
  float open = step(0.94, hoop);
  gold = max(gold, (smoothstep(petal + w, petal - w, r) * (0.72 + 0.28 * cos(turn * 10.0)) - smoothstep(0.07 + w, 0.07 - w, r) + smoothstep(0.042 + w, 0.042 - w, r)) * open);
  float wz = fwidth(vCloth.y) + 0.001;
  float round2 = vCloth.x / 6.2831853;
  float point = abs(fract(round2 * 72.0) - 0.5) * 2.0;
  float band = smoothstep(-wz, wz, 0.5 + 0.26 * (1.0 - point) - hoop) * smoothstep(-wz, wz, hoop - 0.46);
  band = max(band, smoothstep(wz, -wz, abs(hoop - 0.05) - 0.018));
  band = max(band, smoothstep(wz, -wz, abs(hoop - 0.4) - 0.018));
  vec2 lozenge = vec2(fract(round2 * 48.0) - 0.5, (hoop - 0.225) / 0.3);
  float l = abs(lozenge.x) + abs(lozenge.y);
  float wl = fwidth(l) + 0.002;
  band = max(band, smoothstep(0.42 + wl, 0.42 - wl, l) - smoothstep(0.2 + wl, 0.2 - wl, l) * 0.8);
  gold = max(gold, band * 0.95);
  if (hoop < 0.44) silk = mix(silk, uWeft * lit * 1.25, 0.85);
  gold *= 1.0 - smoothstep(8.0, 15.0, vDepth);

  silk *= 1.0 + 0.07 * sin(vCloth.x * 420.0) * sin(vCloth.y * 190.0) * (1.0 - smoothstep(2.0, 6.0, vDepth));
  vec3 colour = mix(silk, uZari * shine, clamp(gold, 0.0, 1.0));
  // Nearest the viewer the roll is in shadow, so the photos stand clear of it.
  colour *= mix(0.55, 1.15, smoothstep(0.8, 6.5, vDepth));
  colour = mix(colour, uFar, haze(vDepth));
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;

export const HUNG_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uSpeed;
uniform float uSeed;
varying vec2 vUv;
varying float vDepth;
varying float vSlope;
void main() {
  vUv = uv;
  vec3 p = position;
  float wave = uv.x * 5.0 + uTime * 1.3 + uSeed * 2.1;
  p.z += sin(wave) * 0.035 + (1.0 - uv.y) * uSpeed * 0.42 * sin(uv.x * 3.1415);
  vSlope = cos(wave);
  vec4 at = modelViewMatrix * vec4(p, 1.0);
  vDepth = -at.z;
  gl_Position = projectionMatrix * at;
}
`;

/** One photo printed on silk with a line of gold round it. */
export const HUNG_FRAGMENT = /* glsl */ `
uniform sampler2D uPhoto;
uniform float uRatio;
uniform float uHover;
uniform vec3 uWarp;
/** The photos are lit once the visitor has walked through the words. */
uniform float uLamp;
varying vec2 vUv;
varying float vDepth;
varying float vSlope;
${DAYLIGHT}
void main() {
  // Everything is measured in shares of the cloth's height; the cloth is 2 by 3.
  vec2 p = vec2((vUv.x - 0.5) * 2.0 / 3.0, vUv.y - 0.5);
  float inset = min(1.0 / 3.0 - abs(p.x), 0.5 - abs(p.y));
  float w = fwidth(inset) + 0.0005;
  float edge = 0.02;
  float zoom = 1.0 - 0.045 * uHover;
  vec2 at = vUv - 0.5;
  // A photo less tall than the cloth loses a little at its sides.
  at.x *= min(1.0, (2.0 / 3.0) / uRatio);
  vec3 photo = texture2D(uPhoto, at * zoom + 0.5).rgb * (1.0 + 0.05 * vSlope);
  vec3 gold = uZari * (0.75 + 0.35 * vSlope + 0.5 * uHover);
  vec3 colour = mix(uWarp * 0.6, gold, smoothstep(-w, w, inset - 0.006) );
  colour = mix(colour, photo, smoothstep(-w, w, inset - edge));
  colour *= mix(0.22, 1.0, uLamp);
  colour = mix(colour, uFar, haze(vDepth) * 0.92);
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;
