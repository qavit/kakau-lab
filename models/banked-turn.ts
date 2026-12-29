/** Banked-turn state: the five independent quantities, their teaching ranges, the clock and the lockable relations. */
import { GRAVITY, designSpeed, evaluateBank, type BankState } from "../lib/science/bankedTurn.ts";

export const RANGES = {
  r: { min: 20, max: 300, step: 1 },
  /** degrees in the interface; the science takes radians */
  theta: { min: 0, max: 45, step: 0.1 },
  mu: { min: 0, max: 1.2, step: 0.01 },
  v: { min: 0, max: 60, step: 0.1 },
  m: { min: 500, max: 3000, step: 50 },
} as const;
export type Key = keyof typeof RANGES;
export type Setup = Record<Key, number>;
export const DEFAULT_SETUP: Setup = { r: 80, theta: 20, mu: 0.2, v: 15, m: 1000 };

export const rad = (deg: number) => (deg * Math.PI) / 180;
export const deg = (radians: number) => (radians * 180) / Math.PI;

export const isAllowedSetup = (s: unknown): s is Setup =>
  typeof s === "object" && s !== null && (Object.keys(RANGES) as Key[]).every((k) => {
    const x = (s as Record<string, unknown>)[k];
    return typeof x === "number" && x >= RANGES[k].min && x <= RANGES[k].max;
  });

/** A changed quantity is another steady experiment. Out-of-range values stop at the limit, others are refused. */
export function withSetup(setup: Setup, change: Partial<Setup>): Setup {
  const next = { ...setup };
  for (const k of Object.keys(change) as Key[]) {
    const x = change[k];
    if (typeof x === "number" && Number.isFinite(x)) next[k] = Math.min(RANGES[k].max, Math.max(RANGES[k].min, x));
  }
  // v₀ is irrational and the speed control moves in steps: a speed set within half a step of v₀ means v₀,
  // otherwise a frictionless road could never be driven. Only a change of the speed alone is snapped.
  if (change.v !== undefined && Object.keys(change).length === 1) {
    const v0 = designSpeed(next.r, rad(next.theta));
    if (v0 <= RANGES.v.max && Math.abs(next.v - v0) <= RANGES.v.step / 2) next.v = v0;
  }
  return next;
}

export const evaluate = (s: Setup): BankState => evaluateBank({ r: s.r, theta: rad(s.theta), mu: s.mu, v: s.v, m: s.m });

/** The same road driven at its design speed. */
export const designed = (s: Setup): Setup => ({ ...s, v: evaluate(s).designSpeed });

/** Each mode keeps its own experiment. A shared link fills its mode; the design-speed page is always driven at v₀. */
export function initialSetups(shared: { mode: "concepts" | "explore"; tab: string; setup: Setup } | null) {
  const setups = { explore: DEFAULT_SETUP, concepts: DEFAULT_SETUP };
  if (shared) setups[shared.mode] = shared.setup;
  if (shared?.tab === "design") setups.concepts = designed(setups.concepts);
  return setups;
}

/* ── Clock. Phase is accumulated, so changing v or r never makes the car jump. ── */
export interface Clock { t: number; phase: number }
export const START: Clock = { t: 0, phase: 0 };
export const STEP_SECONDS = 1;
export const RATES = [0.25, 0.5, 1, 2, 4] as const;
/** A circle that cannot be maintained does not move: time stands still. */
export function advance(clock: Clock, setup: Setup, dt: number): Clock {
  if (!Number.isFinite(dt) || dt === 0 || !evaluate(setup).feasible) return clock;
  const t = Math.max(0, clock.t + dt);
  const phase = clock.phase + (setup.v / setup.r) * (t - clock.t);
  return { t, phase };
}

/** Position of the point mass on the horizontal circle (m), counter-clockwise seen from above; z is up. */
export const planPosition = (r: number, phase: number) => ({ x: r * Math.cos(phase), y: r * Math.sin(phase) });

