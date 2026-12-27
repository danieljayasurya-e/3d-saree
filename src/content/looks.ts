/** Photographs for the galleries. Every file is at least 1600 pixels wide; `height` is its height at that width. */
export interface Look {
  readonly file: string;
  readonly height: number;
  readonly alt: string;
  readonly caption: string;
}

export const ribbon = {
  heading: "Eight sarees on one ribbon",
  hint: "Drag the ribbon, or keep scrolling.",
  looks: [
    { file: "ribbon-1", height: 2399, alt: "A smiling woman in a ruby silk saree touches her earring, bangles stacked to her forearm", caption: "Ruby silk, gold border" },
    { file: "ribbon-2", height: 2399, alt: "A laughing woman in an ivory and gold silk saree with a red blouse, in front of dark leaves", caption: "Ivory and gold, red blouse" },
    { file: "ribbon-3", height: 2400, alt: "A woman with a long braid and hennaed hands wears a turquoise silk saree with a crimson border", caption: "Turquoise, crimson border" },
    { file: "ribbon-4", height: 2400, alt: "A seated woman in a peacock blue and green silk saree with a purple border holds a small brass bowl", caption: "Peacock shot with green, purple border" },
    { file: "ribbon-5", height: 2399, alt: "A smiling woman in a dark jewel-toned silk saree stands in dappled golden light", caption: "Dark jewel tones, copper border" },
    { file: "ribbon-6", height: 2400, alt: "A seated bride in a magenta silk saree looks down, smiling, beside pale roses", caption: "Magenta, copper pallu" },
    { file: "ribbon-7", height: 2400, alt: "A woman in a violet checked saree with a copper border and a gold headband folds her hennaed arms", caption: "Violet checks, copper border" },
    { file: "ribbon-8", height: 2399, alt: "A smiling bride in a rose pink silk saree and layered pearls stands before a carved wooden screen", caption: "Rose silk, carved screen" },
  ],
} as const satisfies { heading: string; hint: string; looks: readonly Look[] };

export const passage = {
  heading: "Step inside the roll",
  hint: "Scroll to walk through. Press a photo to see it large.",
  hintStill: "Press a photo to see it large.",
  looks: [
    { file: "walk-1", height: 2133, alt: "A bride in a red silk saree and white crown looks down, wedding lights glowing behind her", caption: "Bridal red under the lights" },
    { file: "walk-2", height: 2133, alt: "A woman in a leaf green silk saree with a gold border and belt stands before a painted palace arch", caption: "Leaf green, gold border" },
    { file: "walk-3", height: 2133, alt: "A woman in a sea green silk saree and a long ruby necklace looks up against a grey wall", caption: "Sea green, ruby necklace" },
    { file: "walk-4", height: 2133, alt: "A woman in a deep red silk saree with a gold border and a long emerald necklace against a green wall", caption: "Deep red, emerald beads" },
    { file: "walk-5", height: 2133, alt: "A bride in a dark green silk saree with a gold border smiles over her shoulder by candlelight", caption: "Emerald by candlelight" },
    { file: "walk-6", height: 2133, alt: "A bride in a silver grey silk saree turns to one side, white flowers in her hair", caption: "Silver silk, white flowers" },
    { file: "walk-7", height: 2133, alt: "A smiling bride in a rose gold brocade saree with a red border stands by the sea", caption: "Rose gold brocade, red border" },
    { file: "walk-8", height: 2133, alt: "A bride in a peacock blue silk saree scattered with gold motifs, orchids in her hair", caption: "Peacock blue, gold buttas" },
    { file: "walk-9", height: 2133, alt: "A bride in a yellow and pink silk saree holds a jewelled peacock ornament over one eye at dusk", caption: "Yellow and rose, gold belt" },
    { file: "walk-10", height: 2133, alt: "A bride in a peach silk saree with a green pallu holds a finger to her lips in warm light", caption: "Peach silk, green pallu" },
    { file: "walk-11", height: 2133, alt: "A smiling bride in a rose pink brocade saree and gold jewellery folds her hennaed hands", caption: "Rose brocade, gold belt" },
    { file: "walk-12", height: 2133, alt: "A woman with long dark hair wears a pale gold tissue saree among small flames at night", caption: "Gold tissue at night" },
  ],
} as const satisfies { heading: string; hint: string; hintStill: string; looks: readonly Look[] };

