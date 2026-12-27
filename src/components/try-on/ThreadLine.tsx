"use client";

import type { CSSProperties } from "react";
import { threads, tryOn } from "@/content/site";
import type { Mix, Part } from "@/lib/mix";

interface ThreadLineProps {
  readonly part: Part;
  readonly mix: Mix;
  readonly onPick: (part: Part, index: number) => void;
  readonly onTouch: (part: Part) => void;
}

/** One line of the choice, set large. Pressing it moves to the next thread; the arrow keys work through the radio buttons. */
export function ThreadLine({ part, mix, onPick, onTouch }: ThreadLineProps) {
  const { label, after } = tryOn.parts[part];
  const pick = mix.picks[part];
  const options = threads[part];
  return (
    <fieldset className="thread-line" data-part={part} style={{ "--dye": options[pick].dye } as CSSProperties} onPointerEnter={() => onTouch(part)}>
      <legend className="sr-only">{label}</legend>
      <p aria-hidden="true" onClick={() => onPick(part, (pick + 1) % options.length)}>
        <span className="reel">
          <span key={pick}>{options[pick].name}</span>
        </span>{" "}
        <small>{after}</small>
      </p>
      <div className="thread-options">
        {options.map(({ id, name, dye }, index) => (
          <label key={id} style={{ backgroundColor: dye }}>
            <input type="radio" name={`thread-${part}`} checked={index === pick} onChange={() => onPick(part, index)} aria-label={name} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
