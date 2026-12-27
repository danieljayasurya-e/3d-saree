/** A curtain of reeled silk. Every strand is a flat bundle of filaments, lit the way hair and silk are: along its length. */

export const CURTAIN_VERTEX = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const CURTAIN_FRAGMENT = /* glsl */ `
struct Dye { vec3 warp; vec3 weft; vec3 zari; };
uniform Dye uFrom;
uniform Dye uTo;
uniform float uSpread;
uniform vec2 uDyeAt;
uniform vec2 uSize;
/** Width of one strand, in pixels. */
uniform float uPitch;
uniform float uTime;
/** Red: sideways push. Green: woven. Blue: freshly woven. */
uniform sampler2D uField;
uniform sampler2D uButta;
uniform vec2 uHand;
uniform float uPresent;
/** How far the strands have dropped from the beam. */
uniform float uOpen;
/** 1 once the cloth hangs free. */
uniform float uFree;
/** A thread in the cloth, as a share of a loose strand. */
const float FINE = 0.36;

float hash(float n) { return fract(sin(n * 91.345) * 47453.545); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}

/** Large soft folds. x and y are its slopes, z its height. */
vec3 folds(vec2 p) {
  float t = uTime;
  vec2 q = p / uSize.y;
  float a = q.x * 5.2 + q.y * 1.7 + sin(q.y * 3.1 + t * 0.35) * 0.55 + t * 0.32;
  float b = q.x * 11.0 - q.y * 2.6 + sin(q.y * 5.0 - t * 0.5) * 0.7 - t * 0.41;
  float swell = 1.0 + 0.9 * uFree;
  float height = (sin(a) * 0.62 + sin(b) * 0.3) * swell;
  float across = (cos(a) * 0.62 * 5.2 + cos(b) * 0.3 * 11.0) * swell * 0.11;
  float along = (cos(a) * 0.62 * (1.7 + 1.7 * cos(q.y * 3.1 + t * 0.35)) - cos(b) * 0.3 * (2.6 - 3.5 * cos(q.y * 5.0 - t * 0.5))) * swell * 0.16;
  return vec3(across, along, height);
}

/** Light on a bundle of filaments. It gathers where the bundle turns square to the light, never at one point. */
vec3 satin(vec3 dye, vec3 along, vec3 normal, float grain, vec2 pixel, float metal, float gloss) {
  vec3 view = vec3(0.0, 0.0, 1.0);
  vec3 key = normalize(vec3(-0.35, -0.62, 0.85));
  vec2 reach = (uHand - pixel) / uSize.y;
  vec3 hand = normalize(vec3(reach * 1.5, 0.42));
  float near = exp(-dot(reach, reach) * 5.0) * uPresent;
  vec3 half1 = normalize(key + view), half2 = normalize(hand + view);
  float t1 = dot(along, half1), t2 = dot(along, half2);
  float s1 = sqrt(max(0.0, 1.0 - t1 * t1)), s2 = sqrt(max(0.0, 1.0 - t2 * t2));
  float facing = 0.45 + 0.55 * max(0.0, dot(normal, key));
  float glow = pow(s1, 26.0) * facing + pow(s2, 16.0) * near * 0.9;
  float gleam = pow(s1, 150.0) * facing + pow(s2, 120.0) * near;
  vec3 colour = dye * (0.1 + 0.22 * facing) + dye * 2.3 * glow * (0.6 + 0.8 * grain);
  // The brightest thread is nearly white, tinted by the dye.
  vec3 pale = mix(vec3(dot(dye, vec3(0.33))) + 0.24, dye * 2.2, 0.42);
  return colour + pale * gleam * (0.2 + 1.5 * grain * grain) * mix(0.75, 1.5, metal) * gloss;
}

struct Strand { float on; float s; float id; float lift; };

/** The strand on top at this point, out of the neighbours that may reach it. */
Strand strandAt(vec2 p, float pitch, float closed, float layer) {
  Strand best = Strand(0.0, 0.0, 0.0, -1.0);
  float home = floor(p.x / pitch + layer * 0.5);
  float down = p.y / uSize.y;
  for (float k = -1.0; k <= 1.0; k += 1.0) {
    float id = home + k;
    float seed = id + layer * 211.0;
    float loose = 1.0 - closed;
    float wander = (noise(vec2(seed * 7.1, down * 1.7 + uTime * 0.07)) - 0.5) * 1.3;
    float centre = (id + 0.5 - layer * 0.5) * pitch + wander * pitch * loose * smoothstep(0.0, 0.2, down);
    // A flat bundle turns as it hangs, so it shows now its face and now its edge.
    float face = 0.62 + 0.38 * noise(vec2(seed * 5.3, down * 2.2 + uTime * 0.05));
    float end = (0.93 + 0.06 * hash(seed)) * uOpen;
    float tip = smoothstep(end + 0.005, end - 0.1, down);
    float wide = pitch * mix(0.78 * face, 0.505, closed) * mix(0.1, 1.0, tip) * step(down, end);
    float s = wide > 0.3 ? (p.x - centre) / wide : 9.0;
    float cover = clamp((1.0 - abs(s)) * wide + 0.5, 0.0, 1.0) * step(0.3, wide);
    float lift = sqrt(max(0.0, 1.0 - s * s)) * 0.6 + hash(seed) * loose;
    if (cover > 0.01 && lift > best.lift) best = Strand(cover, clamp(s, -1.0, 1.0), seed, lift);
  }
  return best;
}

vec3 warpColour(Strand strand, float pitch, vec2 pixel, vec3 dye, vec3 fold, float bow, float closed) {
  float down = pixel.y / uSize.y;
  float filament = noise(vec2(strand.s * pitch * 0.5 + strand.id * 17.0, down * 3.0));
  float fine = noise(vec2(strand.s * pitch * 1.1 + strand.id * 31.0, down * 5.0));
  float grain = mix(filament, fine, 0.45);
  // Neighbours bend almost alike, so their shine joins into one wavering band across the curtain.
  float x = pixel.x / uSize.y;
  float wave = 0.3 + sin(down * 10.5 + sin(x * 4.2 + uTime * 0.3) * 1.3 + uTime * 0.55) * 0.75 + (noise(vec2(strand.id * 2.3, down * 3.0 - uTime * 0.12)) - 0.5) * 0.55;
  float slope = mix(wave, fold.y * 0.8 + 0.12, closed) + bow * 0.22 + (grain - 0.5) * 0.3;
  vec3 along = normalize(vec3(0.0, 1.0, slope));
  vec3 normal = normalize(vec3(strand.s * 0.9 - fold.x, -slope, 1.0));
  vec3 colour = satin(dye, along, normal, grain, pixel, 0.0, mix(1.0, 0.3, closed));
  return colour * mix(mix(0.3, 0.82, closed), 1.0, sqrt(max(0.0, 1.0 - strand.s * strand.s * 0.92)));
}

vec3 linearOut(vec3 c) {
  c = c / (1.0 + max(vec3(0.0), c - 0.7) * 0.55);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 uv = pixel / uSize;
  vec4 field = texture2D(uField, uv);
  float woven = field.g;
  float closed = smoothstep(0.35, 0.85, woven);
  vec3 fold = folds(pixel);

  // The hand parts loose strands and dents finished cloth.
  vec2 away = pixel - uHand;
  float grip = uSize.y * 0.13;
  float part = exp(-dot(away, away) / (grip * grip)) * uPresent;
  float aside = field.r * uSize.x + part * (1.0 - closed) * grip * 0.42 * away.x / (abs(away.x) + grip * 0.16);
  aside += uFree * sin(uv.y * 6.0 + uTime * 0.9) * uv.y * uPitch * 1.2;
  fold.xy += part * closed * away / grip * 1.4;
  vec2 p = vec2(pixel.x - aside, pixel.y);

  // New dye wicks outward from where it landed.
  float wick = (noise(vec2(p.x / uPitch, 3.0)) - 0.5) * 0.24 + (noise(p / uPitch * 0.4) - 0.5) * 0.1;
  float soaked = smoothstep(-0.02, 0.02, uSpread * 3.4 - length(pixel - uDyeAt) / uSize.y - 0.2 + wick);
  if (uSpread >= 1.0) soaked = 1.0;
  Dye dye = Dye(mix(uFrom.warp, uTo.warp, soaked), mix(uFrom.weft, uTo.weft, soaked), mix(uFrom.zari, uTo.zari, soaked));

  // Wound into the cloth, each strand is drawn down to a fine thread.
  float pitch = uPitch * (closed > 0.5 ? FINE : 1.0);
  Strand front = strandAt(p, pitch, closed, 0.0);
  float alpha = 0.0;
  vec3 colour = vec3(0.0);

  if (closed < 1.0) {
    // Their shadow on the wall, then a deeper row of strands behind.
    Strand shadow = strandAt(p - vec2(uPitch * 0.5, 0.0), pitch, closed, 0.0);
    alpha = 0.3 * shadow.on;
    Strand rear = strandAt(p, pitch, closed, 1.0);
    vec3 deep = warpColour(rear, pitch, pixel, dye.warp, fold, 0.0, closed) * 0.42;
    colour = mix(colour, deep, rear.on);
    alpha = mix(alpha, 1.0, rear.on);
  }

  // The weft, row by row. Each pick reaches a little further or falls a little short, so an edge frays.
  float fine = uPitch * FINE;
  float high = fine * 0.92;
  float sag = fold.z * uPitch * 0.16;
  float row = floor((p.y + sag) / high);
  float across = fract((p.y + sag) / high) * 2.0 - 1.0;
  float reached = texture2D(uField, vec2(uv.x + (hash(row * 3.1) - 0.5) * 0.2, (row + 0.5) * high / uSize.y)).g;
  float here = smoothstep(0.0, 0.06, reached - 0.18 - 0.5 * hash(row * 7.7)) * step((row + 0.5) * high, uSize.y * 0.885 * uOpen);

  float column = floor(p.x / fine);
  bool under = mod(column + row, 2.0) < 0.5;
  float inCell = fract(p.x / fine) * 2.0 - 1.0;

  // Gold: temple points along the end piece, and a peacock wherever the pattern asks for one.
  float point = abs(fract(p.x / (uPitch * 6.0)) - 0.5) * 0.09;
  float down = p.y / uSize.y;
  float hem = smoothstep(-0.004, 0.004, down - 0.76 - point) * smoothstep(-0.002, 0.002, abs(down - 0.858) - 0.006);
  float tile = max(uSize.y * 0.5, uPitch * 23.0);
  float butta = texture2D(uButta, vec2(p.x, -p.y) / tile + vec2(0.18, 0.06)).r * step(down, 0.67);
  float soft = clamp(fwidth(butta), 0.06, 0.5);
  float motif = smoothstep(0.5 - soft, 0.5 + soft, butta) * smoothstep(0.55, 0.9, woven);
  float gold = max(hem, motif);

  float warpTop = under ? 1.0 : 0.0;
  // Gold floats over several strands at a time, so it hides nearly all of them.
  float floated = max(motif, hem);
  warpTop *= 1.0 - floated;
  vec3 warpLit = warpColour(front, pitch, pixel, dye.warp, fold, across * 0.75 * here, closed);

  // Shot silk: tilt it one way and it is the warp's colour, the other way the weft's.
  float turned = smoothstep(-0.38, 0.38, fold.x + fold.y * 0.35 + (uHand.x - pixel.x) / uSize.x * 0.5 * uPresent);
  warpLit *= mix(1.0, mix(2.0, 0.42, turned), closed);

  float grainW = mix(noise(vec2(p.x / uPitch * 0.5 + row * 13.0, across * fine * 0.62 + row * 19.0)), noise(vec2(p.x / uPitch, across * fine * 1.3 + row * 7.0)), 0.45);
  vec3 weftDye = mix(dye.weft, dye.zari * 1.15, gold);
  float bow = under ? 0.0 : inCell * 0.28 * (1.0 - gold);
  float slopeW = 0.16 - fold.x * 0.9 + bow + (grainW - 0.5) * 0.34;
  vec3 alongW = normalize(vec3(1.0, 0.0, slopeW));
  vec3 weftLit = satin(weftDye, alongW, normalize(vec3(-slopeW, across * 0.8 - fold.y, 1.0)), grainW, pixel, gold, mix(0.3, 1.0, gold));
  weftLit *= mix(0.8, 1.0, sqrt(max(0.0, 1.0 - across * across * 0.9))) * mix(mix(0.2, 1.45, turned), 1.25, gold);
  float gapW = clamp((1.0 - abs(across)) * high * 0.5 + 0.35, 0.0, 1.0);

  // Lay them over each other: the weft passes behind every other strand.
  vec3 lower = under ? weftLit * 0.45 : warpLit * mix(1.0, 0.5, here);
  float lowerOn = under ? here * gapW : front.on;
  vec3 upper = under ? warpLit : weftLit;
  float upperOn = under ? front.on * mix(1.0, warpTop, here) : here * gapW;
  if (under && floated > 0.5) { lower = warpLit; lowerOn = front.on; upper = weftLit; upperOn = here * gapW; }
  colour = mix(colour, lower, lowerOn);
  alpha = max(alpha, lowerOn);
  colour = mix(colour, upper, upperOn);
  alpha = max(alpha, upperOn);

  // At arm's length the two colours run together, though each thread keeps its own.
  colour = mix(colour, mix(warpLit, weftLit, 0.5), 0.45 * here * front.on * (1.0 - gold));

  // Folds shade the cloth as a whole, and new cloth is still catching the light.
  float shade = mix(1.0, 0.42 + 0.74 * smoothstep(-0.95, 0.75, fold.z), closed);
  colour *= shade * mix(0.62, 1.0, smoothstep(0.0, 0.22, uv.y));
  colour += (weftDye * 0.55 + dye.zari * 0.12) * field.b * here * (0.4 + grainW);
  gl_FragColor = vec4(linearOut(colour) * alpha, alpha);
}
`;
