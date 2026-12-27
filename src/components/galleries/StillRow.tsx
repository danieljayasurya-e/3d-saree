import Image from "next/image";
import type { Look } from "@/content/looks";
import type { Opened } from "./CloseUp";

/** The photos in a plain row that scrolls sideways by itself, for visitors who prefer less motion or have no 3D. */
export function StillRow({ looks, label, onOpen }: { looks: readonly Look[]; label: string; onOpen: (opened: Opened) => void }) {
  return (
    <ul className="still-row" aria-label={label}>
      {looks.map((look) => (
        <li key={look.file}>
          <button type="button" onClick={() => onOpen({ look })}>
            <Image src={`/media/looks/${look.file}.jpg`} alt={look.alt} width={1600} height={look.height} quality={90} sizes="(min-width: 768px) 420px, 74vw" />
            <span>{look.caption}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
