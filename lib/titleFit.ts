/**
 * Title fitting for the display face: how wide a title is, in em, set in
 * the uppercase display voice (--display-weight, --display-tracking). Below
 * 1024px a hero reads this at build time and hands it to CSS (--fit-em),
 * which sizes the h1 so its longest word, or line, fits the space it has:
 *
 *   font-size: min(<cap>, <available width> / <em width>)
 *
 * so a short title can run large and a long one wraps without overflowing,
 * with no per-page pixel values. From 1024px every display heading is one
 * size and nothing is fitted. See .fit-* in app/globals.css.
 *
 * Advance widths per character, measured in the browser with the tracking
 * included, from the display face that is loaded: now the stand-in
 * (Archivo at 125% width, weight 700, -0.025em). The sum matches whole
 * words to within 0.1%; the CSS keeps a small margin for kerning.
 * Remeasure when PP Monument Extended Bold replaces it, together with the
 * display metrics in globals.css.
 */
const WIDTHS: Record<string, number> = {
  A: 0.893, B: 0.878, C: 0.919, D: 0.909, E: 0.84, F: 0.768, G: 0.988,
  H: 0.95, I: 0.332, J: 0.688, K: 0.9, L: 0.705, M: 1.101, N: 0.949,
  O: 0.991, P: 0.833, Q: 0.991, R: 0.9, S: 0.832, T: 0.803, U: 0.929,
  V: 0.855, W: 1.175, X: 0.899, Y: 0.859, Z: 0.818,
  "0": 0.744, "1": 0.658, "2": 0.74, "3": 0.747, "4": 0.729, "5": 0.747,
  "6": 0.749, "7": 0.68, "8": 0.761, "9": 0.749,
  "-": 0.391, "–": 0.6, ".": 0.302, ",": 0.302, ":": 0.3, ";": 0.302,
  "?": 0.669, "!": 0.309, "’": 0.267, "'": 0.221, "&": 0.93, " ": 0.288,
};

/**
 * Lower case, for the photography labels ("retro jerseys."), which are set
 * in the text face: measured the same way from its stand-in (Inter, weight
 * 700, -0.02em: a little wider than the 600 the labels use, so the fit
 * errs on the safe side). Remeasure when Söhne replaces it.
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
