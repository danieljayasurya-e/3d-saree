import { HANGING_FRAGMENT, HANGING_VERTEX } from "./hanging/hanging-shader";

/** GLSL spliced into three's physical material: the cloth's shape, and its two-tone silk, zari and loom. */

export const VERTEX_HEAD = /* glsl */ `
uniform float uTime;
uniform float uSweep;
uniform float uPleat;
uniform float uCalm;
uniform float uLift;
uniform vec2 uHalf;
uniform float uGathered;
uniform vec2 uPointer;
uniform float uPress;
uniform vec2 uDyeAt;
uniform float uDyeReach;
uniform float uDyeSpread;
varying vec2 vCloth;
varying float vHeight;

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(dot(hash2(i), f), dot(hash2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(hash2(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
}

/** A wave with a narrow ridge and a broad valley, the way hanging silk folds. */
float crest(float a) {
  return exp(1.15 * sin(a)) * 0.72 - 0.95;
}

vec3 silk(vec2 st, out float depth) {
  // The top edge leads and the hem follows, as if pulled from above.
  float s = clamp(uSweep * 1.4 - (1.0 - st.y) * 0.4, 0.0, 1.0);
  vec2 spread = (st - 0.5) * 2.0 * uHalf;
  float gatheredX = mix(uGathered, uHalf.x, st.x);
  vec2 p = vec2(mix(spread.x, gatheredX, s), spread.y + uLift);

  float t = uTime;
  vec2 q = spread * 0.42;
  float warp = noise(q * vec2(0.55, 0.4) + vec2(t * 0.05, -t * 0.03));
  float along = q.x * 1.25 + q.y * 0.55 + warp * 0.9;
  float folds = 0.30 * crest(along * 3.1 + t * 0.30)
              + 0.13 * crest(along * 6.7 - t * 0.38 + warp * 2.2)
              + 0.035 * crest(along * 15.0 + t * 0.5 + q.y * 2.5)
              + 0.10 * noise(q * 1.7 + vec2(-t * 0.16, t * 0.1));
  float pleats = crest(st.x * 46.0 + warp * 1.2 + sin(st.y * 4.0 + t * 0.5) * 0.35);

  float pleated = s * uPleat;
  float loose = 1.0 - 0.82 * uCalm;
  float z = mix(folds, folds * 0.3 + pleats * 0.11, pleated) * loose;
  // Pleats are shallow but tightly packed, so they shade deeper than their height suggests.
  depth = mix(folds, pleats * 0.42, pleated) * loose;

  float d = distance(p, uPointer);
  z -= uPress * 0.42 * exp(-d * d * 1.6);
  z += uPress * 0.07 * sin(d * 7.0 - t * 5.0) * exp(-d * 1.1);

  // New dye lands with a soft splash that rolls outward ahead of the colour.
  float ring = distance(st * 2.0 * uHalf, uDyeAt) - uDyeSpread * uDyeReach;
  z += 0.16 * exp(-ring * ring * 5.0) * sin(ring * 5.0) * (1.0 - uDyeSpread) * step(0.0001, uDyeSpread);
  return vec3(p, z);
}
${HANGING_VERTEX}`;

export const VERTEX_NORMAL = /* glsl */ `
float silkDepth, unusedDepth;
vec3 silkPoint, silkU, silkV;
if (uHung > 0.5) silkPoint = hang(uv, silkU, silkV, silkDepth);
else {
  silkPoint = silk(uv, silkDepth);
  silkU = silk(uv + vec2(0.0025, 0.0), unusedDepth) - silkPoint;
  silkV = silk(uv + vec2(0.0, 0.0025), unusedDepth) - silkPoint;
}
vec3 objectNormal = normalize(cross(silkU, silkV));
vCloth = uv * 2.0 * uHalf;
vHeight = silkDepth;
`;

export const VERTEX_POSITION = /* glsl */ `vec3 transformed = silkPoint;`;

