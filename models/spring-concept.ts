/**
 * The one motion the quantity views look at: x = A cos θ with θ = ωt + φ. It is a configuration, not a history, so
 * any instant can be revisited. Changing m or k keeps the instant, x and A, the same rule as free exploration.
 */
import { AMPLITUDE_MAX, MASS, STIFFNESS, angularFrequency, period } from "../lib/science/springOscillator.ts";

export const CONCEPT_T_MAX = 12; // s
export const CONCEPT_RATES = [0.25, 0.5, 1, 2] as const;

export interface Concept { m: number; k: number; A: number; theta: number; phi: number }

export const initialConcept: Concept = { m: 0.4, k: 12, A: 0.12, theta: Math.PI / 3, phi: 0 };

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const timeOf = (c: Concept) => (c.theta - c.phi) / angularFrequency(c);

export function conceptState(c: Concept) {
  const w = angularFrequency(c);
  const x = c.A * Math.cos(c.theta);
  const v = -c.A * w * Math.sin(c.theta);
  return {
    w, x: x + 0, v: v + 0, a: -w * w * x + 0, F: -c.k * x + 0,
    K: 0.5 * c.m * v * v, U: 0.5 * c.k * x * x, E: 0.5 * c.k * c.A ** 2,
    T: period(c), f: 1 / period(c), t: timeOf(c),
  };
}

export const seek = (c: Concept, t: number): Concept =>
  Number.isFinite(t) ? { ...c, theta: c.phi + angularFrequency(c) * clamp(t, 0, CONCEPT_T_MAX) } : c;

/** Another system at the same instant: x, A and the direction of motion are kept, and φ is what gives way. */
export const setSystem = (c: Concept, change: { m?: number; k?: number }): Concept => {
  const next = {
    ...c,
    m: clamp(Number.isFinite(change.m) ? change.m! : c.m, MASS.min, MASS.max),
    k: clamp(Number.isFinite(change.k) ? change.k! : c.k, STIFFNESS.min, STIFFNESS.max),
  };
  const advance = angularFrequency(next) * clamp(timeOf(c), 0, CONCEPT_T_MAX);
  const turn = 2 * Math.PI;
  const phi = c.theta - advance - turn * Math.floor((c.theta - advance + Math.PI) / turn);
  return { ...next, phi, theta: phi + advance };
};

export const setAmplitude = (c: Concept, A: number): Concept =>
  (Number.isFinite(A) ? { ...c, A: clamp(A, 0, AMPLITUDE_MAX) } : c);

/** φ moves the whole motion along at the same instant t. */
export const setPhase = (c: Concept, phi: number): Concept =>
  (Number.isFinite(phi) ? { ...c, phi: clamp(phi, -Math.PI, Math.PI), theta: c.theta + clamp(phi, -Math.PI, Math.PI) - c.phi } : c);

/** Put the block at x and hold it there: a new motion released from rest at that turning point. */
export const place = (c: Concept, x: number): Concept => {
  if (!Number.isFinite(x)) return c;
  const theta = x < 0 ? Math.PI : 0;
  return { ...c, A: clamp(Math.abs(x), 0, AMPLITUDE_MAX), theta, phi: theta };
};

export function isConcept(value: unknown): value is Concept {
  const c = value as Concept;
  const within = (n: unknown, lo: number, hi: number) => typeof n === "number" && n >= lo && n <= hi;
  return !!c && within(c.m, MASS.min, MASS.max) && within(c.k, STIFFNESS.min, STIFFNESS.max) && within(c.A, 0, AMPLITUDE_MAX)
    && within(c.phi, -Math.PI, Math.PI) && within(c.theta, -10, 300) && timeOf(c) >= -1e-6 && timeOf(c) <= CONCEPT_T_MAX + 1e-6;
}
