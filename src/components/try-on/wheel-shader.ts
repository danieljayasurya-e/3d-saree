/** Three rings of draped satin, tied with zari. Needs the uniforms and noise helpers of the dress shader. */
export const WHEEL_CHUNK = /* glsl */ `
#define PI 3.14159265
#define TAU 6.28318531
/** Centre and radius of the wheel, in pixels. */
uniform vec3 uWheel;
/** Each ring: inner edge, outer edge (fractions of the radius), angle, notch. */
uniform vec4 uRings[3];
uniform vec3 uSkeins[RING_THREADS];
/** The ring and thread under the hand, and how strongly to show it. */
uniform vec3 uHover;
uniform float uOpen;
uniform float uPitch;

float wrapAngle(float a) { return a - TAU * floor(a / TAU + 0.5); }
float ringCount(int ring) { return ring == 2 ? 3.0 : 8.0; }

/** Where each bundle is tied, measured from its end in wheel radiuses. */
const float TIE = 0.05;

struct Skein {
  float edge;    // distance to the outline in pixels, negative inside
  float index;
  float chosen;
  vec2 at;       // along and across the winding, in pixels from its middle
  float depth;   // half its width
  float reach;   // half its length
};

Skein skeinAt(vec2 d, int ring) {
  vec4 band = uRings[ring];
  float count = ringCount(ring);
  float span = TAU / count;
  float r = length(d);
  float turned = atan(d.y, d.x) - band.z;
  float slot = floor(turned / span + 0.5);
  Skein s;
  s.index = mod(slot, count);
  float away = abs(wrapAngle(band.z + slot * span - band.w));
  s.chosen = smoothstep(span * 0.6, span * 0.12, away);
  float hovered = uHover.x == float(ring) && uHover.y == s.index ? uHover.z : 0.0;
  float lift = max(s.chosen, hovered * 0.6);
  // Opening winds the rings on, starting from the notch.
  float grown = smoothstep(0.0, 1.0, clamp(uOpen * 2.0 - away / PI - float(ring) * 0.12, 0.0, 1.0));
  float thick = (band.y - band.x) * 0.5 * uWheel.z;
  s.depth = thick * mix(0.8, 1.0, lift) * mix(0.35, 1.0, grown);
  float halfway = (span * 0.5 * r - uWheel.z * 0.009) * grown;
  if (ring < 2) {
    // The silk is drawn in where it is tied.
    float knot = (halfway - abs(turned - slot * span) * r) / uWheel.z - TIE;
    s.depth *= 1.0 - 0.3 * exp(-knot * knot * 900.0);
  }
  s.at = vec2((turned - slot * span) * r, r - (band.x + band.y) * 0.5 * uWheel.z - lift * uWheel.z * 0.008);
  vec2 extent = vec2(halfway, s.depth);
  s.reach = extent.x;
  float corner = min(s.depth, uWheel.z * 0.03);
  vec2 q = abs(s.at) - extent + corner;
  s.edge = grown < 0.004 ? 1e3 : length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  return s;
}

/** Soft folds running the length of the bundle, gathering at its ties. u is along and v across, from -1 to 1. */
float drape(float u, float v, float seed) {
  float sway = (noise(vec2(u * 5.0 + seed, v * 0.9 + seed)) - 0.5) * 1.1 + (noise(vec2(u * 12.0 - seed, v * 1.6)) - 0.5) * 0.3;
  return 0.6 * sin(TAU * (v * 0.75 + sway) + seed) + 0.28 * sin(TAU * (v * 1.7 + sway * 1.4) + seed * 2.0) + 0.1 * sin(TAU * (v * 3.6 - sway) + seed);
}

/** Light on satin: a broad glow the colour of the dye with a paler, tighter shine inside it. */
vec3 satin(vec3 dye, vec3 normal, vec3 toLight, float nearHand, float metal) {
  vec3 key = normalize(vec3(-0.5, -0.75, 1.0));
  vec3 fill = normalize(vec3(0.85, 0.25, 0.8));
  vec3 view = vec3(0.0, 0.0, 1.0);
  float shine = max(0.0, dot(normal, normalize(key + view)));
  float shine2 = max(0.0, dot(normal, normalize(fill + view)));
  float shineHand = max(0.0, dot(normal, normalize(toLight + view)));
  float studio = 1.0 - 0.75 * uLamp;
  float glow = (pow(shine, 7.0) + 0.45 * pow(shine2, 9.0)) * studio + pow(shineHand, 8.0) * nearHand * (0.25 + 0.75 * uGlow);
  float gleam = (pow(shine, 44.0) + 0.35 * pow(shine2, 60.0)) * studio + 1.2 * pow(shineHand, 60.0) * nearHand * (0.2 + 0.8 * uGlow);
  vec3 colour = dye * (0.2 + 0.5 * max(0.0, dot(normal, key)) * studio + 1.35 * glow);
  colour += (dye * 1.5 + mix(0.075, 0.12, metal)) * gleam;
  // Silk catches light at a grazing angle too.
  return colour + dye * 0.5 * pow(1.0 - normal.z, 2.0);
}

vec3 foldSilk(vec2 d, Skein s, int ring) {
  vec2 outward = normalize(d);
  vec2 along = vec2(-outward.y, outward.x);
  float metal = ring == 2 ? 1.0 : 0.0;
  float seed = s.index * 7.3 + float(ring) * 31.7;
  float u = s.at.x / uWheel.z;
  float v = clamp(s.at.y / s.depth, -1.0, 1.0);

  float here = drape(u, v, seed);
  float across = (drape(u, v + 0.02, seed) - here) / 0.02;
  float length_ = (drape(u + 0.004, v, seed) - here) / 0.004;
  float relief = mix(0.17, 0.1, metal);
  vec3 normal = normalize(vec3(outward * (v * v * v * 1.1 - across * relief) - along * length_ * relief * 0.1, 1.0));

  vec2 reach = (uLight - uWheel.xy - d) / uWheel.z;
  vec3 toLight = normalize(vec3(reach, 0.6));
  float nearHand = exp(-dot(reach, reach) * 1.6);

  vec3 dye = uSkeins[ring * 8 + int(s.index + 0.5)];
  float woven = metal;
  if (ring < 2) {
    // A zari edge with temple points, as on the border of a saree.
    float point = 0.1 * abs(fract(u * (ring == 0 ? 34.0 : 44.0)) - 0.5) * 2.0;
    float soft = 1.5 / s.depth;
    float edging = smoothstep(-soft, soft, v - 0.6 - point) * smoothstep(soft, -soft, v - 0.86);
    dye = mix(dye, uTo.zari, edging);
    woven = edging;
  }
  vec3 colour = satin(dye, normal, toLight, nearHand, woven);
  // Folds shade each other, and the finest grain shows only as a breath of texture.
  colour *= 0.78 + 0.26 * here;
  colour *= 1.0 + (noise(vec2(s.at.x / (uPitch * 9.0), s.at.y / (uPitch * 0.55)) + seed) - 0.5) * mix(0.07, 0.38, woven);

  if (ring < 2) {
    float fromEnd = s.reach - abs(s.at.x);
    float edge = abs(fromEnd - uWheel.z * TIE) - uWheel.z * 0.0095;
    colour *= 1.0 - 0.5 * exp(-max(edge, 0.0) / (uWheel.z * 0.007));
    float tie = smoothstep(0.8, -0.8, edge);
    if (tie > 0.0) {
      float cord = abs(fract(fromEnd / (uWheel.z * 0.0064)) - 0.5) * 2.0;
      vec3 round = normalize(vec3(outward * v * 1.3 + along * (cord - 0.5) * 0.8, 1.0));
      colour = mix(colour, satin(uTo.zari, round, toLight, nearHand, 1.0) * mix(1.15, 0.6, cord * cord), tie);
    }
  }
  colour *= 1.0 - 0.28 * smoothstep(-uPitch * 2.0, 0.0, s.edge);
  float hovered = uHover.x == float(ring) && uHover.y == s.index ? uHover.z : 0.0;
  return colour * mix(0.92, 1.18, max(s.chosen, hovered));
}

/** The wheel itself: colour and cover. */
vec4 wheelAt(vec2 pixel) {
  vec2 d = pixel - uWheel.xy;
  if (length(d) > uWheel.z * 1.06 || uOpen <= 0.0) return vec4(0.0);
  for (int ring = 0; ring < 3; ring += 1) {
    Skein s = skeinAt(d, ring);
    if (s.edge < 1.0) return vec4(foldSilk(d, s, ring), smoothstep(0.75, -0.75, s.edge));
  }
  return vec4(0.0);
}

/** The shadow the wheel drops on the studio wall. */
float wheelShadow(vec2 pixel) {
  vec2 d = pixel - uWheel.xy - vec2(0.03, 0.045) * uWheel.z;
  if (length(d) > uWheel.z * 1.15 || uOpen <= 0.0) return 0.0;
  float edge = 1e3;
  for (int ring = 0; ring < 3; ring += 1) edge = min(edge, skeinAt(d, ring).edge);
  float soft = uWheel.z * 0.035;
  return smoothstep(soft, -soft, edge);
}
`;
