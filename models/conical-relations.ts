/**
 * The Interactive Equation of the steady conical pendulum. Shape has two degrees of freedom (L and θ; ω, T, R
 * follow), the forces a third (m). Each relation has three quantities and exactly one is held: changing one of the
 * other two solves the third. Limits are those of the teaching range; a held quantity is never altered.
 */
import { ANGLE, GRAVITY as g, LENGTH, MASS, omegaForAngle, solveConical, type Setup } from "../lib/science/conicalPendulum.ts";

export const RELATIONS = {
  rate: ["w", "L", "theta"], // ω² = g / (L cos θ)
  period: ["T", "L", "theta"], // T = 2π √(L cos θ / g)
  radius: ["R", "L", "theta"], // R = L sin θ
  tension: ["FT", "m", "theta"], // F_T cos θ = m g, F_T sin θ = m ω² R
} as const;
export type Relation = keyof typeof RELATIONS;
export type Var = "w" | "T" | "R" | "L" | "theta" | "FT" | "m";
export const DEFAULT_HELD: Record<Relation, Var> = { rate: "L", period: "L", radius: "L", tension: "m" };

/** While T or ω is held, or T is being set, the cone never closes beyond this: at θ = 0 there is no period, and the
 *  held quantity would be lost. */
export const MIN_CONE = Math.PI / 180;

/** What a length change should keep. A bob hanging because its ω is too small keeps that ω (so a long enough string
 *  opens the cone); otherwise the angle is kept. For sliders where the reader has not chosen a lock. */
export const lengthHeld = (setup: Setup): Var => (setup.drive.kind === "omega" && solveConical(setup).kind === "hanging" ? "w" : "theta");

type Range = [number, number];
const meet = (a: Range, b: Range): Range | null => {
  const lo = Math.max(a[0], b[0]), hi = Math.min(a[1], b[1]);
  return hi >= lo - 1e-12 ? [lo, Math.max(lo, hi)] : null;
};
const acos = (x: number) => Math.acos(Math.min(1, Math.max(-1, x)));
const asin = (x: number) => Math.asin(Math.min(1, Math.max(-1, x)));
const clampTo = (x: number, [lo, hi]: Range) => Math.min(hi, Math.max(lo, x));

/** The current value; null when the state does not define it (no cone: no ω of its own, no period). */
export function valueOf(setup: Setup, v: Var): number | null {
  const s = solveConical(setup);
  switch (v) {
    case "w": return s.omega;
    case "T": return s.period;
    case "R": return s.radius;
    case "L": return s.length;
    case "theta": return s.theta;
    case "FT": return s.tension;
    case "m": return s.mass;
  }
}

