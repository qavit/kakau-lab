/**
 * Ideal horizontal spring oscillator: frictionless, massless spring, point mass, x = 0 at natural length.
 * Closed form from a segment start, so any instant is exact and independent of frame rate.
 */
export const SHM_MODEL_VERSION = "shm-horizontal-2";
export const AMPLITUDE_MAX = 0.2; // m
export const MASS = { min: 0.1, max: 1, step: 0.05 } as const; // kg
export const STIFFNESS = { min: 2, max: 40, step: 1 } as const; // N/m

export interface SpringSystem { m: number; k: number }
export interface SpringState { x: number; v: number }

export const angularFrequency = ({ m, k }: SpringSystem) => Math.sqrt(k / m);
export const period = (sys: SpringSystem) => (2 * Math.PI) / angularFrequency(sys);

/** State `tau` seconds after `from`, with the derived readings. */
export function stateAfter(sys: SpringSystem, from: SpringState, tau: number) {
  const w = angularFrequency(sys), c = Math.cos(w * tau), s = Math.sin(w * tau);
  const x = from.x * c + (from.v / w) * s;
  const v = -from.x * w * s + from.v * c;
  return { x, v, a: -w * w * x, force: -sys.k * x, kinetic: 0.5 * sys.m * v * v, potential: 0.5 * sys.k * x * x };
}

export const amplitude = (sys: SpringSystem, { x, v }: SpringState) => Math.hypot(x, v / angularFrequency(sys));

/** Phase constant of x = A cos(ωτ + φ) in (−π, π], or null when the oscillator is at rest at equilibrium. */
export function phaseConstant(sys: SpringSystem, { x, v }: SpringState): number | null {
  if (x === 0 && v === 0) return null;
  const phi = Math.atan2(-v / angularFrequency(sys), x);
  return phi <= -Math.PI ? Math.PI : phi;
}

/** Keep the amplitude of a release within AMPLITUDE_MAX by limiting the speed, never the position. */
export function limitReleaseVelocity(sys: SpringSystem, x: number, v: number): { v: number; limited: boolean } {
  const max = angularFrequency(sys) * Math.sqrt(Math.max(0, AMPLITUDE_MAX ** 2 - x * x));
  return Math.abs(v) <= max * (1 + 1e-9) ? { v, limited: false } : { v: Math.sign(v) * max, limited: true };
}

/** Another system with the same position and amplitude: the velocity scales with ω. Not a physical mass swap. */
export const retune = (from: SpringSystem, to: SpringSystem, { x, v }: SpringState): SpringState =>
  ({ x, v: (v * angularFrequency(to)) / angularFrequency(from) });

/** Instants τ in [t0, t1) at which x = 0, measured from the segment start. None at rest. */
export function zeroCrossings(sys: SpringSystem, from: SpringState, t0: number, t1: number): number[] {
  const phi = phaseConstant(sys, from);
  if (phi === null) return [];
  const w = angularFrequency(sys);
  const out: number[] = [];
  for (let n = Math.ceil((w * t0 + phi - Math.PI / 2) / Math.PI - 1e-9); ; n += 1) {
    const tau = (Math.PI / 2 + n * Math.PI - phi) / w;
    if (tau >= t1) return out;
    if (tau >= t0) out.push(tau);
  }
}
