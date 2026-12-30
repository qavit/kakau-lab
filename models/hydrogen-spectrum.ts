/**
 * Hydrogen spectrum explorer state. The spectrum and the level diagram are two drawings of this one
 * object, so neither can show a line, a series or a zoom the other does not.
 *
 * The visible window is stored as a photon-energy interval. A photon energy fixes both a wavelength
 * and, for the chosen lower level, a height in the level diagram, so zooming either one zooms both.
 */
import { energyOf, photonConvert, seriesLimitEnergy, spectralLine, type SpectralLine } from "../lib/science/hydrogenSpectrum.ts";

export const SERIES = [
  { lower: 1, name: "來曼", latin: "Lyman" },
  { lower: 2, name: "巴耳末", latin: "Balmer" },
  { lower: 3, name: "帕申", latin: "Paschen" },
  { lower: 4, name: "布拉克", latin: "Brackett" },
  { lower: 5, name: "蒲芬德", latin: "Pfund" },
] as const;
export const MAX_LOWER = SERIES.length;
/** Lines are listed one by one up to here; the rest, up to the limit, is drawn as one band. */
export const MAX_UPPER = 60;

export type Axis = "wavelength" | "energy";
export type Process = "emission" | "absorption";
/** Photon energies in eV. */
export type EnergyWindow = { min: number; max: number };
export type SpectrumState = { lower: number; upper: number; process: Process; axis: Axis; window: EnergyWindow };

/** The whole series: every line, the limit, and some continuum beyond it, with margins even in wavelength. */
export function seriesWindow(lower: number): EnergyWindow {
  const longest = spectralLine(lower + 1, lower).wavelength;
  const limit = photonConvert(seriesLimitEnergy(lower));
  const span = longest - limit;
  return { min: photonConvert(longest + span * 0.06), max: photonConvert(limit - span * 0.07) };
}

export const initialSpectrumState = (): SpectrumState => ({ lower: 2, upper: 3, process: "emission", axis: "wavelength", window: seriesWindow(2) });

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Position of a photon energy across the window: 0 at the high-energy end, 1 at the low-energy end, on either axis. */
export function toFraction(energy: number, window: EnergyWindow, axis: Axis): number {
  if (axis === "energy") return (window.max - energy) / (window.max - window.min);
  const left = photonConvert(window.max);
  return (photonConvert(energy) - left) / (photonConvert(window.min) - left);
}

export function fromFraction(fraction: number, window: EnergyWindow, axis: Axis): number {
  if (axis === "energy") return window.max - fraction * (window.max - window.min);
  const left = photonConvert(window.max);
  return photonConvert(left + fraction * (photonConvert(window.min) - left));
}

/** Narrowest useful window: at the limit it still separates the last listed lines. */
export const minimumSpan = () => (-energyOf(MAX_UPPER)) * 3;

/** Highest photon energy a window this wide may reach: past the limit there are no lines, so it gets a small share only. */
function ceiling(lower: number, span: number): number {
  const whole = seriesWindow(lower);
  const limit = seriesLimitEnergy(lower);
  const share = Math.max(0.14, (whole.max - limit) / (whole.max - whole.min));
  return Math.min(whole.max, limit + share * span);
}

function fit(state: SpectrumState, min: number, max: number): EnergyWindow {
  const whole = seriesWindow(state.lower);
  const span = clamp(max - min, minimumSpan(), whole.max - whole.min);
  const centre = (min + max) / 2;
  const start = clamp(centre - span / 2, whole.min, ceiling(state.lower, span) - span);
  return { min: start, max: start + span };
}

/** Zoom by `factor` (> 1 is closer), keeping the photon energy `anchor` where it is on screen. */
export function zoomAt(state: SpectrumState, factor: number, anchor: number): SpectrumState {
  const { window: w, axis } = state;
  const at = clamp(toFraction(anchor, w, axis), 0, 1);
  // Ends are held at the series' own ends: far beyond them a wavelength fraction has no photon energy.
  const whole = seriesWindow(state.lower);
  const min = fromFraction(Math.min(at + (1 - at) / factor, toFraction(whole.min, w, axis)), w, axis);
  const max = fromFraction(Math.max(at - at / factor, toFraction(whole.max, w, axis)), w, axis);
  return { ...state, window: fit(state, min, max) };
}

/** Slide the window by a fraction of its width; positive moves towards lower photon energy. */
export function pan(state: SpectrumState, fraction: number): SpectrumState {
  const { window: w, axis } = state;
  const whole = seriesWindow(state.lower);
  // Limited first, so that pushing against an end stops instead of changing the zoom.
  const room = [toFraction(ceiling(state.lower, w.max - w.min), w, axis), toFraction(whole.min, w, axis) - 1];
  const by = clamp(fraction, room[0], room[1]);
  return { ...state, window: fit(state, fromFraction(1 + by, w, axis), fromFraction(by, w, axis)) };
}

