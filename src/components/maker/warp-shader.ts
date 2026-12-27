/**
 * A photograph that is woven as you watch. Above the cloth's edge it hangs as dyed threads, each one out of
 * register with its neighbours, as ikat is before weaving; below the edge the threads line up and it is a picture.
 * Lengths are screen pixels from the bottom left. Colours stay as they are in the file, so the finished
 * picture is the photograph itself.
 */
export const WARP_VERTEX = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const WARP_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uPhoto;
uniform vec2 uSize;
uniform float uDpr;
/** Where the photo sits: left, bottom, width, height. */
uniform vec4 uImage;
/** Photo pixels per canvas pixel. */
uniform float uTexel;
uniform float uTime;
uniform float uEdge;
uniform float uReed;
uniform float uDone;
uniform vec3 uHand;
/** How far the threads are parted, and how hard they still ring. */
uniform float uPart;
uniform float uRing;
uniform vec2 uShuttle;
uniform float uPitch;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
vec3 photo(vec2 at, float lod) { return textureLod(uPhoto, (at - uImage.xy) / uImage.zw, lod).rgb; }

/** Threads are held where they enter the cloth and free further up. */
float slack(float y) { return smoothstep(0.0, uSize.y * 0.6, y - uEdge); }
float reach(float y) {
  float dy = (y - uHand.y) / (uHand.z * 1.9);
  return exp(-dy * dy) * smoothstep(0.0, 110.0, y - uEdge);
}

/** Moves a resting thread aside for the hand: a gap at the hand, squeezed neighbours, nothing further out. */
float parted(float x, float home, float k, float wide) {
  // The side comes from where the thread belongs, so a swaying one never jumps across the hand.
  float side = home < uHand.x ? -1.0 : 1.0;
  float rest = 1.0 - clamp(side * (x - uHand.x), 0.0, wide) / wide;
  return x + side * k * rest * rest;
}
/** The other way round: which resting place is seen here. Inside the gap it lands on the gap's edge. */
float gathered(float x, float k, float wide) {
  float u = x - uHand.x;
  float a = abs(u);
  if (a > wide || abs(k) < 0.01) return x;
  float b = 1.0 - 2.0 * k / wide;
  float c = min(0.0, k - a);
  float s = -2.0 * c / (b + sqrt(max(0.0, b * b - 4.0 * c * k / (wide * wide))));
  return uHand.x + sign(u) * s;
}

vec3 lampOn(vec3 colour, float glow) {
  vec3 lit = colour * (1.0 + glow * vec3(0.72, 0.44, 0.14)) + glow * vec3(0.04, 0.022, 0.004);
  // Rolls off before white, so pale threads keep their roundness.
  return mix(lit, 1.0 - exp(-lit * 1.45), glow * 0.8);
}

/** One sheet of hanging threads, laid over what is behind it. */
vec3 sheet(vec3 behind, vec2 q, float pitch, float seed, float body, float glow) {
  float loose = slack(q.y);
  float hold = reach(q.y);
  float wide = uHand.z * 2.7;
  float k = uHand.z * uPart * hold;
  float home = floor(gathered(q.x, k, wide) / pitch);
  vec3 colour = behind;
  for (int j = -2; j <= 2; j += 1) {
    float id = home + float(j);
    float h = hash(id + seed);
    float middle = (id + 0.5) * pitch;
    float sway = sin(uTime * (0.7 + h * 0.5) + q.y * 0.006 + id * 0.35) * 0.55 + sin(uTime * 0.43 + id * 0.05 + q.y * 0.0035) * 1.5 + (h - 0.5) * 1.3;
    float ring = sin(uTime * (34.0 + h * 10.0) + id) * uRing * hold * exp(-abs(middle - uHand.x) / (uHand.z * 1.6)) * 5.0;
    float centre = parted(middle + sway * loose * pitch, middle, k, wide) + ring;
    float halfWide = pitch * mix(0.52, 0.27 + 0.13 * hash(id * 1.7 + seed), loose);
    float n = (q.x - centre) / halfWide;
    float cover = smoothstep(halfWide + 0.6, halfWide - 0.6, abs(q.x - centre));
    if (cover <= 0.0) continue;
    float slip = loose * uSize.y * ((noise(id * 0.11 + seed) - 0.5) * 0.3 + (h - 0.5) * 0.1);
    vec3 dye = photo(vec2(middle + n * pitch * 0.5, q.y + slip), uTexel + loose * 1.6);
    float round_ = sqrt(max(0.0, 1.0 - n * n * 0.94));
    float twist = 0.5 + 0.5 * sin(q.y * 0.9 + n * 2.6 + h * 6.0);
    float sheen = pow(max(0.0, 1.0 - abs(n + 0.28)), 5.0) * (0.35 + 0.65 * noise(q.y * 0.011 + id * 0.7 + uTime * 0.12));
    vec3 silk = dye * (0.42 + 0.86 * round_) * (0.9 + 0.14 * twist) + (dye * 0.7 + vec3(0.10, 0.12, 0.12)) * sheen * 0.75;
    vec3 thread = mix(dye, silk, smoothstep(0.0, 0.12, loose) * 0.7 + 0.3) * body;
    colour = mix(colour, lampOn(thread, glow), cover);
  }
  return colour;
}

