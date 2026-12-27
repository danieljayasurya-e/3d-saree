/* eslint-disable @typescript-eslint/no-unused-vars -- render.mjs loads these files into one page, where they use each other. */
/* Helpers shared by the drawing scripts. Everything here runs inside the browser page opened by render.mjs. */

/** Seeded, so the art is identical every time it is rebuilt. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (lo, hi, x) => {
  const t = clamp((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};
const hex = (code) => [1, 3, 5].map((i) => parseInt(code.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((channel, i) => lerp(channel, b[i], t));
const scaleColour = (a, k) => a.map((channel) => channel * k);
const css = (c, alpha = 1) => `rgba(${c.map((v) => Math.round(clamp(v, 0, 255))).join(",")},${alpha.toFixed(3)})`;

/** Colour along a list of [position, colour] stops. */
function ramp(stops, x) {
  if (x <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i += 1) {
    if (x <= stops[i][0]) {
      const [from, a] = stops[i - 1];
      const [to, b] = stops[i];
      return mix(a, b, smooth(from, to, x));
    }
  }
  return stops[stops.length - 1][1];
}

function makeCanvas(width, height, supersample) {
  const canvas = document.createElement("canvas");
  canvas.width = width * supersample;
  canvas.height = height * supersample;
  const ctx = canvas.getContext("2d");
  ctx.scale(supersample, supersample);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  return { canvas, ctx };
}
