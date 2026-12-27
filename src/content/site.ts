/** Working brand name: change it here and it changes everywhere. */
export const site = {
  name: "Mayil",
  mark: "மயில்",
  title: "Mayil | Handwoven silk sarees",
  description: "Handwoven silk sarees in two-tone silk and gold zari. Move the cloth, then see it worn.",
  headline: ["Six yards,", "woven to move"],
  menuNote: "Handwoven silk sarees from four weaving towns.",
  intro: (warp: string, weft: string) => `Handwoven silk that turns from ${warp} to ${weft} as the light crosses it.`,
  action: { label: "See it worn", href: "#worn" },
  worn: {
    heading: "The colour is in the crossing",
    body: "One colour runs the length of the loom and another crosses it. Neither is dyed over the other, so every fold shows you both.",
    photoAlt: "A woman in a red silk saree with a wide silver and gold woven border, one hand at her shoulder",
  },
  links: [
    { label: "Weaves", href: "#weaves" },
    { label: "Anatomy", href: "#anatomy" },
    { label: "Making", href: "#making" },
    { label: "Lookbook", href: "#lookbook" },
    { label: "Try it on", href: "#try-on" },
  ],
} as const;

/**
 * Every thread a visitor can weave with. `warp` runs the length of the cloth and gives it its colour;
 * `weft` crosses it and shows in the folds. Warps are dark enough for the headline to sit on.
 */
export const threads = {
  warp: [
    { id: "peacock", name: "peacock", dye: "#0b4f5c" },
    { id: "leaf", name: "leaf green", dye: "#0b6338" },
    { id: "coffee", name: "coffee", dye: "#43210f" },
    { id: "red", name: "temple red", dye: "#8a0d1f" },
    { id: "rani", name: "rani pink", dye: "#94104f" },
    { id: "plum", name: "plum", dye: "#4a1158" },
    { id: "midnight", name: "midnight blue", dye: "#152a7c" },
    { id: "black", name: "black", dye: "#15161c" },
  ],
  weft: [
    { id: "magenta", name: "magenta", dye: "#b3125f" },
    { id: "crimson", name: "crimson", dye: "#a80f2e" },
    { id: "coral", name: "coral", dye: "#cf4038" },
    { id: "copper", name: "copper", dye: "#b34a1e" },
    { id: "turmeric", name: "turmeric", dye: "#c9740a" },
    { id: "parrot", name: "parrot green", dye: "#2f6f1e" },
    { id: "sea", name: "sea blue", dye: "#1277a8" },
    { id: "violet", name: "violet", dye: "#6a1b8a" },
  ],
  zari: [
    { id: "gold", name: "gold", dye: "#cb9d3e" },
    { id: "silver", name: "silver", dye: "#c4c9d1" },
    { id: "rose", name: "rose gold", dye: "#cc8a6a" },
  ],
} as const;

/** The six mixes offered at the top of the page. `id` also names their captured stills. */
export const colourways = [
  { id: "peacock", warp: "peacock", weft: "magenta", zari: "gold" },
  { id: "vermilion", warp: "red", weft: "turmeric", zari: "gold" },
  { id: "leaf", warp: "leaf", weft: "violet", zari: "gold" },
  { id: "midnight", warp: "midnight", weft: "copper", zari: "gold" },
  { id: "jamun", warp: "plum", weft: "coral", zari: "gold" },
  { id: "jet", warp: "black", weft: "crimson", zari: "silver" },
] as const;

/** SAMPLE prices in rupees, set by the zari. Replace them with real ones before launch. */
export const prices = { gold: 26800, silver: 24500, rose: 25600 } as const;

export const tryOn = {
  heading: "Try it on",
  body: "Turn the rings of silk and her saree takes each colour as it passes.",
  /** Shown when the browser cannot draw the wheel. */
  full: "Your bag already holds as many of this saree as one order can take.",
  bodyStill: "Choose three threads to see the silk they weave.",
  /** One line for each ring; `after` follows the thread's name. */
  parts: {
    warp: { label: "Silk", after: "silk" },
    weft: { label: "Edging", after: "edging" },
    zari: { label: "Zari", after: "zari" },
  },
  photoAlt: "A smiling bride shown from head to hem in a brocade silk saree with a woven border, a gathered pallu over her shoulder and gold jewellery. Her saree changes to the colours you choose.",
  note: "One saree, photographed once and re-dyed on screen. The real silk may look slightly different.",
} as const;

