/**
 * What may be held and set in the spring oscillator's relations. Two shapes cover every one the lab states:
 *
 *  - a product `y = sign·K·u^p·w^q` of a positive system quantity u (k or ω) and a state quantity w
 *    (x, signed; or A, not negative): F = −kx, a = −ω²x, vmax = ωA, E = ½kA²
 *  - two powers of the system pair (m, k): ω = √(k/m), T = 2π√(m/k), f = 1/T
 *
 * One quantity is held, another is set, the third follows. A request with no unique answer returns null, and nothing
 * outside the limits is ever produced. Deliberately not a general equation solver.
 */
import { AMPLITUDE_MAX, MASS, STIFFNESS } from "../lib/science/springOscillator.ts";

export interface Product { sign: 1 | -1; K: number; p: number; q: 1 | 2 }
export interface ProductBox { u: readonly [number, number]; w: readonly [number, number] }
export interface Pair { u: number; w: number }
export type Slot = "u" | "w" | "y";

export const FORCE: Product = { sign: -1, K: 1, p: 1, q: 1 }; // F = −k x
export const ACCEL: Product = { sign: -1, K: 1, p: 2, q: 1 }; // a = −ω² x
export const VMAX: Product = { sign: 1, K: 1, p: 1, q: 1 }; // vmax = ω A
export const ENERGY: Product = { sign: 1, K: 0.5, p: 1, q: 2 }; // E = ½ k A²

export const productValue = (rel: Product, { u, w }: Pair) => rel.sign * rel.K * u ** rel.p * w ** rel.q + 0;

/** w for a given y at u. */
const wFor = (rel: Product, u: number, y: number, side: number) => {
  const inner = y / (rel.sign * rel.K * u ** rel.p);
  return rel.q === 1 ? inner + 0 : side * Math.sqrt(Math.max(0, inner));
};
const uFor = (rel: Product, w: number, y: number) => (y / (rel.sign * rel.K * w ** rel.q)) ** (1 / rel.p);
const sorted = (a: number, b: number): [number, number] => (a <= b ? [a + 0, b + 0] : [b + 0, a + 0]);

/** The values `changed` can take while `held` keeps its value, or null if `changed` cannot be set at all. */
export function productRange(rel: Product, box: ProductBox, at: Pair, held: Slot, changed: Slot): [number, number] | null {
  if (held === changed) return null;
  const { u, w } = at;
  if (held === "u") return changed === "w" ? [...box.w] : sorted(productValue(rel, { u, w: box.w[0] }), productValue(rel, { u, w: box.w[1] }));
  if (held === "w") {
    if (changed === "u") return [...box.u];
    return w === 0 ? null : sorted(productValue(rel, { u: box.u[0], w }), productValue(rel, { u: box.u[1], w }));
  }
  if (w === 0) return changed === "u" ? [...box.u] : null; // y = 0 held: the state stays at zero
  const y = productValue(rel, at);
  // |w| falls as u grows, so the limit on w bounds u from below.
  const wMax = w > 0 ? box.w[1] : box.w[0];
  const low = Math.min(box.u[1], Math.max(box.u[0], uFor(rel, wMax, y)));
  if (changed === "u") return [low, box.u[1]];
  return sorted(wFor(rel, low, y, Math.sign(w)), wFor(rel, box.u[1], y, Math.sign(w)));
}

/** Set `changed` to `target` (clamped to what is allowed) with `held` unchanged. Null: nothing may change. */
export function productSolve(rel: Product, box: ProductBox, at: Pair, held: Slot, changed: Slot, target: number): Pair | null {
  const allowed = productRange(rel, box, at, held, changed);
  if (!allowed || !Number.isFinite(target)) return null;
  const goal = Math.min(allowed[1], Math.max(allowed[0], target));
  const { u, w } = at;
  if (held === "u") {
    // the sign of an amplitude is fixed; a signed state takes its sign from the requested y
    return changed === "w" ? { u, w: goal } : { u, w: wFor(rel, u, goal, 1) };
  }
  if (held === "w") return changed === "u" ? { u: goal, w } : { u: uFor(rel, w, goal), w };
  const y = productValue(rel, at);
  if (changed === "u") return { u: goal, w: w === 0 ? 0 : wFor(rel, goal, y, Math.sign(w)) };
  return { u: uFor(rel, goal, y), w: goal };
}

