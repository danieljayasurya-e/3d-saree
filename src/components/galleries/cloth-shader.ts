/** What the backdrop and both cloths share: where the pallu is. Lengths are CSS pixels from the top left. */
const PALLU = /* glsl */ `
uniform vec2 uSize;
uniform float uTime;
uniform vec2 uPull;
/** Leading edge, woven end, fringe, and how far the hem trails. */
uniform vec4 uPallu;

float alongPallu(vec2 p) { return dot(p, vec2(-uPull.y, uPull.x)); }
/** The same sum as swayAt in pallu.ts, which cuts the words along this edge. */
float sway(float along) {
  float l = along / uSize.y;
  return uSize.y * (0.024 * sin(l * 2.6 + uTime * 0.9) + 0.01 * sin(l * 6.1 - uTime * 1.3) + 0.26 * uPallu.w * (l - 0.3));
}
`;

/** The day before lies on one side of the pallu and the day after on the other; it shades both. */
const UNDER = /* glsl */ `
float acrossPallu(vec2 p) { return dot(p, uPull) - sway(alongPallu(p)); }
float palluShade(float s) {
  float ahead = max(0.0, uPallu.x - s) / uSize.y;
  float behind = max(0.0, s - uPallu.y) / uSize.y;
  return s < uPallu.x ? 1.0 - 0.6 * exp(-ahead * 13.0) : 1.0 - 0.72 * exp(-behind * 8.0);
}
`;

export const BACKDROP_VERTEX = /* glsl */ `
void main() { gl_Position = vec4(position.xy * 2.0, 0.999, 1.0); }
`;

export const BACKDROP_FRAGMENT = /* glsl */ `
${PALLU}${UNDER}
uniform sampler2D uUpper;
uniform sampler2D uLower;
/** Width over height, then the part of the photo to keep: from its left and from its top. */
uniform vec3 uUpperCrop;
uniform vec3 uLowerCrop;
uniform float uDpr;
uniform bool uTall;
/** Where the photo ends and the hanging silk begins. */
uniform float uSplit;

vec3 photoAt(sampler2D photo, vec3 crop, vec2 p) {
  vec2 room = uTall ? vec2(uSize.x, uSplit) : vec2(uSize.x - uSplit, uSize.y);
  vec2 at = (uTall ? p : p - vec2(uSplit, 0.0)) / room;
  float wide = room.x / room.y;
  vec2 keep = wide > crop.x ? vec2(1.0, crop.x / wide) : vec2(wide / crop.x, 1.0);
  vec2 from = crop.yz * (1.0 - keep) + clamp(at, 0.0, 1.0) * keep;
  return texture2D(photo, vec2(from.x, 1.0 - from.y)).rgb;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  float s = acrossPallu(p);
  vec3 colour = s < (uPallu.x + uPallu.y) * 0.5 ? photoAt(uUpper, uUpperCrop, p) : photoAt(uLower, uLowerCrop, p);
  // Shade for the header, and where the silk hangs in front of the photo.
  colour *= mix(0.42, 1.0, smoothstep(0.0, 150.0, p.y));
  float off = uTall ? uSplit - p.y : p.x - uSplit;
  colour *= 1.0 - 0.6 * exp(-max(0.0, off) / uSize.y * 16.0);
  gl_FragColor = vec4(colour * palluShade(s), 1.0);
  #include <colorspace_fragment>
}
`;

