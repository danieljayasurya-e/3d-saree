/** A length of silk with a photo printed in each cell. Lengths are CSS pixels; the ribbon's middle passes through zero. */
export const RIBBON_VERTEX = /* glsl */ `
uniform float uAlong;
uniform vec2 uRoom;
uniform vec2 uCell;
uniform float uTime;
/** Signed speed, about -1 to 1. */
uniform float uSpeed;
uniform vec3 uHand;
uniform float uMiddle;
varying vec2 vUv;
varying vec3 vNormal2;
varying vec3 vAt;

/** Flat and square to the viewer in the middle; it twists and falls away towards both ends. */
vec3 hang(vec2 p) {
  float x = p.x / uRoom.x;
  float far = smoothstep(0.16, 0.95, abs(x));
  float hurry = abs(uSpeed);
  float turn = sign(x) * far * far * 1.15 + uSpeed * 0.32 * sin(x * 5.0 + uTime * 1.4);
  float y = p.y * cos(turn);
  float z = p.y * sin(turn);
  z -= x * x * uRoom.x * 0.62;
  z += sin(x * 9.0 - uTime * 1.6) * (10.0 * far + 46.0 * hurry);
  y += sin(x * 4.2 + uTime * 0.7) * (16.0 * far + 12.0 * hurry) + x * x * uRoom.y * 0.1;
  // The cloth gives a little under the hand.
  vec2 reach = (p - uHand.xy) / (uRoom.y * 0.2);
  z += uHand.z * 26.0 * exp(-dot(reach, reach));
  return vec3(p.x * (1.0 - 0.05 * far), y, z);
}

void main() {
  vUv = uv;
  vec2 p = position.xy * uCell + vec2(uAlong, 0.0);
  vec3 at = hang(p);
  vec3 across = hang(p + vec2(4.0, 0.0)) - at;
  vec3 up = hang(p + vec2(0.0, 4.0)) - at;
  vNormal2 = normalize(cross(across, up));
  vAt = at;
  gl_Position = projectionMatrix * viewMatrix * vec4(at.x, at.y + uRoom.y * uMiddle, at.z, 1.0);
}
`;

export const RIBBON_FRAGMENT = /* glsl */ `
uniform sampler2D uPhoto;
uniform float uPlain;
uniform vec2 uCell;
uniform vec3 uWarp;
uniform vec3 uWeft;
uniform vec3 uZari;
varying vec2 vUv;
varying vec3 vNormal2;
varying vec3 vAt;

float line(float v, float at, float half_) { float w = fwidth(v); return smoothstep(half_ + w, half_ - w, abs(v - at)); }

void main() {
  vec3 normal = normalize(vNormal2);
  if (normal.z < 0.0) normal = -normal;
  vec3 view = normalize(vec3(0.0, 0.0, 1200.0) - vAt);
  float facing = max(0.0, dot(normal, view));
  float shine = pow(max(0.0, dot(normal, normalize(vec3(-0.35, 0.45, 1.0)))), 26.0);

  // Distances in from the edges, as shares of the ribbon's height.
  float fromSide = min(vUv.x, 1.0 - vUv.x) * uCell.x / uCell.y;
  float fromEdge = min(vUv.y, 1.0 - vUv.y);

  // Two colours of silk: the crossing thread shows where the cloth turns away.
  vec3 silk = mix(uWarp, uWeft, pow(1.0 - facing, 1.6) * 0.95);
  silk *= 0.7 + 0.5 * facing + 0.9 * shine;
  float weave = sin(vUv.x * uCell.x * 1.6) * sin(vUv.y * uCell.y * 1.6);
  silk *= 1.0 + 0.05 * weave;

  // Zari: a line, a row of temple points, and a thin line round each photo.
  float along = vUv.x * 14.0;
  float point = abs(fract(along) - 0.5) * 2.0;
  float w = fwidth(fromEdge) + 0.001;
  float gold = line(fromEdge, 0.012, 0.004);
  gold = max(gold, smoothstep(-w, w, (0.052 - 0.028 * point) - fromEdge) * smoothstep(-w, w, fromEdge - 0.02));
  vec2 inside = vec2(fromSide - 0.014, fromEdge - 0.07);
  float frame = min(inside.x, inside.y);
  gold = max(gold, line(frame, -0.004, 0.0022) * step(-0.0075, min(inside.x, inside.y)) * (1.0 - uPlain));
  if (uPlain > 0.5) {
    // Small woven coins on the plain ends.
    vec2 grid = vec2(vUv.x * 4.0, (vUv.y - 0.07) / 0.86 * 6.0);
    vec2 coin = fract(grid + vec2(floor(mod(grid.y, 2.0)) * 0.5, 0.0)) - 0.5;
    float d = abs(coin.x) + abs(coin.y);
    gold = max(gold, smoothstep(0.15, 0.13, d) * step(0.075, d) * step(0.08, fromEdge));
  }
  vec3 zari = uZari * (0.5 + 0.5 * facing + 1.5 * shine);
  vec3 colour = mix(silk, zari, clamp(gold, 0.0, 1.0));

  if (uPlain < 0.5) {
    float aa = fwidth(frame);
    float photoArea = smoothstep(-aa, aa, frame);
    if (photoArea > 0.0) {
      vec2 at = vec2((vUv.x * uCell.x / uCell.y - 0.014) / (uCell.x / uCell.y - 0.028), (vUv.y - 0.07) / 0.86);
      vec3 photo = texture2D(uPhoto, at).rgb;
      // Exactly as photographed when the cloth hangs flat; it only shades where it turns away.
      photo *= mix(0.42, 1.0, smoothstep(0.35, 0.97, facing));
      photo += uZari * shine * (1.0 - smoothstep(0.9, 0.995, facing)) * 0.3;
      colour = mix(colour, photo, photoArea);
    }
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;
