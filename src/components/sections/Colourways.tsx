"use client";

import type { ChangeEvent, CSSProperties } from "react";
import { dyeSilk, useMix } from "@/lib/colourway";
import { presets, type Mix } from "@/lib/mix";

/** Woven swatches. The dye starts from the swatch that was pressed. */
export function Colourways({ name, legend }: { name: string; legend: string }) {
  const chosen = useMix();
  const choose = (mix: Mix) => (event: ChangeEvent<HTMLInputElement>) => {
    const box = event.currentTarget.parentElement!.getBoundingClientRect();
    dyeSilk(mix, [(box.left + box.width / 2) / window.innerWidth, (box.top + box.height / 2) / window.innerHeight]);
  };
  return (
    <fieldset className="colourways">
      <legend>{legend}</legend>
      <div>
        {presets.map((mix) => (
          <label key={mix.id} style={{ "--warp": mix.silk.warp, "--weft": mix.silk.weft, "--zari": mix.silk.zari } as CSSProperties}>
            <input type="radio" name={name} checked={mix === chosen} onChange={choose(mix)} aria-label={mix.name} />
            <span aria-hidden="true" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
