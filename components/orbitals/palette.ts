/**
 * Colours for the sign of ψ and for density. Orange/blue stays apart under red–green colour blindness and
 * avoids red, yellow and green, which the platform reserves for coordinate systems.
 */
/** One hue for "probability only" views; not one of the sign colours. */
export const PROBABILITY_COLOR = "#cfdde4";
export const SIGN_COLORS = { positive: "#f2994a", negative: "#5aa9e6" } as const;

type Rgb = readonly [number, number, number];
const BACKGROUND: Rgb = [13, 24, 33];
const POSITIVE: Rgb = [242, 153, 74];
const NEGATIVE: Rgb = [90, 169, 230];
/** Dark to light, with lightness rising monotonically so it also reads in greyscale. */
const DENSITY: readonly Rgb[] = [BACKGROUND, [42, 70, 96], [92, 122, 148], [170, 187, 199], [250, 250, 245]];

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Decades shown on the logarithmic density scale; ψ covers half as many because density is ψ². */
export const DENSITY_DECADES = 6;

/** Maps a magnitude relative to the peak (0…1) to colour strength (0…1). */
export function strength(relative: number, logarithmic: boolean, decades: number): number {
  if (relative <= 0) return 0;
  return logarithmic ? Math.max(0, 1 + Math.log10(relative) / decades) : Math.min(1, relative);
}

export function densityColor(t: number): Rgb {
  const position = Math.min(1, Math.max(0, t)) * (DENSITY.length - 1);
  const index = Math.min(DENSITY.length - 2, Math.floor(position));
  return mix(DENSITY[index], DENSITY[index + 1], position - index);
}

export function signedColor(t: number, sign: number): Rgb {
  return mix(BACKGROUND, sign < 0 ? NEGATIVE : POSITIVE, Math.min(1, Math.max(0, t)));
}

export const css = ([r, g, b]: Rgb) => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
