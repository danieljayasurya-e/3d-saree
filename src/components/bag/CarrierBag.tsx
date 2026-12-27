import { site } from "@/content/site";

/** The bag's outline as one number each for how open its mouth is and how full it is. */
export function bagOutline(open: number, full: number): { readonly inside: string; readonly front: string } {
  const dip = 98 + open * 27;
  const lift = 98 - open * 21;
  const out = full * 11;
  return {
    inside: `M14 98 Q80 ${lift} 146 98 Q80 ${dip} 14 98 Z`,
    front: `M14 98 Q80 ${dip} 146 98 Q${143 + out} 170 ${139 + out * 0.3} 240 Q80 ${246 + out * 0.6} ${21 - out * 0.3} 240 Q${17 - out} 170 14 98 Z`,
  };
}

const CORD = "M50 104 C46 -14 114 -14 110 104";
const shut = bagOutline(0, 0);

/** Drawn in two halves, so the saree can go down between them. */
export function BagBack() {
  return (
    <svg className="carrier carrier-back" viewBox="0 0 160 260">
      <path className="carrier-cord" d={CORD} transform="translate(0 -6)" />
      <path className="carrier-inside" d={shut.inside} />
    </svg>
  );
}

export function BagFront() {
  return (
    <svg className="carrier carrier-front" viewBox="0 0 160 260">
      <defs>
        <linearGradient id="carrier-paper" x1="0" x2="1" y1="0" y2="0.35">
          <stop offset="0" stopColor="#1b7181" />
          <stop offset="0.45" stopColor="#0b4f5c" />
          <stop offset="1" stopColor="#07343e" />
        </linearGradient>
      </defs>
      <path className="carrier-front-panel" fill="url(#carrier-paper)" d={shut.front} />
      <path className="carrier-crease" d="M33 116 L38 236 M127 116 L122 236" />
      <text x="80" y="184" textAnchor="middle">
        {site.mark}
      </text>
      <path className="carrier-cord carrier-cord-shade" d={CORD} />
      <path className="carrier-cord" d={CORD} />
      <path className="carrier-cord carrier-twist" d={CORD} />
    </svg>
  );
}
