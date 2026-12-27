/** GLSL for silk whose shape comes from the physics instead of from waves. Spliced into silk-shader.ts, whose `noise` and `crest` it uses. */
export const HANGING_VERTEX = /* glsl */ `
uniform float uHung;
uniform highp sampler2D uPoints;
uniform vec2 uGrid;

vec4 spline(float t) {
  float s = 1.0 - t;
  return vec4(s * s * s, 3.0 * t * t * t - 6.0 * t * t + 4.0, -3.0 * t * t * t + 3.0 * t * t + 3.0 * t + 1.0, t * t * t) / 6.0;
}
vec4 slope(float t) {
  return vec4(-3.0 * (1.0 - t) * (1.0 - t), 9.0 * t * t - 12.0 * t, -9.0 * t * t + 6.0 * t + 3.0, 3.0 * t * t) / 6.0;
}
/** Creases finer than the net: silk remembers how it was folded. */
float creases(vec2 q) {
  return 0.013 * crest(q.x * 8.0 + noise(q * vec2(0.9, 0.5)) * 3.4) + 0.03 * noise(q * vec2(2.4, 0.9)) + 0.008 * noise(q * 6.0);
}

mat4 fourAcross(ivec2 at) {
  return mat4(texelFetch(uPoints, at, 0), texelFetch(uPoints, at + ivec2(1, 0), 0), texelFetch(uPoints, at + ivec2(2, 0), 0), texelFetch(uPoints, at + ivec2(3, 0), 0));
}

/** A smooth surface through the net's points, and the directions along and up it. */
vec3 hang(vec2 st, out vec3 along, out vec3 up, out float depth) {
  vec2 at = vec2(st.x, 1.0 - st.y) * (uGrid - 3.0);
  vec2 cell = min(floor(at), uGrid - 4.0);
  ivec2 corner = ivec2(cell);
  vec4 wx = spline(at.x - cell.x), wy = spline(at.y - cell.y), sx = slope(at.x - cell.x), sy = slope(at.y - cell.y);
  mat4 r0 = fourAcross(corner), r1 = fourAcross(corner + ivec2(0, 1)), r2 = fourAcross(corner + ivec2(0, 2)), r3 = fourAcross(corner + ivec2(0, 3));
  mat4 rows = mat4(r0 * wx, r1 * wx, r2 * wx, r3 * wx);
  vec3 p = (rows * wy).xyz;
  along = (mat4(r0 * sx, r1 * sx, r2 * sx, r3 * sx) * wy).xyz * (uGrid.x - 3.0);
  up = -(rows * sy).xyz * (uGrid.y - 3.0);

  // Valleys lie in shade: compare with the cloth a little way off on either side.
  ivec2 last = ivec2(uGrid) - 1;
  ivec2 here = corner + 1;
  float beside = 0.5 * (texelFetch(uPoints, ivec2(min(here.x + 3, last.x), here.y), 0).z + texelFetch(uPoints, ivec2(max(here.x - 3, 0), here.y), 0).z);

  vec2 size = 2.0 * uHalf, q = st * size;
  vec3 out_ = normalize(cross(along, up));
  float crease = creases(q);
  along += out_ * (creases(q + vec2(0.02, 0.0)) - crease) / 0.02 * size.x;
  up += out_ * (creases(q + vec2(0.0, 0.02)) - crease) / 0.02 * size.y;
  depth = clamp((p.z - beside) * 1.5, -0.3, 0.3) + crease * 5.0 + 0.02;
  return p + out_ * crease;
}
`;

export const HANGING_FRAGMENT = /* glsl */ `
uniform float uHung;
uniform sampler2D uName;
/** The woven name: its middle, and half its size, on the cloth. */
uniform vec4 uNameAt;

/** Repeats stretch a little, so that whole motifs fit between the two borders. */
float fitted(float tile, float room) {
  return mix(tile, room / (max(0.0, floor(room / tile + 0.06)) + 0.44), uHung);
}
float wovenName(vec2 cloth) {
  vec2 at = (cloth - uNameAt.xy) / uNameAt.zw;
  return texture2D(uName, at * 0.5 + 0.5).r * step(max(abs(at.x), abs(at.y)), 1.0) * uHung;
}
/** Motifs keep clear of the name, whole ones at a time: each belongs to the middle of its tile, to a corner, or is a dot halfway between. */
float clearOfName(vec2 grid, float tile, vec2 offset) {
  vec2 off = abs(fract(grid) - 0.5);
  vec2 dot_ = floor(grid * 2.0) * 0.5 + 0.25;
  vec2 middle = distance(grid, dot_) < 0.11 ? dot_ : off.x + off.y < 0.5 ? floor(grid) + 0.5 : floor(grid + 0.5);
  middle = middle * tile + offset;
  vec2 away = abs(middle - uNameAt.xy) - uNameAt.zw - tile * 0.2;
  return max(step(0.0, max(away.x, away.y)), 1.0 - uHung);
}
`;