/** Zoom by a step from a button or key: around the selected line while it is in view, else around the middle. */
export function zoomStep(state: SpectrumState, factor: number): SpectrumState {
  const { min, max } = state.window;
  const line = spectralLine(state.upper, state.lower).photonEnergy;
  return zoomAt(state, factor, line >= min && line <= max ? line : (min + max) / 2);
}

export const showWholeSeries = (state: SpectrumState): SpectrumState => ({ ...state, window: seriesWindow(state.lower) });

/** How many times narrower than the whole series the window is, in photon energy. */
export function magnification(state: SpectrumState): number {
  const whole = seriesWindow(state.lower);
  return (whole.max - whole.min) / (state.window.max - state.window.min);
}

const inside = (energy: number, w: EnergyWindow) => energy >= w.min && energy <= w.max;

/** Choose an upper level. If its line is out of view the window slides just far enough to show it. */
export function selectUpper(state: SpectrumState, upper: number): SpectrumState {
  const next = clamp(Math.round(upper), state.lower + 1, MAX_UPPER);
  const energy = spectralLine(next, state.lower).photonEnergy;
  const chosen = { ...state, upper: next };
  if (inside(energy, state.window)) return chosen;
  const at = toFraction(energy, state.window, state.axis);
  return pan(chosen, at < 0 ? at - 0.15 : at - 0.85);
}

/** Change series. The upper level is kept when it still lies above the new lower level. */
export function selectSeries(state: SpectrumState, lower: number, upper = state.upper): SpectrumState {
  const next = clamp(Math.round(lower), 1, MAX_LOWER);
  return { ...state, lower: next, upper: clamp(upper, next + 1, MAX_UPPER), window: seriesWindow(next) };
}

/** Show the lines next to the series limit, from `from` upwards, and select that first one so the selection stays in view. */
export function zoomToLimit(state: SpectrumState, from: number): SpectrumState {
  const limit = seriesLimitEnergy(state.lower);
  const upper = clamp(from, state.lower + 1, MAX_UPPER - 2);
  const first = spectralLine(upper, state.lower).photonEnergy;
  const span = limit - first;
  return { ...state, upper, window: fit(state, first - span * 0.08, limit + span * 0.12) };
}

export const seriesLines = (lower: number): SpectralLine[] =>
  Array.from({ length: MAX_UPPER - lower }, (_, i) => spectralLine(lower + 1 + i, lower));

/** The listed line whose position is nearest, measured on the given axis. */
export function nearestUpper(energy: number, state: Pick<SpectrumState, "lower" | "axis">): number {
  const at = state.axis === "energy" ? energy : photonConvert(energy);
  let best = state.lower + 1;
  let distance = Infinity;
  for (let upper = state.lower + 1; upper <= MAX_UPPER; upper += 1) {
    const line = spectralLine(upper, state.lower);
    const d = Math.abs((state.axis === "energy" ? line.photonEnergy : line.wavelength) - at);
    if (d < distance) { best = upper; distance = d; }
  }
  return best;
}

/**
 * Pointing at a photon energy, in either view: the nearest line among those in view, so the window never
 * slides under the pointer. Only when no line at all is in view does it go to the nearest one outside.
 */
export function pointAt(state: SpectrumState, energy: number): SpectrumState {
  const visible = seriesLines(state.lower).filter((line) => inside(line.photonEnergy, state.window)).map((line) => line.upper);
  const nearest = nearestUpper(energy, state);
  return visible.length ? { ...state, upper: clamp(nearest, visible[0], visible[visible.length - 1]) } : selectUpper(state, nearest);
}

/** First upper level from which neighbouring lines are closer than `gap` pixels on an axis `width` pixels long. */
export function crowdedFrom(state: SpectrumState, width: number, gap: number): number {
  for (let upper = state.lower + 1; upper < MAX_UPPER; upper += 1) {
    const [a, b] = [upper, upper + 1].map((n) => toFraction(spectralLine(n, state.lower).photonEnergy, state.window, state.axis));
    if (Math.abs(a - b) * width < gap) return upper;
  }
  return MAX_UPPER;
}

/** How many lines the whole series draws one by one; zooming in makes room for more. */
export const SHOWN_LINES = 5;

/** Highest upper level drawn as its own line: the rest, up to the limit, is one band. */
export function listedUpTo(state: SpectrumState, width: number, gap: number): number {
  const room = state.lower + Math.floor(SHOWN_LINES * magnification(state) + 1e-6);
  return Math.min(room, width ? crowdedFrom(state, width, gap) : MAX_UPPER);
}

const GREEK = "αβγδεζ";
/** Conventional names, for the first few lines only: Hα, Hβ … in the Balmer series, Lyα, Paα … elsewhere. */
export function lineName({ upper, lower }: Pick<SpectralLine, "upper" | "lower">): string | null {
  const letter = GREEK[upper - lower - 1];
  const prefix = ["Ly", "H", "Pa", "Br", "Pf"][lower - 1];
  return letter && prefix ? prefix + letter : null;
}
