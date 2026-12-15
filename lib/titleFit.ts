/**
 * Title fitting for the display face: how wide a title is, in em, set in
 * the uppercase display voice as a page title (--weight-page,
 * --display-tracking). A page hero reads this at build time and hands it
 * to CSS (--fit-em), which keeps the h1 from ever being wider than the
 * space it has:
 *
 *   font-size: min(<the page title size>, <available width> / <em width>)
 *
 * The size itself comes from the type scale: a short title is not
 * enlarged, and a long one wraps. See .fit-* in app/globals.css.
 *
 * Advance widths per character, measured in the browser with the tracking
 * included, from the display face that is loaded: now the stand-in
 * (Archivo at 125% width, weight 800, -0.025em). The sum matches whole
 * words to within 0.1%; the CSS keeps a small margin for kerning.
 * Remeasure when PP Monument Extended Black replaces it, together with
 * the display metrics in globals.css.
 */
const WIDTHS: Record<string, number> = {
  A: 0.908, B: 0.889, C: 0.917, D: 0.908, E: 0.838, F: 0.774, G: 0.987,
  H: 0.964, I: 0.348, J: 0.709, K: 0.926, L: 0.729, M: 1.123, N: 0.963,
  O: 0.988, P: 0.836, Q: 0.988, R: 0.907, S: 0.842, T: 0.823, U: 0.943,
  V: 0.879, W: 1.188, X: 0.915, Y: 0.893, Z: 0.832,
  "0": 0.761, "1": 0.678, "2": 0.758, "3": 0.764, "4": 0.756, "5": 0.764,
  "6": 0.766, "7": 0.701, "8": 0.778, "9": 0.766,
  "-": 0.391, "–": 0.6, ".": 0.324, ",": 0.324, ":": 0.319, ";": 0.324,
  "?": 0.69, "!": 0.333, "’": 0.28, "'": 0.253, "&": 0.976, " ": 0.279,
};

/**
 * Lower case, for the photography labels ("retro jerseys."), which are set
 * in the text face in Bold: measured the same way from its stand-in (Inter,
 * weight 700, -0.02em). Remeasure when Söhne replaces it.
 */
const LOWER: Record<string, number> = {
  a: 0.561, b: 0.61, c: 0.568, d: 0.61, e: 0.576, f: 0.378, g: 0.612,
  h: 0.603, i: 0.251, j: 0.251, k: 0.56, l: 0.251, m: 0.893, n: 0.603,
  o: 0.593, p: 0.61, q: 0.61, r: 0.387, s: 0.54, t: 0.346, u: 0.603,
  v: 0.58, w: 0.83, x: 0.56, y: 0.582, z: 0.553,
  ".": 0.314, ",": 0.314, "&": 0.652, "-": 0.448, "’": 0.29, "'": 0.319,
};

/** Width of a run of text in em, as it would set in uppercase. */
export function textEm(text: string) {
  let em = 0;
  for (const char of text.toUpperCase()) em += WIDTHS[char] ?? 0.75;
  return Math.round(em * 1000) / 1000;
}

/** The widest single word: the one thing that can never wrap. */
export const longestWordEm = (title: string) =>
  Math.max(...title.split(/\s+/).filter(Boolean).map(textEm));

/** The widest of a title's forced lines. */
export const longestLineEm = (lines: string[]) =>
  Math.max(...lines.map(textEm));

/** The widest word of a lower-case label, as it sets (no case change). */
export const labelWordEm = (label: string) =>
  Math.max(
    ...label
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => {
        let em = 0;
        for (const char of word) em += LOWER[char] ?? WIDTHS[char] ?? 0.75;
        return Math.round(em * 1000) / 1000;
      }),
  );
