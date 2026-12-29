/**
 * The two interactive equations of the disk, each with three quantities and exactly one held:
 *   a  = ω² r            (acceleration needed in steady rotation)
 *   ωc = √(μs g / r)     (speed at which a puck at r reaches the static limit)
 * A request beyond what the held quantity allows stops at the limit; the held quantity never moves.
 */
import { DISK } from "../lib/science/rotatingDisk.ts";

export type Bounds = readonly [number, number];
export interface Centripetal { w: number; r: number; a: number }
export interface Critical { w: number; r: number; mu: number }
export const W_BOX: Bounds = [0, 8];
export const R_BOX: Bounds = [0.02, DISK.radius];
export const MU_BOX: Bounds = [0.05, 1];
export const A_BOX: Bounds = [0, W_BOX[1] ** 2 * R_BOX[1]];

const within = (x: number, [lo, hi]: Bounds) => Math.min(hi, Math.max(lo, x));
const cross = (a: Bounds, b: Bounds): Bounds => [Math.max(a[0], b[0]), Math.min(a[1], b[1])];

export function centripetalRange(now: Centripetal, held: keyof Centripetal, id: keyof Centripetal): Bounds | null {
  if (held === id) return null;
  let range: Bounds;
  if (id === "a") range = held === "w" ? [now.w ** 2 * R_BOX[0], now.w ** 2 * R_BOX[1]] : [W_BOX[0] ** 2 * now.r, W_BOX[1] ** 2 * now.r];
  else if (id === "w") range = held === "r" ? W_BOX : cross(W_BOX, [Math.sqrt(now.a / R_BOX[1]), Math.sqrt(now.a / R_BOX[0])]);
  else range = held === "w" ? R_BOX : now.a > 0 ? cross(R_BOX, [now.a / W_BOX[1] ** 2, R_BOX[1]]) : R_BOX;
  return range[0] <= range[1] + 1e-12 ? range : null;
}

export function solveCentripetal(now: Centripetal, held: keyof Centripetal, id: keyof Centripetal, target: number): Centripetal | null {
  const range = centripetalRange(now, held, id);
  if (!range || !Number.isFinite(target)) return null;
  const v = within(target, range);
  if (id === "a") {
    if (held === "w") return now.w > 0 ? { w: now.w, a: v, r: v / now.w ** 2 } : null;
    return now.r > 0 ? { r: now.r, a: v, w: Math.sqrt(v / now.r) } : null;
  }
  if (id === "w") {
    if (held === "r") return { r: now.r, w: v, a: v * v * now.r };
    return v > 0 ? { a: now.a, w: v, r: now.a / v ** 2 } : null;
  }
  if (held === "w") return { w: now.w, r: v, a: now.w ** 2 * v };
  return v > 0 ? { a: now.a, r: v, w: Math.sqrt(now.a / v) } : null;
}

export const criticalW = (mu: number, r: number) => Math.sqrt((mu * DISK.g) / r);
export function criticalRange(now: Critical, held: keyof Critical, id: keyof Critical): Bounds | null {
  if (held === id) return null;
  let range: Bounds;
  if (id === "w") range = held === "mu" ? [criticalW(now.mu, R_BOX[1]), criticalW(now.mu, R_BOX[0])] : [criticalW(MU_BOX[0], now.r), criticalW(MU_BOX[1], now.r)];
  else if (id === "r") range = held === "mu" ? R_BOX : cross(R_BOX, [(MU_BOX[0] * DISK.g) / now.w ** 2, (MU_BOX[1] * DISK.g) / now.w ** 2]);
  else range = held === "r" ? MU_BOX : cross(MU_BOX, [(now.w ** 2 * R_BOX[0]) / DISK.g, (now.w ** 2 * R_BOX[1]) / DISK.g]);
  return range[0] <= range[1] + 1e-12 ? range : null;
}
export function solveCritical(now: Critical, held: keyof Critical, id: keyof Critical, target: number): Critical | null {
  const range = criticalRange(now, held, id);
  if (!range || !Number.isFinite(target)) return null;
  const v = within(target, range);
  if (id === "w") return held === "mu" ? { mu: now.mu, w: v, r: (now.mu * DISK.g) / v ** 2 } : { r: now.r, w: v, mu: (v * v * now.r) / DISK.g };
  if (id === "r") return held === "mu" ? { mu: now.mu, r: v, w: criticalW(now.mu, v) } : { w: now.w, r: v, mu: (now.w ** 2 * v) / DISK.g };
  return held === "r" ? { r: now.r, mu: v, w: criticalW(v, now.r) } : { w: now.w, mu: v, r: (v * DISK.g) / now.w ** 2 };
}
