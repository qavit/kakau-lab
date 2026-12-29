/** How long the arrows are drawn, how far the camera frames and where compared bobs are placed. Pure. */
import type { Solution } from "../lib/science/conicalPendulum.ts";

export const FORCE_LENGTH = 0.4; // m of arrow for mg, while the tension arrow stays short enough
export const V_SCALE = 0.2; // m of arrow per m/s
export const A_SCALE = 0.04; // m of arrow per m/s²
/** No arrow is longer than 0.85 of the string (within these bounds, m), so that short pendulums are not dwarfed. */
const CAP = { min: 0.25, max: 0.9, ofString: 0.85 } as const;

const capped = (scale: number, magnitude: number, cap: number) => (magnitude * scale > cap ? cap / magnitude : scale);

/** Metres of arrow per unit. All forces share `force`, so their ratios are kept. */
export function arrowScales(s: Solution) {
  const cap = Math.min(CAP.max, Math.max(CAP.min, CAP.ofString * s.length));
  return {
    force: capped(FORCE_LENGTH / s.weight, Math.max(s.tension, s.weight), cap),
    v: capped(V_SCALE, s.speed, cap),
    a: capped(A_SCALE, s.acceleration, cap),
  };
}

export const SPAN = 1.15;
export const TARGET_Z = -0.65;

/** Half-size and height of the view's centre that hold the support, the whole circle and the arrow tips. It stays
 *  at its ordinary value until something would not fit. */
export function frameOf(solutions: Solution[]) {
  let across = 0, down = 0;
  for (const s of solutions) {
    const k = arrowScales(s);
    across = Math.max(across, Math.hypot(s.radius, s.speed * k.v) + 0.12);
    down = Math.max(down, s.depth + s.weight * k.force + 0.15);
  }
  return { span: Math.max(SPAN, across, (down + 0.2) / 2), z: -Math.max(-TARGET_Z, (down - 0.2) / 2) };
}

/** Azimuth offsets for compared pendulums. Ones of the same shape would hide one another, so those are set 120°
 *  apart; the offset changes where each is on its circle and nothing else. */
export function compareOffsets(solutions: Solution[]): number[] {
  const same = (a: Solution, b: Solution) => Math.abs(a.length - b.length) < 0.05 && Math.abs(a.theta - b.theta) < 0.05;
  const overlapping = solutions.some((a, i) => solutions.some((b, j) => j > i && same(a, b)));
  return solutions.map((_, i) => (overlapping ? Math.PI / 2 + (i * 2 * Math.PI) / 3 : 0));
}