export const CLOTH_VERTEX = /* glsl */ `
${PALLU}
/** 0 the hanging silk of the day before, 1 of the day after, 2 the pallu. */
uniform int uPart;
/** Where the cloth starts and its width once gathered. */
uniform vec2 uAcross;
/** Its first and last pixel along the pleats. */
uniform vec2 uAlong;
uniform float uPleats;
/** How deeply each pleat folds: above 1.57 it tucks under itself. */
uniform float uFold;
/** Extra length beyond the woven end, as a share of the width. */
uniform float uFringe;
uniform vec3 uHand;
varying vec2 vCloth;
varying vec2 vShare;
varying vec2 vPixel;
varying vec3 vNormal_;
varying float vDeep;
const float TAU = 6.2831853;

/**
 * Cloth neither stretches nor shrinks, so a pleat is a meander whose length stays the same however deep it folds:
 * its slope is uFold * sin(phase), and position is that slope summed along the thread (a Bessel series).
 */
vec3 drape(vec2 share, out float gather, out float deep) {
  float u = share.x;
  float along = mix(uAlong.x, uAlong.y, share.y);
  float v = along / uSize.y;
  float seed = float(uPart) * 2.7;
  float phase = TAU * uPleats * u + 1.25 * sin(u * uPleats * 2.1 + seed) + 0.8 * sin(u * uPleats * 0.9 + v * 1.1 + seed)
    + 0.32 * sin(v * 4.3 + u * 17.0 + uTime * 0.5) + 0.5 * sin(v * 1.7 - uTime * 0.28 + seed);
  float w = uFold * (0.86 + 0.2 * sin(u * 23.0 + v * 1.9 + seed) + 0.12 * sin(v * 2.8 + uTime * 0.4 + u * 6.0));
  float w2 = w * w, w3 = w2 * w, w4 = w2 * w2;
  float j0 = 1.0 - w2 / 4.0 + w4 / 64.0 - w4 * w2 / 2304.0;
  float j1 = w / 2.0 - w3 / 16.0 + w4 * w / 384.0;
  float j2 = w2 / 8.0 - w4 / 96.0 + w4 * w2 / 3072.0;
  float j3 = w3 / 48.0 - w4 * w / 768.0;
  float reach = uAcross.y / (TAU * uPleats * max(0.25, j0));
  float x = uAcross.y * u + reach * j2 * sin(2.0 * phase);
  deep = -cos(phase);
  float z = reach * (2.0 * j1 * deep - 0.667 * j3 * cos(3.0 * phase));
  // Creases that run off the pleats at a slant, as in silk that has been folded away.
  float crease = sin(u * uPleats * 9.0 + v * 7.0 + 1.6 * sin(v * 3.0 + u * 8.0));
  z += reach * 0.1 * crease * (0.5 + 0.5 * sin(v * 5.0 + u * 21.0 + seed));
  gather = j0;

  vec2 p;
  if (uPart == 2) {
    float s = uAcross.x + x + sway(along);
    p = uPull * s + vec2(-uPull.y, uPull.x) * along;
  } else {
    // The free edge lifts and settles; the side against the wall hardly moves.
    float loose = smoothstep(0.35, 1.0, u);
    x += uSize.y * 0.012 * loose * (sin(v * 3.4 - uTime * 0.7) + 0.5 * sin(v * 7.3 + uTime * 1.1));
    p = vec2(uAcross.x + x, along + 0.18 * z * (1.0 - share.y));
  }
  vec2 off = (p - uHand.xy) / (uSize.y * 0.17);
  float near = uHand.z * exp(-dot(off, off));
  z += uSize.y * 0.05 * near * (1.0 + 0.35 * sin(length(off) * 7.0 - uTime * 4.0));
  return vec3(p, z);
}

void main() {
  vec2 share = vec2(uv.x * (1.0 + uFringe), 1.0 - uv.y);
  float gather, deep, a, b;
  vec3 at = drape(share, gather, deep);
  vec3 du = drape(share + vec2(0.0012, 0.0), a, b) - at;
  vec3 dv = drape(share + vec2(0.0, 0.004), a, b) - at;
  vNormal_ = cross(du, dv);
  vDeep = deep;
  vShare = share;
  vPixel = at.xy;
  // Distances in the cloth itself, so motifs vanish into a fold and come out the other side.
  vCloth = vec2(share.x * uAcross.y / 0.62, mix(uAlong.x, uAlong.y, share.y));
  float depth = (uPart == 2 ? -0.4 : 0.3) - at.z / uSize.y;
  gl_Position = vec4(at.x / uSize.x * 2.0 - 1.0, 1.0 - at.y / uSize.y * 2.0, clamp(depth, -0.98, 0.98), 1.0);
}
`;

