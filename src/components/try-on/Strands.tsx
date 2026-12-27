"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref, type RefObject } from "react";
import gsap from "gsap";
import { PARTS, type Mix, type Part } from "@/lib/mix";
import { frameFigure } from "./frame";
import { middleOf } from "./use-room";
import { NOTCHES } from "./wheel";

export interface StrandsHandle {
  pluck(part: Part): void;
}

interface StrandsProps {
  readonly ref: Ref<StrandsHandle>;
  readonly room: RefObject<HTMLDivElement | null>;
  readonly centre: number;
  /** The words only take their final place once the wheel is ready. */
  readonly ready: boolean;
  readonly mix: Mix;
  readonly live: boolean;
}

interface Strand {
  readonly part: Part;
  /** Leaves the skein at `from`, reaches the words at `to` and runs under them to `end`. */
  readonly from: readonly [number, number];
  readonly to: number;
  readonly end: number;
  readonly y: number;
}

const WIDE = 768;
const REST = 13;
const PLUCKED = 40;
function pathOf({ from: [x, y0], to, end, y }: Strand, sag: number): string {
  const span = to - x;
  return `M${x} ${y0}C${x + span * 0.36} ${y0 + sag * 2.6} ${to - span * 0.42} ${y + sag} ${to} ${y}H${end}q12 0 18 -9`;
}

/** The chosen threads, drawn off the wheel and pulled under their names. */
export function Strands({ ref, room, centre, ready, mix, live }: StrandsProps) {
  const svg = useRef<SVGSVGElement>(null);
  const tweens = useRef<Partial<Record<Part, gsap.core.Tween>>>({});
  const [strands, setStrands] = useState<readonly Strand[]>([]);

  useEffect(() => {
    const element = room.current;
    const lines = PARTS.map((part) => document.querySelector<HTMLElement>(`.thread-line[data-part="${part}"] > p`));
    if (!ready || !element || lines.some((line) => !line)) return;
    const measure = () => {
      const box = element.getBoundingClientRect();
      if (box.width < WIDE) return setStrands([]);
      const { wheel: at } = frameFigure(box.width, box.height, centre);
      const next = PARTS.map((part, i) => {
        const line = lines[i]!.getBoundingClientRect();
        const reach = middleOf(part) * at.radius;
        const from = [at.x + Math.cos(NOTCHES[part]) * reach, at.y + Math.sin(NOTCHES[part]) * reach] as const;
        return { part, from, to: line.left - box.left, end: line.right - box.left - 18, y: line.bottom - box.top };
      });
      setStrands(next);
    };
    const observer = new ResizeObserver(measure);
    [element, lines[0]!.closest(".tryon-panel")!, ...lines].forEach((target) => observer.observe(target!));
    return () => observer.disconnect();
  }, [room, centre, ready]);

  const pluck = (part: Part) => {
    const strand = strands.find((one) => one.part === part);
    const group = svg.current?.querySelector(`[data-strand="${part}"]`);
    if (!strand || !group || !live) return;
    const paths = group.querySelectorAll("path");
    const state = { sag: PLUCKED };
    tweens.current[part]?.kill();
    tweens.current[part] = gsap.to(state, {
      sag: REST,
      duration: 1.5,
      ease: "elastic.out(1.1, 0.16)",
      onUpdate: () => paths.forEach((path) => path.setAttribute("d", pathOf(strand, state.sag))),
    });
  };
  useImperativeHandle(ref, () => ({ pluck }));

  return (
    <svg ref={svg} className="strands" aria-hidden="true">
      {strands.map((strand) => (
        <g key={strand.part} data-strand={strand.part}>
          <path className="strand-shadow" d={pathOf(strand, REST)} />
          <path className="strand-silk" d={pathOf(strand, REST)} style={{ stroke: mix.silk[strand.part] }} />
          <path className="strand-shine" d={pathOf(strand, REST)} />
        </g>
      ))}
    </svg>
  );
}