/* ── Lockable relations. Each is one equation in three quantities: hold exactly one. ── */
export type Slot = "u" | "w" | "y";
export type Range = [number, number];
/** y = G(u, w): "design" is v₀² = g·u·tan w (u = r, w = θ°, y = v₀); "accel" is y = w²/u (u = r, w = v, y = a). */
export type Relation = "design" | "accel";
export interface Triple { u: number; w: number; y: number }

const G = GRAVITY;
const value = {
  design: (u: number, w: number) => Math.sqrt(G * u * Math.tan(rad(w))),
  accel: (u: number, w: number) => (w * w) / u,
};
/** the other variable, from y and one of u, w; NaN when y does not fix it */
const solveU = { design: (w: number, y: number) => (y * y) / (G * Math.tan(rad(w))), accel: (w: number, y: number) => (w * w) / y };
const solveW = { design: (u: number, y: number) => deg(Math.atan((y * y) / (G * u))), accel: (u: number, y: number) => Math.sqrt(y * u) };
const BOX: Record<Relation, { u: Range; w: Range }> = {
  design: { u: [RANGES.r.min, RANGES.r.max], w: [RANGES.theta.min, RANGES.theta.max] },
  accel: { u: [RANGES.r.min, RANGES.r.max], w: [RANGES.v.min, RANGES.v.max] },
};
const clamp = (x: number, [lo, hi]: Range) => Math.min(hi, Math.max(lo, x));

export const triple = (rel: Relation, s: Setup): Triple => {
  const w = rel === "design" ? s.theta : s.v;
  return { u: s.r, w, y: value[rel](s.r, w) };
};

/** The values `changed` can take while `held` stays. null: it cannot be changed. `y` uses the triple's own y. */
export function relationRange(rel: Relation, at: Triple, held: Slot, changed: Slot): Range | null {
  if (held === changed) return null;
  const { u: U, w: W } = BOX[rel];
  if (held === "u") {
    const ys: Range = [value[rel](at.u, W[0]), value[rel](at.u, W[1])];
    return changed === "w" ? W : ys;
  }
  if (held === "w") {
    const a = value[rel](U[0], at.w), b = value[rel](U[1], at.w);
    const ys: Range = [Math.min(a, b), Math.max(a, b)];
    if (changed === "u") return U;
    return ys[1] - ys[0] < 1e-12 ? null : ys;
  }
  // y held: u and w move together
  if (at.y < 1e-12) {
    // v₀ = 0 (θ = 0) or a = 0 (v = 0): w is pinned at zero, u is free
    return changed === "u" ? U : null;
  }
  // with y held, w rises with u (acceleration) or falls with it (bank angle for a given v₀): sort both ranges
  const sorted = (a: number, b: number): Range => [Math.min(a, b), Math.max(a, b)];
  const range = sorted(clamp(solveW[rel](U[0], at.y), W), clamp(solveW[rel](U[1], at.y), W));
  if (changed === "w") return range[1] - range[0] < 1e-12 ? null : range;
  return sorted(clamp(solveU[rel](range[0], at.y), U), clamp(solveU[rel](range[1], at.y), U));
}

/** Apply `target` to `changed` with `held` kept. Returns the setup change, or null if nothing may move. */
export function relationSolve(rel: Relation, setup: Setup, held: Slot, changed: Slot, target: number): Partial<Setup> | null {
  const at = triple(rel, setup);
  const range = relationRange(rel, at, held, changed);
  if (!range || !Number.isFinite(target)) return null;
  const to = clamp(target, range);
  let { u, w } = at;
  if (changed === "u") { u = to; if (held === "y" && at.y >= 1e-12) w = clamp(solveW[rel](u, at.y), BOX[rel].w); }
  else if (changed === "w") { w = to; if (held === "y") u = clamp(solveU[rel](w, at.y), BOX[rel].u); }
  else if (held === "u") w = clamp(solveW[rel](u, to), BOX[rel].w);
  else u = clamp(solveU[rel](w, to), BOX[rel].u);
  return rel === "design" ? { r: u, theta: w } : { r: u, v: w };
}