export const CLOTH_FRAGMENT = /* glsl */ `
${PALLU}${UNDER}
struct Silk { vec3 warp; vec3 weft; vec3 zari; };
uniform int uPart;
uniform Silk uSilk;
uniform sampler2D uBorder;
uniform sampler2D uButta;
uniform sampler2D uKalga;
uniform vec2 uAcross;
uniform vec2 uAlong;
/** Width of the woven border. */
uniform float uBand;
uniform bool uTall;
uniform vec3 uHand;
varying vec2 vCloth;
varying vec2 vShare;
varying vec2 vPixel;
varying vec3 vNormal_;
varying float vDeep;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float crisp(float mask) {
  float w = clamp(fwidth(mask) * 0.75, 0.04, 0.5);
  return smoothstep(0.5 - w, 0.5 + w, mask);
}
/** The border drawing, its solid edge at 0. Kept clear of the tile's wrap-around. */
float border(float across, float along) {
  return texture2D(uBorder, vec2(0.006 + clamp(across, 0.0, 1.0) * 0.975, along)).r * step(0.0, across) * step(across, 1.0);
}
float line(float at, float where, float half_) { return step(abs(at - where), half_); }

/** Gold in x; in y, how much of the ground is the border's crossing colour. */
vec2 weaving(float fromEnd, float fromStart, vec2 cloth) {
  float t = fromEnd / uBand;
  float n = cloth.y / uBand;
  float tile = uBand * (uPart == 2 ? 1.5 : 1.75);
  float field = texture2D(uButta, vec2(vCloth.x, -vCloth.y) / tile).r;
  float gold = border(t, n);
  float ground = step(t, 1.0);
  if (uPart != 2) {
    gold = max(gold, field * step(1.15, t));
  } else {
    // The pallu: a border, rows of kalga between gold bars, a second border, then the scattered field.
    gold = max(gold, texture2D(uKalga, vec2(cloth.y, fromEnd - uBand * 1.12) / (uBand * 1.3)).r * step(1.12, t) * step(t, 2.42));
    gold = max(gold, max(line(t, 1.06, 0.03), max(line(t, 2.48, 0.03), line(t, 2.6, 0.015))));
    gold = max(gold, border(t - 2.68, n));
    gold = max(gold, field * step(3.8, t));
    float edge = fromStart / uBand * 1.6;
    gold = max(gold * step(1.0, edge), border(edge, n * 1.6));
    ground = max(step(t, 3.68), step(edge, 1.0));
  }
  return vec2(gold, ground);
}

void main() {
  float s = acrossPallu(vPixel);
  float middle = (uPallu.x + uPallu.y) * 0.5;
  if (uPart == 0 && s > middle) discard;
  if (uPart == 1 && s <= middle) discard;

  vec3 n = normalize(vNormal_);
  bool wrong = n.z < 0.0;
  if (wrong) n = -n;
  vec3 toKey = normalize(vec3(-0.62, -0.5, 0.75));
  vec3 toFill = normalize(vec3(0.75, 0.1, 0.55));
  vec3 eye = vec3(0.0, 0.0, 1.0);
  float hand = uHand.z * exp(-dot(vPixel - uHand.xy, vPixel - uHand.xy) / (uSize.y * uSize.y * 0.03));
  float key = max(0.0, dot(n, toKey));
  float fill = max(0.0, dot(n, toFill));
  // Silk is slubbed: its shine breaks into fine streaks that follow the threads.
  float streak = noise(vec2(vCloth.x * 0.9, vCloth.y * 0.03)) * 0.6 + noise(vec2(vCloth.x * 0.05, vCloth.y * 0.8)) * 0.4;
  float glow = pow(max(0.0, dot(n, normalize(toKey + eye))), 9.0);
  float shine = pow(max(0.0, dot(n, normalize(toKey + eye))), 46.0) * (0.45 + 1.1 * streak);
  float rim = pow(max(0.0, dot(n, normalize(toFill + eye))), 18.0);
  float open = mix(0.2, 1.0, smoothstep(-1.0, 0.55, vDeep));

  float beyond = uPart == 2 ? (vShare.x - 1.0) * uAcross.y / uPallu.z : -1.0;
  if (beyond > 0.0) {
    // The fringe: warp threads knotted in bunches, then left loose.
    float pitch = uBand * 0.13;
    // Loose threads hang: the further from the knot, the more they fall and drift.
    float fall = beyond * beyond * uPallu.z * 0.42;
    float drift = beyond * pitch * (0.9 * sin(vCloth.y * 0.031 + uTime * 1.6) + 0.5 * sin(vCloth.y * 0.083 - uTime * 2.1));
    float lane = (vCloth.y - fall - drift) / pitch;
    float bunch = hash(vec2(floor(lane), 1.0));
    float from = abs(fract(lane) - 0.5) * 2.0;
    float wide = beyond < 0.24 ? mix(1.0, 0.26, smoothstep(0.0, 0.2, beyond)) : mix(0.3, 0.62, smoothstep(0.24, 0.6, beyond));
    float knot = smoothstep(0.075, 0.02, abs(beyond - 0.24));
    wide = max(wide, 0.44 * knot);
    // Seven threads to a bunch, each with its own waver and length.
    float thread = fract(lane) * 7.0 + 0.5 * sin(beyond * 9.0 + bunch * 40.0) * beyond;
    float one = hash(vec2(floor(lane), floor(thread)));
    float round_ = 1.0 - pow(abs(fract(thread) - 0.5) * 2.0, 2.0);
    float loose = smoothstep(0.3, 0.55, beyond);
    float cover = step(from, wide) * step(beyond, 0.72 + 0.28 * one) * mix(1.0, step(0.3, round_), loose);
    if (cover < 0.5) discard;
    vec3 dye = mix(mix(uSilk.warp, uSilk.weft, 0.6), uSilk.zari, max(knot, step(0.62, one)));
    gl_FragColor = vec4(dye * mix(0.55, 1.0, open) * (0.22 + 0.55 * key + 0.5 * round_ * (0.4 + glow) + 0.35 * knot * (1.0 - from)), 1.0);
    #include <colorspace_fragment>
    return;
  }

  float whole = uAcross.y / 0.62;
  float fromEnd = uPart != 2 && uTall ? vCloth.y - uAlong.x : whole - vCloth.x;
  vec2 cloth = uPart != 2 && uTall ? vCloth.yx : vCloth;
  vec2 woven = weaving(fromEnd, vCloth.x, cloth);
  float gold = crisp(woven.x);
  if (uPart != 2 && woven.y < 0.5) {
    // Motifs thin out where the words are.
    float words = uTall ? 1.0 : max(smoothstep(0.17, 0.15, vPixel.y / uSize.y), smoothstep(0.24, 0.46, vPixel.y / uSize.y)) * (1.0 - smoothstep(0.62, 0.86, vPixel.x / uAcross.y));
    gold *= 1.0 - 0.86 * words;
  }

  // Shot silk: the warp faces you and the weft shows where the cloth turns away.
  float turned = smoothstep(0.97, 0.5, n.z);
  vec3 ground = mix(uSilk.warp, uSilk.weft, clamp(turned * 0.62 + 0.3 * hand + (wrong ? 0.55 : 0.0), 0.0, 1.0));
  ground = mix(ground, uSilk.weft * 0.82, woven.y * 0.88);
  float threads = 1.0 + 0.09 * (hash(floor(vCloth * vec2(0.9, 0.45))) - 0.5) + 0.12 * (streak - 0.5);
  // A thread's own colour comes back in its shine; only the sharpest glint is white.
  vec3 sheen = ground * 1.35 + 0.012;
  vec3 silk = ground * threads * (0.1 + 0.72 * key * key + 0.2 * fill) + sheen * (0.75 * glow + 0.3 * rim) + (sheen + 0.055) * shine;

  // Zari is flat gilt strip: each float catches the light by itself.
  float strip = hash(vec2(floor(vCloth.x * 0.22 + floor(vCloth.y * 0.6) * 0.4), floor(vCloth.y * 0.6)));
  vec3 metal = uSilk.zari * (0.2 + 0.62 * key + 0.18 * fill + (0.5 + 0.5 * strip) * glow * 0.75) + (uSilk.zari + 0.25) * shine * (0.35 + strip);
  metal *= wrong ? 0.6 : 1.0;

  vec3 colour = mix(silk, metal, gold) * open * (1.0 + 0.55 * hand);
  if (uPart != 2) {
    // Kept a little dim so the words stay easy to read.
    colour *= 0.86 * palluShade(s);
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;