export const wall = {
  heading: "Throw the wall around",
  stillHeading: "Fifteen more silks to see",
  stillHint: "Press a photo to come closer.",
  hint: "Drag it any way and let go. Press a photo to come closer.",
  hintTouch: "Swipe it sideways and let go. Press a photo to come closer.",
  looks: [
    { file: "frame-1", height: 2133, alt: "A smiling woman in a coral silk saree with a blue woven border lifts her pallu", caption: "Coral, blue border" },
    { file: "frame-2", height: 2133, alt: "A bride in a turquoise brocade saree raises a bangled arm to her forehead, roses in her hair", caption: "Turquoise brocade, roses" },
    { file: "frame-3", height: 2133, alt: "A smiling bride in a red silk saree with a red and gold crown and fine white dots on her brow", caption: "Red and gold, bridal crown" },
    { file: "frame-4", height: 2133, alt: "A smiling woman in a yellow and grey silk saree with silver jewellery beside a bamboo screen", caption: "Turmeric and grey, silver" },
    { file: "frame-5", height: 2133, alt: "A bride in a wine brocade saree with silver motifs touches her ear beneath a sheer veil", caption: "Wine brocade, silver weave" },
    { file: "frame-6", height: 2133, alt: "A smiling woman in an ivory silk saree with a pink border and layered gold necklaces", caption: "Ivory, pink border" },
    { file: "frame-7", height: 2133, alt: "A laughing bride in a green silk saree with a red border, both arms stacked with green bangles", caption: "Forest green, red border" },
    { file: "frame-8", height: 2133, alt: "A smiling bride in an orange and gold silk saree, jasmine falling over her shoulder", caption: "Flame and gold, jasmine" },
    { file: "frame-9", height: 2133, alt: "A woman in a midnight blue and green silk saree with a purple border holds a small brass bowl", caption: "Midnight and green, purple border" },
    { file: "frame-10", height: 2133, alt: "A bride in a crimson brocade saree, her long hair over one shoulder, beneath an old tree", caption: "Crimson, silver flowers" },
    { file: "frame-11", height: 2133, alt: "A smiling bride in a lime green silk saree touches her earring with hennaed hands", caption: "Lime green, gold border" },
    { file: "frame-12", height: 2133, alt: "A woman in a scarlet satin silk saree with wide gold bands stands under the trees", caption: "Scarlet satin, gold bands" },
    { file: "frame-13", height: 2133, alt: "A laughing bride in a red and orange silk saree, pearls across her forehead", caption: "Red silk, close up" },
    { file: "frame-14", height: 2133, alt: "A bride in a red and gold brocade saree holds the edge of her veil before a carved door", caption: "Red and gold brocade" },
    { file: "frame-15", height: 2133, alt: "A bride in a scarlet silk saree and tall white crown beneath hanging flowers", caption: "Scarlet, white crown" },
  ],
} as const satisfies { heading: string; stillHeading: string; stillHint: string; hint: string; hintTouch: string; looks: readonly Look[] };

/** `mix` names threads in content/site.ts: warp, weft, zari. `keep` is the part of the photo that must stay in view, from its left and its top. */
export const occasions = {
  heading: "Where will you wear it?",
  days: [
    { name: "A wedding", silk: "Coffee and copper", mix: "coffee.copper.gold", keep: [0.45, 0], look: { file: "occasion-1", height: 1920, alt: "A bride in a copper silk saree with a red pallu stands before shelves of folded silk", caption: "A wedding" } },
    { name: "A temple morning", silk: "Temple red and turmeric", mix: "red.turmeric.gold", keep: [0.5, 0.12], look: { file: "occasion-2", height: 1920, alt: "A woman in a vermilion silk saree and a green blouse rests a hand on her necklace, flowers in her hair", caption: "A temple morning" } },
    { name: "A festival", silk: "Peacock and magenta", mix: "peacock.magenta.gold", keep: [0.5, 0], look: { file: "occasion-3", height: 1920, alt: "A smiling woman in a turquoise silk saree with a wide magenta border, flowers in her hair", caption: "A festival" } },
    { name: "Dinner out", silk: "Black and crimson", mix: "black.crimson.silver", keep: [0.5, 0], look: { file: "occasion-4", height: 1920, alt: "A smiling woman in a burgundy silk saree woven with silver, in front of a pink wall", caption: "Dinner out" } },
    { name: "An ordinary Tuesday", silk: "Leaf green and sea blue", mix: "leaf.sea.gold", keep: [0.5, 0.12], look: { file: "occasion-5", height: 1920, alt: "A laughing woman in a green saree with a wide patterned border settles it on her shoulder, marigolds in her hair", caption: "An ordinary Tuesday" } },
  ],
} as const satisfies { heading: string; days: readonly { name: string; silk: string; mix: string; keep: readonly [number, number]; look: Look }[] };

export const film = {
  heading: "Watch it being woven",
  body: "Inside the workshops of Kanchipuram, where a silk saree is still made by hand.",
  play: "Play the film",
  /** Embedded from the uploader's own channel; nothing is loaded from YouTube until the visitor presses play. */
  youtube: "rAlC7mwPp3c",
  title: "The Silk Sarees of Kanchivaram, from It Happens Only in India",
  channel: { name: "National Geographic India", url: "https://www.youtube.com/@natgeoindia" },
  privacy: "The film plays from YouTube, which may then set cookies.",
} as const;
