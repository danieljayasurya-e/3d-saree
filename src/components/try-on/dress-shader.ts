/**
 * The try-on picture. Her saree is kept as amounts of three threads, so any three dyes can be put back;
 * the wheel of silk stands behind her in a plain, seamless studio.
 */
import { WHEEL_CHUNK } from "./wheel-shader";

export const DRESS_VERTEX = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const DRESS_FRAGMENT = /* glsl */ `
precision highp float;
struct Dye { vec3 warp; vec3 weft; vec3 zari; };
uniform sampler2D uPhoto;
/** Red, green, blue: how much body silk, crossing silk and zari, as sqrt(amount / 4). Alpha: the saree. */
uniform sampler2D uThreads;
uniform vec3 uStudio;
uniform Dye uFrom;
uniform Dye uTo;
uniform vec2 uSize;
/** Where the photo sits on the canvas: left, top, width, height in pixels. */
uniform vec4 uFrame;
uniform vec2 uDyeAt;
uniform float uSpread;
uniform vec2 uLight;
uniform float uGlow;
/** 0 = studio light, 1 = one lamp in a dark room. */
uniform float uLamp;
/** Centre, radius and zoom of the magnifier. */
uniform vec4 uLens;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
${WHEEL_CHUNK}

/** Her saree in the chosen threads. Keep in step with dyePixels in lib/scrap.ts. */
vec3 dyeCloth(vec2 pixel, vec3 coded, float beam) {
  vec3 amount = 4.0 * coded * coded;

  float dyed = 1.0;
  float wet = 0.0;
  if (uSpread < 1.0) {
    float reach = uFrame.w * 0.95;
    float wick = (noise(pixel / 90.0) - 0.5) * 0.16 + (noise(pixel / vec2(5.0, 80.0)) + noise(pixel / vec2(80.0, 5.0)) - 1.0) * 0.07;
    float soaked = uSpread * 1.25 - 0.12 - distance(pixel, uDyeAt) / reach + wick;
    dyed = smoothstep(-0.004, 0.004, soaked);
    wet = exp(-soaked * soaked * 900.0);
  }
  vec3 warp = mix(uFrom.warp, uTo.warp, dyed);
  vec3 weft = mix(uFrom.weft, uTo.weft, dyed);
  vec3 zari = mix(uFrom.zari, uTo.zari, dyed);

  // Satin: folds that face the light brighten and turn towards the crossing colour.
  float fold = smoothstep(1.0, 2.6, amount.r * (1.0 + beam * 0.9));
  float body = amount.r * mix(0.75, 1.3, smoothstep(0.4, 1.8, amount.r));
  vec3 silk = mix(warp, weft, fold * 0.4) * body * (1.0 + beam * 0.8) + 0.012 * body * body;
  silk += weft * amount.g * (1.0 + beam * 0.5);
  // Metal thread flares where the light lands on it.
  vec3 gold = zari * amount.b * (1.05 + beam * (0.5 + 1.4 * uLamp * smoothstep(0.3, 1.0, amount.b)));
  return (silk + gold) * (1.0 - 0.6 * wet);
}

/** Her shape, very soft, for the shadow she throws. */
float herShadow(vec2 uv) {
  vec2 step = vec2(0.03, 0.0125);
  float sum = 0.0;
  for (int i = 0; i < 4; i += 1) sum += textureLod(uPhoto, uv + step * vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0), 5.0).a;
  return sum * 0.25;
}

vec3 room(vec2 pixel) {
  vec2 uv = (pixel - uFrame.xy) / uFrame.zw;
  bool inPhoto = all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)));
  float d = distance(pixel, uLight) / uSize.y;
  float beam = exp(-d * d * 14.0) * uGlow;

  // One plain colour with a pool of light behind her: no corner, no floor line.
  vec2 away = (pixel - uWheel.xy) / uSize.y;
  vec3 set = uStudio * (1.0 + 0.2 * exp(-dot(away, away) * 5.0));
  set *= 1.0 - 0.42 * wheelShadow(pixel);
  // Her shadow on the floor: dark and close under the hem, then wide and faint.
  vec2 feet = (uv - vec2(0.42, 0.985)) * vec2(uFrame.z / uFrame.w, 1.0);
  float under = 0.5 * exp(-dot(feet * vec2(8.0, 75.0), feet * vec2(8.0, 75.0))) + 0.22 * exp(-dot(feet * vec2(4.6, 30.0), feet * vec2(4.6, 30.0)));
  vec4 wheel = wheelAt(pixel);
  float thrown = herShadow(uv - vec2(0.045, 0.012));
  set = mix(set * (1.0 - 0.1 * thrown) * (1.0 - under), wheel.rgb * (1.0 - 0.5 * thrown), wheel.a);

  vec4 photo = inPhoto ? texture(uPhoto, uv) : vec4(0.0);
  vec3 colour = set;
  if (photo.a > 0.0) {
    vec4 cloth = texture(uThreads, uv);
    vec3 figure = photo.rgb;
    if (cloth.a > 0.0) figure = mix(figure, dyeCloth(pixel, cloth.rgb, beam), min(1.0, cloth.a / photo.a));
    colour = mix(set, figure, photo.a);
  }
  colour *= 1.0 + beam * 0.05;

  if (uLamp > 0.0) {
    float pool = exp(-d * d * 7.5);
    vec3 lit = vec3(0.05, 0.036, 0.075) + vec3(1.18, 0.76, 0.4) * pool;
    colour = mix(colour, colour * lit + vec3(1.0, 0.55, 0.18) * exp(-d * d * 260.0) * 0.16, uLamp);
  }
  return colour;
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 lens = pixel - uLens.xy;
  float edge = length(lens) - uLens.z;
  vec3 colour = room(edge < 0.0 && uLens.z > 1.0 ? uLens.xy + lens / uLens.w : pixel);
  if (uLens.z > 1.0) {
    float rim = smoothstep(3.0, 0.0, abs(edge));
    colour = mix(colour, vec3(0.94, 0.97, 0.96), rim);
    colour *= 1.0 - 0.35 * exp(-max(edge, 0.0) / 14.0) * step(0.0, edge) * (1.0 - rim);
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
  // A grain of noise keeps the smooth wall from showing bands.
  gl_FragColor.rgb += (hash(pixel) - 0.5) / 255.0;
}
`;
