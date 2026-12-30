/** Share string v1: the line, the axis, the process and the zoom. Anything invalid is refused whole. */
import { MAX_LOWER, MAX_UPPER, minimumSpan, seriesWindow, type SpectrumState } from "./hydrogen-spectrum.ts";

const MAX_LENGTH = 400;
/** Windows are written to a micro-electronvolt, so a limit may be missed by that much after reading. */
const ROUNDING = 1e-6;
const round = (value: number) => Math.round(value / ROUNDING) * ROUNDING;
const integer = (value: unknown, min: number, max: number): value is number => Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

export function encodeSpectrumShare({ lower, upper, process, axis, window: view }: SpectrumState): string {
  const whole = seriesWindow(lower);
  const zoomed = view.max - view.min < (whole.max - whole.min) * 0.999;
  const json = JSON.stringify({ v: 1, lower, upper, process, axis, window: zoomed ? [view.min, view.max].map((e) => Number(round(e).toFixed(6))) : null });
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSpectrumShare(text: string): SpectrumState | null {
  if (!text || text.length > MAX_LENGTH) return null;
  try {
    const data = JSON.parse(atob(text.replace(/-/g, "+").replace(/_/g, "/")));
    if (data?.v !== 1) return null;
    const { lower, upper, process, axis, window: view } = data;
    if (!integer(lower, 1, MAX_LOWER) || !integer(upper, lower + 1, MAX_UPPER)) return null;
    if (!["emission", "absorption"].includes(process) || !["wavelength", "energy"].includes(axis)) return null;
    const whole = seriesWindow(lower);
    if (view === null) return { lower, upper, process, axis, window: whole };
    if (!Array.isArray(view) || view.length !== 2 || !view.every(Number.isFinite)) return null;
    const [min, max] = view;
    if (min < whole.min - ROUNDING || max > whole.max + ROUNDING || max - min < minimumSpan() - 2 * ROUNDING) return null;
    return { lower, upper, process, axis, window: { min: Math.max(min, whole.min), max: Math.min(max, whole.max) } };
  } catch {
    return null;
  }
}