export const FRAGMENT_HEAD = /* glsl */ `
struct Weave { vec3 warp; vec3 weft; vec3 zari; float tile; };
uniform Weave uFrom;
uniform Weave uTo;
uniform sampler2D uButtaFrom;
uniform sampler2D uButtaTo;
uniform sampler2D uBorder;
uniform float uWipe;
uniform float uLoom;
uniform vec2 uHalf;
uniform float uBorderWidth;
uniform Weave uDye;
uniform vec2 uDyed;
uniform vec2 uDyeAt;
uniform float uDyeReach;
uniform float uDyeSpread;
uniform float uThreads;
varying vec2 vCloth;
varying float vHeight;

/** Keeps sampling clear of the tile's wrap-around, which showed as a dotted seam. */
float inset(float x) {
  return 0.006 + clamp(x, 0.0, 1.0) * 0.975;
}

float thread(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(12.9, 78.2)), dot(i + vec2(1, 0), vec2(12.9, 78.2)),
                          dot(i + vec2(0, 1), vec2(12.9, 78.2)), dot(i + vec2(1, 1), vec2(12.9, 78.2)))) * 43758.5);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

/** Redraws a mask's edge about one pixel wide, however far the camera zooms in. */
float crisp(float mask) {
  float w = clamp(fwidth(mask) * 0.75, 0.04, 0.5);
  return smoothstep(0.5 - w, 0.5 + w, mask);
}
${HANGING_FRAGMENT}`;

