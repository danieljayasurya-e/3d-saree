import { colourways, prices, threads } from "@/content/site";

export type Part = keyof typeof threads;
export const PARTS = ["warp", "weft", "zari"] as const satisfies readonly Part[];

/** Size of one woven motif repeat on the 3D cloth. */
const TILE = 1.9;

/** One saree: three threads, and everything that follows from them. */
export interface Mix {
  readonly id: string;
  /** Positions in the `threads` lists. */
  readonly picks: Readonly<Record<Part, number>>;
  readonly name: string;
  readonly silk: { readonly warp: string; readonly weft: string; readonly zari: string; readonly tile: number };
  readonly price: number;
}

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

const mixes: ReadonlyMap<string, Mix> = new Map(
  threads.warp.flatMap((warp, w) =>
    threads.weft.flatMap((weft, f) =>
      threads.zari.map((zari, z) => {
        const id = `${warp.id}.${weft.id}.${zari.id}`;
        const name = `${capital(warp.name)} and ${weft.name}, ${zari.name} zari`;
        return [id, { id, name, picks: { warp: w, weft: f, zari: z }, silk: { warp: warp.dye, weft: weft.dye, zari: zari.dye, tile: TILE }, price: prices[zari.id] }] as const;
      }),
    ),
  ),
);

export const findMix = (id: unknown): Mix | undefined => (typeof id === "string" ? mixes.get(id) : undefined);

/** There is exactly one object per mix, so mixes can be compared with ===. */
const mixOf = ({ warp, weft, zari }: Mix["picks"]): Mix => mixes.get(`${threads.warp[warp].id}.${threads.weft[weft].id}.${threads.zari[zari].id}`)!;

export const withThread = (mix: Mix, part: Part, index: number): Mix => mixOf({ ...mix.picks, [part]: index });

/** The mixes from the top of the page, in the same order as `colourways`. */
export const presets: readonly Mix[] = colourways.map(({ warp, weft, zari }) => mixes.get(`${warp}.${weft}.${zari}`)!);

export const threadName = (mix: Mix, part: Part): string => threads[part][mix.picks[part]].name;

/** A different thread in every ring; `random` returns 0 to 1. */
export function surprise(mix: Mix, random: () => number): Mix {
  const other = (part: Part) => (mix.picks[part] + 1 + Math.floor(random() * (threads[part].length - 1))) % threads[part].length;
  return mixOf({ warp: other("warp"), weft: other("weft"), zari: other("zari") });
}
