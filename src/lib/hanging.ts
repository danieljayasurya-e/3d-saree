/** What passes between the end of the page and the silk hanging there. Kept out of React, like `stage`, so a moving hand never renders. */
export const hanging = {
  /** The visitor's hand on the screen, from -1 to 1 with y upwards. */
  hand: { x: 0, y: 0, present: false, down: false },
  /** Where the hand came down, until the silk has seen it: on a busy page the hand may be elsewhere by then. */
  pressed: null as { readonly x: number; readonly y: number } | null,
  /** The weave that should be hanging. If another one is, that one falls and this one drops into its place. */
  weave: 0,
  /** Where the tassels must end, as a fraction of the screen from its top. */
  foot: 0.72,
  /** The visitor has pulled the silk off its hooks. */
  onPulled: null as (() => void) | null,
  /** Whether the silk now covers what is written behind it. */
  onCovered: null as ((covered: boolean) => void) | null,
};