export const bag = {
  empty: "Your bag is empty. Try on a silk and add the one you keep going back to.",
  /** Set this to a real checkout address to turn the button into a link. */
  checkoutUrl: null as string | null,
  checkoutMissing: "Checkout is not connected yet. Your bag stays saved on this device.",
} as const;

export const finale = {
  legend: "Hang another weave",
  hint: "Take hold of the silk. Pull hard and it slips off its hooks.",
  /** Describes public/media/pallu.webp, which has the name in it: make a new picture when the name changes. */
  photoAlt: "Kanjivaram silk with a wide gold border and tassels, the name Mayil woven into it in gold",
} as const;

/** `silk` drives the 3D cloth; `motif` names a file in public/textures. */
export const weaves = [
  {
    id: "kanjivaram",
    name: "Kanjivaram",
    place: "Kanchipuram, Tamil Nadu",
    body: "Heavy mulberry silk. The body and the border are woven with separate shuttles, then interlocked where they meet.",
    motif: "butta",
    silk: { warp: threads.warp[0].dye, weft: threads.weft[0].dye, zari: threads.zari[0].dye, tile: 1.9 },
  },
  {
    id: "banarasi",
    name: "Banarasi",
    place: "Varanasi, Uttar Pradesh",
    body: "Fine brocade. Extra gold and silver threads draw flowers, vines and paisleys across the silk.",
    motif: "kalga",
    silk: { warp: "#3a1560", weft: "#a3123c", zari: "#cfa548", tile: 1.7 },
  },
  {
    id: "paithani",
    name: "Paithani",
    place: "Paithan and Yeola, Maharashtra",
    body: "A tapestry weave with no loose threads, so its peacocks and lotuses look almost the same on both sides.",
    motif: "lotus",
    silk: { warp: "#0f6b3f", weft: "#d1541f", zari: "#d0a03a", tile: 1.8 },
  },
  {
    id: "chanderi",
    name: "Chanderi",
    place: "Chanderi, Madhya Pradesh",
    body: "Sheer silk and cotton, light enough to see your hand through, scattered with small gold coins.",
    motif: "ashrafi",
    silk: { warp: "#c98aa0", weft: "#8fb9b4", zari: "#d9bd74", tile: 1.25 },
  },
] as const;

export const anatomy = {
  heading: "Read a saree",
  parts: [
    { id: "pallu", name: "The pallu", body: "The end that falls over the shoulder. It carries the richest weaving on the saree." },
    { id: "body", name: "The body", body: "About five and a half metres of silk, most of it pleated and tucked. Small motifs called buttas repeat along it." },
    { id: "border", name: "The border", body: "It runs the whole length of the cloth. Its weight is what makes the pleats hang straight." },
  ],
} as const;

export const maker = {
  /** Set as it reads: loose where the thread is loose, tight where it has become cloth. */
  statement: [
    { text: "A handwoven saree begins as", set: "plain" },
    { text: "loose thread", set: "loose" },
    { text: "and a pair of hands. Days later, sometimes months later, it is", set: "plain" },
    { text: "six yards of cloth.", set: "tight" },
  ],
  reed: {
    label: "Weave the picture",
    start: "Pull the reed up",
    value: (yards: number) => `${yards.toFixed(1)} yards woven`,
    done: "Unpick it",
  },
  photoAlt: "A weaver leaning over a handloom, working a black and white patterned cloth by hand",
} as const;

export const craft = {
  heading: "From thread to cloth",
  steps: [
    { id: "dye", name: "Dye", body: "Raw silk is boiled until it softens, then dyed in small batches." },
    { id: "stretch", name: "Stretch the warp", body: "Thousands of threads are laid side by side along the loom. They run the whole length of the saree." },
    { id: "weave", name: "Weave", body: "The weft crosses them one throw at a time. Where the two colours meet, the silk begins to turn." },
    { id: "finish", name: "Cut and fold", body: "The finished cloth is cut from the loom, checked by eye and folded." },
  ],
} as const;
