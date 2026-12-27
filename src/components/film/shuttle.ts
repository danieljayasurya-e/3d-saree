const POINTS = 48;

/** A weaver's shuttle, pointed at both ends, that swells into the full rectangle as `open` goes from 0 to 1. Percentages for clip-path. */
export function shuttleShape(open: number): string {
  const wide = 17 + 33 * open;
  const tall = 3.4 + 46.6 * open;
  const top = Array.from({ length: POINTS + 1 }, (_, i) => {
    // Closer together towards the ends, where the outline turns fastest.
    const t = (1 - Math.cos((Math.PI * i) / POINTS)) / 2;
    // The power falls to zero, which squares the ends off exactly.
    const height = open >= 1 ? 1 : Math.sin(Math.PI * t) ** (0.75 * (1 - open) ** 1.2);
    return [50 - wide + 2 * wide * t, tall * height] as const;
  });
  const side = (points: typeof top, way: number) => points.map(([x, y]) => `${x.toFixed(2)}% ${(50 + way * y).toFixed(2)}%`);
  return `polygon(${[...side(top, -1), ...side([...top].reverse(), 1)].join(",")})`;
}