/** Runs after the normal is known, before three builds the lighting from these factors. */
export const FRAGMENT_SURFACE = /* glsl */ `
{
  float height = vCloth.y / (2.0 * uHalf.y);

  // The next weave rises from the hem row by row, as cloth grows on a loom.
  float ragged = (thread(vCloth * vec2(9.0, 0.0)) - 0.5) * 0.03;
  float front = uWipe * 1.12 - 0.06 - height + ragged;
  float rewoven = smoothstep(-0.004, 0.004, front);
  float working = exp(-front * front * 9000.0) * step(0.001, uWipe) * step(uWipe, 0.999);

  // The threads themselves: each cell is one crossing, with the warp or the weft on top.
  vec2 grid = vCloth * uThreads;
  vec2 cell = floor(grid), at = fract(grid) - 0.5;
  // Fades out before threads get thinner than a pixel, which would shimmer.
  vec2 thin = fwidth(grid);
  float detail = 1.0 - smoothstep(0.32, 0.72, max(thin.x, thin.y));
  float warpOnTop = mod(cell.x + cell.y, 2.0);
  float chance = hash(cell);
  float tone = mix(hash(vec2(cell.y, 7.0)), hash(vec2(cell.x, 3.0)), warpOnTop) - 0.5;

  // Dye wicks along single threads, so it arrives thread by thread behind a dark wet edge.
  float wick = (thread(vCloth * 2.2) - 0.5) * 0.9 + (thread(vCloth * vec2(42.0, 2.5)) + thread(vCloth * vec2(2.5, 42.0)) - 1.0) * 0.42;
  float soaked = uDyeSpread * (uDyeReach + 1.2) - 0.6 - distance(vCloth, uDyeAt) + wick;
  float dyed = max(smoothstep(-0.03, 0.03, soaked - chance * 0.3 * detail), step(0.9999, uDyeSpread));
  float wet = exp(-soaked * soaked * 9.0) * step(0.0001, uDyeSpread) * step(uDyeSpread, 0.9999) * max(uDyed.x, uDyed.y);
  Weave from = Weave(mix(uFrom.warp, uDye.warp, dyed * uDyed.x), mix(uFrom.weft, uDye.weft, dyed * uDyed.x), mix(uFrom.zari, uDye.zari, dyed * uDyed.x), uFrom.tile);
  Weave to = Weave(mix(uTo.warp, uDye.warp, dyed * uDyed.y), mix(uTo.weft, uDye.weft, dyed * uDyed.y), mix(uTo.zari, uDye.zari, dyed * uDyed.y), uTo.tile);

  // Shot silk: warp and weft dominate at different angles.
  vec3 eye = normalize(vViewPosition);
  float turn = dot(normal, normalize(eye + vec3(0.55, 0.25, 0.0)));
  float crossing = smoothstep(0.82, 0.54, turn);
  vec3 weft = mix(from.weft, to.weft, rewoven);
  vec3 warpColour = mix(from.warp, to.warp, rewoven);
  vec3 zari = mix(from.zari, to.zari, rewoven);
  // Colours never blur together: each thread shows one or the other, and the eye does the mixing.
  float turnsAt = 0.18 + 0.32 * warpOnTop + 0.32 * chance;
  float shows = mix(crossing, smoothstep(turnsAt - 0.18, turnsAt + 0.18, crossing), detail * 0.8);
  vec3 cloth = mix(warpColour, weft, shows);
  float across = mix(at.y, at.x, warpOnTop);
  float roundness = 1.0 - 4.0 * across * across;
  float fibre = 1.0 + detail * (0.34 * tone + 0.42 * (roundness - 0.62));
  cloth *= fibre;
  float shade = mix(0.24, 1.12, smoothstep(-0.46, 0.3, vHeight));
  cloth *= shade * (1.0 - 0.55 * wet);

  // Hung up, it shows a border down both sides.
  float side = mix(vCloth.x, min(vCloth.x, 2.0 * uHalf.x - vCloth.x), uHung) / uBorderWidth;
  float hem = vCloth.y / uBorderWidth;
  float sideGold = texture2D(uBorder, vec2(inset(side), vCloth.y / uBorderWidth)).r * step(side, 1.0);
  float hemGold = texture2D(uBorder, vec2(inset(hem), vCloth.x / uBorderWidth)).r * step(hem, 1.0) * step(1.0, side);
  float field = step(1.12, side) * step(1.12, hem);
  // Offset so the field starts between rows and never slices a motif.
  vec2 butta = vCloth - 1.12 * uBorderWidth;
  float room = 2.0 * (uHalf.x - 1.12 * uBorderWidth), tileFrom = fitted(uFrom.tile, room), tileTo = fitted(uTo.tile, room);
  float motif = mix(texture2D(uButtaFrom, butta / tileFrom + 0.28).r,
                    texture2D(uButtaTo, butta / tileTo + 0.28).r, rewoven);
  motif *= clearOfName(butta / tileTo + 0.28, tileTo, vec2(1.12 * uBorderWidth - 0.28 * tileTo));
  float gold = crisp(max(max(max(sideGold, hemGold), motif * field), wovenName(vCloth)));
  // Borders are woven on the weft colour, as in a contrast-border Kanjivaram.
  cloth = mix(weft * 0.8 * fibre * mix(0.7, 1.0, shade), cloth, step(1.0, min(side, hem)));

  // On the loom: bare warp threads above the line where the weft has reached.
  float strands = vCloth.x * 15.0;
  float strand = abs(fract(strands) - 0.5) * 2.0;
  float soft = fwidth(strands) * 2.0;
  float reached = uLoom * 1.1 - 0.05 - height + (thread(vec2(floor(strands), 3.0)) - 0.5) * 0.012;
  float woven = smoothstep(-0.003, 0.003, reached);
  float beating = exp(-reached * reached * 5000.0) * step(uLoom, 0.999) * step(0.001, uLoom);
  float bare = 1.0 - smoothstep(0.26, 0.26 + soft, strand);
  vec3 threadColour = mix(from.warp, from.zari, step(0.86, fract(floor(strands) * 0.381))) * (1.5 - strand * 2.2);
  gold *= woven;
  cloth = mix(threadColour * 1.35, cloth, woven);
  vec2 rim = min(vCloth, 2.0 * uHalf - vCloth) / fwidth(vCloth);
  diffuseColor.a = mix(bare, 1.0, woven) * clamp(min(rim.x, rim.y), 0.0, 1.0);

  gold = max(gold, max(working, beating * woven));

  // Zari is a fine gold strip wound on silk: long floats across the cloth, each catching its own light.
  float strip = hash(vec2(floor(grid.x / 5.0 + cell.y * 0.4), cell.y));
  float stripRound = 1.0 - 4.0 * at.y * at.y;
  vec3 metal = zari * mix(1.0, 1.35, uHung) * (1.15 + detail * (mix(0.7, 0.35, uHung) * (strip - 0.5) + 0.5 * (stripRound - 0.62)));
  diffuseColor.rgb = mix(cloth, metal, gold);
  roughnessFactor = mix(mix(0.36, 0.16, wet), 0.24, gold);
  // A little metalness tints the silk's own highlights, so folds glow in colour instead of going grey.
  metalnessFactor = mix(0.38, 0.86, gold);

  // Relief: threads are round, and gold stands proud of the silk.
  vec2 silkTilt = mix(vec2(at.x * 0.35, at.y), vec2(at.x, at.y * 0.35), warpOnTop) * 0.55;
  vec2 goldTilt = vec2((strip - 0.5) * 0.5, at.y * 0.8);
  vec2 tilt = mix(silkTilt, goldTilt, gold) * detail * woven;
  vec2 edge = clamp(vec2(dFdx(gold), dFdy(gold)), -0.6, 0.6);
  normal = normalize(normal + tbn[0] * tilt.x + tbn[1] * tilt.y - vec3(edge, 0.0) * 0.8);
}
`;