/** What `target` may be while `held` stays. null: it cannot be changed at all from here. */
export function rangeOf(setup: Setup, held: Var, target: Var): Range | null {
  const s = solveConical(setup);
  const { theta, length: L, mass: m } = s;
  if (target === held) return null;
  const cos = Math.cos(theta);
  if (target === "m") {
    if (held === "FT") return meet([MASS.min, MASS.max], [(s.tension * Math.cos(ANGLE.max)) / g, s.tension / g]);
    return [MASS.min, MASS.max];
  }
  if (target === "FT") {
    if (held === "m") return [m * g, (m * g) / Math.cos(ANGLE.max)];
    return [(MASS.min * g) / cos, (MASS.max * g) / cos];
  }
  if (target === "w") {
    if (held === "L") return [0, Math.sqrt(g / (L * Math.cos(ANGLE.max)))];
    // θ held: only a longer or shorter string can change ω. A hanging bob has no cone to keep.
    return theta > 0 ? [Math.sqrt(g / (LENGTH.max * cos)), Math.sqrt(g / (LENGTH.min * cos))] : null;
  }
  if (target === "T") {
    const w = rangeOf(setup, held, "w");
    if (!w) return null;
    // With L held the period grows as the cone closes; it stops just short of closing.
    const slow = held === "L" ? omegaForAngle(L, theta > 0 ? Math.min(theta, MIN_CONE) : MIN_CONE) : w[0];
    return [(2 * Math.PI) / w[1], (2 * Math.PI) / slow];
  }
  if (target === "R") {
    if (held === "L") return [0, L * Math.sin(ANGLE.max)];
    return theta > 0 ? [LENGTH.min * Math.sin(theta), LENGTH.max * Math.sin(theta)] : null;
  }
  if (target === "L") {
    if (held === "theta") {
      // Hanging with a chosen ω: θ = 0 and ω both stay only while the string is short enough to hang.
      const d = setup.drive;
      return theta === 0 && d.kind === "omega" && d.omega > 0 ? meet([LENGTH.min, LENGTH.max], [0, g / d.omega ** 2]) : [LENGTH.min, LENGTH.max];
    }
    if (held === "w") {
      // ω kept: a string too short for it hangs, which is shown as hanging.
      const w = s.omega;
      return w === null ? null : meet([LENGTH.min, LENGTH.max], [0, w > 0 ? g / (w * w * Math.cos(ANGLE.max)) : LENGTH.max]);
    }
    if (held === "T") return valueOf(setup, "T") === null ? null : meet([LENGTH.min, LENGTH.max], [s.depth / Math.cos(Math.min(theta, MIN_CONE)), s.depth / Math.cos(ANGLE.max)]);
    // R held
    return meet([LENGTH.min, LENGTH.max], [s.radius / Math.sin(ANGLE.max), s.radius > 0 ? Infinity : LENGTH.max]);
  }
  // target === "theta"
  if (held === "L" || held === "m") return [ANGLE.min, ANGLE.max];
  if (held === "w" || held === "T") {
    const depth = held === "T" ? (s.period === null ? null : s.depth) : s.omega === null || s.omega === 0 ? null : g / s.omega ** 2;
    if (depth === null) return null;
    // L = depth / cos θ must stay within the string range.
    const cosines = meet([Math.cos(ANGLE.max), Math.cos(Math.min(theta, MIN_CONE))], [depth / LENGTH.max, depth / LENGTH.min]);
    return cosines ? [acos(cosines[1]), acos(cosines[0])] : null;
  }
  if (held === "R") {
    if (s.radius === 0) return [0, 0];
    return meet([ANGLE.min, ANGLE.max], [asin(s.radius / LENGTH.max), s.radius <= LENGTH.min ? asin(s.radius / LENGTH.min) : ANGLE.max]);
  }
  // held FT: m = F_T cos θ / g within the mass range
  return meet([ANGLE.min, ANGLE.max], [acos((MASS.max * g) / s.tension), acos((MASS.min * g) / s.tension)]);
}
/** The setup after `target` is given `value` with `held` kept, clamped to what is possible. */
export function solveFor(setup: Setup, held: Var, target: Var, value: number): Setup {
  const range = rangeOf(setup, held, target);
  if (!range || !Number.isFinite(value)) return setup;
  const x = clampTo(value, range);
  const s = solveConical(setup);
  const { theta, length: L } = s;
  const angle = (t: number, length = L): Setup => ({ ...setup, length, drive: { kind: "angle", theta: clampTo(t, [ANGLE.min, ANGLE.max]) } });
  const lengthAt = (l: number) => clampTo(l, [LENGTH.min, LENGTH.max]);

  if (target === "m") return held === "FT"
    ? { ...angle(acos((x * g) / s.tension)), mass: x }
    : { ...setup, mass: x };
  if (target === "FT") return held === "m"
    ? angle(acos(s.weight / x))
    : { ...setup, mass: clampTo((x * Math.cos(theta)) / g, [MASS.min, MASS.max]) };
  if (target === "w" || target === "T") {
    const w = target === "w" ? x : (2 * Math.PI) / x;
    if (held === "L") return { ...setup, drive: { kind: "omega", omega: Math.min(w, Math.sqrt(g / (L * Math.cos(ANGLE.max)))) } };
    return angle(theta, lengthAt(g / (w * w * Math.cos(theta))));
  }
  if (target === "R") return held === "L" ? angle(asin(x / L)) : angle(theta, lengthAt(x / Math.sin(theta)));
  if (target === "L") {
    if (held === "theta") {
      // A hanging bob keeps the angular speed it was given (the range stops where it would no longer hang).
      if (theta === 0 && setup.drive.kind === "omega") return { ...setup, length: x };
      return angle(theta, x);
    }
    if (held === "w") return { ...setup, length: x, drive: { kind: "omega", omega: Math.min(s.omega!, Math.sqrt(g / (x * Math.cos(ANGLE.max)))) } };
    if (held === "T") return angle(acos(s.depth / x), x);
    return angle(s.radius === 0 ? 0 : asin(s.radius / x), x);
  }
  // target === "theta"
  if (held === "L" || held === "m") return angle(x);
  if (held === "w") return { ...setup, length: lengthAt(g / (s.omega! ** 2 * Math.cos(x))), drive: { kind: "omega", omega: s.omega! } };
  if (held === "T") return angle(x, lengthAt(s.depth / Math.cos(x)));
  if (held === "R") return s.radius === 0 ? setup : angle(x, lengthAt(s.radius / Math.sin(x)));
  return { ...angle(x), mass: clampTo((s.tension * Math.cos(x)) / g, [MASS.min, MASS.max]) };
}