/* ── the system pair: ω = √(k/m), T = 2π√(m/k), f = 1/T ── */
const TAU = 2 * Math.PI;
/** Each is c·m^p·k^q. */
export const SYSTEM = {
  m: { c: 1, p: 1, q: 0 },
  k: { c: 1, p: 0, q: 1 },
  w: { c: 1, p: -0.5, q: 0.5 },
  T: { c: TAU, p: 0.5, q: -0.5 },
  f: { c: 1 / TAU, p: -0.5, q: 0.5 },
} as const;
export type SystemVar = keyof typeof SYSTEM;
export interface MK { m: number; k: number }

export const systemValue = (v: SystemVar, { m, k }: MK) => SYSTEM[v].c * m ** SYSTEM[v].p * k ** SYSTEM[v].q;
/** ω, T and f determine one another, so no two of them fix (m, k). */
export const independent = (a: SystemVar, b: SystemVar) => SYSTEM[a].p * SYSTEM[b].q !== SYSTEM[b].p * SYSTEM[a].q;

/** The two ends of the line of constant `held` inside the m and k limits. */
function segment(held: SystemVar, at: MK): [MK, MK] {
  const h = SYSTEM[held];
  const value = systemValue(held, at);
  if (h.q === 0) return [{ m: at.m, k: STIFFNESS.min }, { m: at.m, k: STIFFNESS.max }];
  if (h.p === 0) return [{ m: MASS.min, k: at.k }, { m: MASS.max, k: at.k }];
  const kOn = (m: number) => (value / (h.c * m ** h.p)) ** (1 / h.q);
  const mOn = (k: number) => (value / (h.c * k ** h.q)) ** (1 / h.p);
  // p and q have opposite signs: k rises with m along the line
  const low = Math.max(MASS.min, mOn(STIFFNESS.min));
  const high = Math.min(MASS.max, mOn(STIFFNESS.max));
  return [{ m: low, k: kOn(low) }, { m: high, k: kOn(high) }];
}

export function systemRange(at: MK, held: SystemVar, changed: SystemVar): [number, number] | null {
  if (held === changed || !independent(held, changed)) return null;
  const [a, b] = segment(held, at);
  return sorted(systemValue(changed, a), systemValue(changed, b));
}

export function systemSolve(at: MK, held: SystemVar, changed: SystemVar, target: number): MK | null {
  const allowed = systemRange(at, held, changed);
  if (!allowed || !Number.isFinite(target)) return null;
  const goal = Math.min(allowed[1], Math.max(allowed[0], target));
  const h = SYSTEM[held], c = SYSTEM[changed];
  // two power laws are two linear equations in ln m and ln k
  const U = Math.log(systemValue(held, at) / h.c);
  const V = Math.log(goal / c.c);
  const det = h.p * c.q - c.p * h.q;
  const exact = (n: number) => Math.round(n * 1e12) / 1e12;
  return { m: exact(Math.exp((U * c.q - V * h.q) / det)), k: exact(Math.exp((h.p * V - c.p * U) / det)) };
}

/* ── the boxes of this lab ── */
export const FORCE_BOX: ProductBox = { u: [STIFFNESS.min, STIFFNESS.max], w: [-AMPLITUDE_MAX, AMPLITUDE_MAX] };
export const ENERGY_BOX: ProductBox = { u: [STIFFNESS.min, STIFFNESS.max], w: [0, AMPLITUDE_MAX] };
/** ω is reached by changing k with the mass kept, so its limits follow the mass. */
export const omegaBox = (m: number, w: readonly [number, number]): ProductBox =>
  ({ u: [Math.sqrt(STIFFNESS.min / m), Math.sqrt(STIFFNESS.max / m)], w });