/** The weft on its way across: a gold thread behind a boxwood shuttle. */
vec3 shuttle(vec3 under, vec2 q, float rise) {
  float head = uShuttle.y > 0.0 ? uShuttle.x * (uSize.x + 160.0) - 80.0 : uSize.x + 80.0 - uShuttle.x * (uSize.x + 160.0);
  float back = (head - q.x) * uShuttle.y;
  float trail = clamp(back / uSize.x, 0.0, 1.0);
  float y = uEdge + rise * (0.62 - 0.4 * trail * trail);
  float line = smoothstep(2.1, 0.7, abs(q.y - y)) * step(0.0, back);
  vec3 colour = mix(under, vec3(0.93, 0.74, 0.38), line * step(0.001, uShuttle.x));
  vec2 s = vec2((q.x - head) / 62.0, (q.y - y) / 11.0);
  float hull = 1.0 - s.x * s.x - abs(s.y) * (1.0 + 0.4 * s.x * s.x);
  vec3 wood = mix(vec3(0.26, 0.12, 0.07), vec3(0.72, 0.45, 0.25), smoothstep(-1.0, 1.0, s.y + 0.25 * noise(q.x * 0.35)));
  wood = mix(wood, vec3(0.70, 0.07, 0.37), smoothstep(0.42, 0.5, hull) * step(abs(s.x), 0.5));
  return mix(colour, wood, smoothstep(0.0, 0.09, hull));
}

void main() {
  vec2 q = gl_FragCoord.xy / uDpr;
  float above = q.y - uEdge;
  vec2 fromHand = q - uHand.xy;
  float near = exp(-dot(fromHand, fromHand) / (uHand.z * uHand.z * 5.0));
  vec3 colour;

  if (above > 0.0) {
    float glow = near * clamp(uPart * 1.2, 0.0, 1.0);
    float far = q.y / uSize.y;
    // Through the gap the hand makes, the picture that is coming can be seen by lamplight.
    vec3 room = mix(vec3(0.020, 0.135, 0.165), vec3(0.008, 0.075, 0.095), far);
    colour = mix(room, photo(q, uTexel) * vec3(1.06, 1.0, 0.92), smoothstep(0.12, 0.62, glow));
    colour = sheet(colour, q + vec2(uPitch * 0.5, 0.0), uPitch * 1.25, 31.0, 0.5, glow * 0.5);
    colour = sheet(colour, q, uPitch, 0.0, 1.08, glow);
    // The shed: every other thread is raised, so the weft shows between them and the shuttle glides beneath.
    float rise = max(0.0, uReed - uEdge);
    if (rise > 8.0 && above < rise) {
      float raised = smoothstep(0.34, 0.44, abs(fract(q.x / (uPitch * 2.0)) - 0.5) * 2.0);
      colour = mix(colour * (1.0 - 0.3 * raised), shuttle(colour, q, rise), 0.25 + 0.75 * raised);
    }
    // Rows just thrown lie in the opening of the threads.
    colour *= 1.0 - 0.45 * exp(-above / 9.0);
  } else {
    colour = photo(q, uTexel);
    float fresh = exp(above / (uSize.y * 0.11)) * (1.0 - uDone);
    float touched = near * near * 0.85 * clamp(uPart * 1.4, 0.0, 1.0);
    float cloth = max(fresh, touched);
    if (cloth > 0.01) {
      vec2 cell = q / (uPitch * 0.62);
      vec2 f = fract(cell) - 0.5;
      float over = mod(floor(cell.x) + floor(cell.y), 2.0);
      float along = over > 0.5 ? f.y : f.x;
      float across = over > 0.5 ? f.x : f.y;
      float bump = sqrt(max(0.0, 1.0 - across * across * 3.4)) * (1.0 - along * along * 1.5);
      vec3 woven = colour * (0.5 + 0.72 * bump) + vec3(0.10, 0.11, 0.10) * pow(bump, 6.0) * (0.35 + over * 0.65);
      colour = mix(colour, woven, cloth);
    }
  }

  // The reed: a polished beam with a steel comb the threads run through.
  float r = q.y - uReed;
  float deep = 26.0;
  colour *= 1.0 - 0.5 * smoothstep(-34.0, 0.0, r) * step(r, 0.0);
  if (r > 0.0 && r < deep + 54.0) {
    if (r < deep) {
      float v = r / deep;
      float grain = noise(q.x * 0.012 + noise(r * 0.5) * 3.0) * 0.5 + noise(q.x * 0.16 + r * 2.3) * 0.18;
      colour = mix(vec3(0.17, 0.085, 0.055), vec3(0.50, 0.30, 0.18), grain + 0.35 * sin(v * 3.1));
      colour += vec3(0.55, 0.42, 0.28) * smoothstep(0.7, 0.82, v) * smoothstep(0.96, 0.86, v) * 0.6;
      colour *= smoothstep(0.0, 0.12, v) * 0.6 + 0.4;
      colour = lampOn(colour, near * uPart * 0.5);
    } else {
      float comb = smoothstep(0.62, 0.3, abs(fract(q.x / (uPitch * 0.5)) - 0.5) * 2.0);
      colour = mix(colour, vec3(0.60, 0.66, 0.66), comb * 0.42);
      float rail = smoothstep(deep + 44.0, deep + 45.0, r) * smoothstep(deep + 54.0, deep + 53.0, r);
      colour = mix(colour, vec3(0.36, 0.21, 0.13) * (0.8 + 0.5 * sin((r - deep - 44.0) * 0.32)), rail);
    }
  }
  gl_FragColor = vec4(colour, 1.0);
}
`;
