import { UCM_LIMITS, omegaForSpeed, type UcmSetup } from "../lib/science/circularMotion.ts";

/** What stays fixed when the radius changes: the angular velocity ω, or the speed v. */
export type UcmDriveMode = "fixed-omega" | "fixed-speed";

export const UCM_TIME_MAX = 30;
export const UCM_DT = { min: 0.01, max: 10 } as const;
export const UCM_RATES = [0.25, 0.5, 1, 2] as const;

export type UcmLayers = { position: boolean; velocity: boolean; acceleration: boolean; angle: boolean; trail: boolean };
export const DEFAULT_LAYERS: UcmLayers = { position: true, velocity: true, acceleration: true, angle: true, trail: true };

export interface UcmState extends UcmSetup {
  driveMode: UcmDriveMode;
  time: number;
  playing: boolean;
  rate: number;
  /** Comparison: first instant t1 and the interval Δt to the second instant. */
  t1: number;
  dt: number;
}

export function initialUcmState(): UcmState {
  return { radius: 2, omega: 2, theta0: 0, driveMode: "fixed-omega", time: 0, playing: false, rate: 1, t1: 0.5, dt: 1, };
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const direction = (omega: number): 1 | -1 => (omega < 0 ? -1 : 1);

export function speedOf(state: UcmSetup) { return Math.abs(state.omega) * state.radius; }

/** Smallest radius the current drive mode allows (fixed speed must not push |ω| past its limit). */
export function minRadius(state: UcmState): number {
  if (state.driveMode === "fixed-omega") return UCM_LIMITS.radius.min;
  return Math.max(UCM_LIMITS.radius.min, speedOf(state) / UCM_LIMITS.omega.max);
}

/**
 * Changing the radius is where the two drive modes differ, and the difference is the lesson:
 * fixed ω keeps ω and lets v = ωR follow R; fixed speed keeps v and lets ω = v/R follow 1/R.
 */
export function setRadius(state: UcmState, radius: number): UcmState {
  if (!Number.isFinite(radius)) return state;
  const next = clamp(radius, minRadius(state), UCM_LIMITS.radius.max);
  if (state.driveMode === "fixed-omega") return { ...state, radius: next };
  return { ...state, radius: next, omega: omegaForSpeed(speedOf(state), next, direction(state.omega)) };
}

export function setOmega(state: UcmState, omega: number): UcmState {
  if (!Number.isFinite(omega)) return state;
  return { ...state, omega: clamp(omega, UCM_LIMITS.omega.min, UCM_LIMITS.omega.max) };
}

/** Set the speed (fixed-speed drive): keeps the sense of rotation and respects the ω limit at this radius. */
export function setSpeed(state: UcmState, speed: number): UcmState {
  if (!Number.isFinite(speed)) return state;
  const v = clamp(speed, UCM_LIMITS.speed.min, Math.min(UCM_LIMITS.speed.max, UCM_LIMITS.omega.max * state.radius));
  return { ...state, omega: omegaForSpeed(v, state.radius, direction(state.omega)) };
}

/** Switching the mode never changes the physical motion, only what a later radius change holds fixed. */
export function setDriveMode(state: UcmState, driveMode: UcmDriveMode): UcmState {
  return { ...state, driveMode };
}

export function reverseDirection(state: UcmState): UcmState { return { ...state, omega: -state.omega }; }
export function setTime(state: UcmState, time: number): UcmState {
  return Number.isFinite(time) ? { ...state, time: clamp(time, 0, UCM_TIME_MAX) } : state;
}
export function setCompare(state: UcmState, patch: { t1?: number; dt?: number }): UcmState {
  const t1 = patch.t1 === undefined || !Number.isFinite(patch.t1) ? state.t1 : clamp(patch.t1, 0, UCM_TIME_MAX);
  const dt = patch.dt === undefined || !Number.isFinite(patch.dt) ? state.dt : clamp(patch.dt, UCM_DT.min, UCM_DT.max);
  return { ...state, t1, dt };
}

/** Advance the clock by wall-clock seconds; pauses at the end of the experiment window. */
export function advanceClock(state: UcmState, seconds: number): UcmState {
  if (!state.playing) return state;
  const time = state.time + seconds * state.rate;
  return time >= UCM_TIME_MAX ? { ...state, time: UCM_TIME_MAX, playing: false } : { ...state, time };
}

export function resetExperiment(state: UcmState): UcmState { return { ...state, time: 0, playing: false }; }
export function setupOf(state: UcmState): UcmSetup { return { radius: state.radius, omega: state.omega, theta0: state.theta0 }; }

/**
 * Half-extent (m/s) of the velocity-space view. The hodograph fills `pad`·v; the tangent prediction v₁ + a·Δt reaches
 * v·√(1 + (ωΔt)²) and would leave the view for large Δt, so the view widens to hold it (with a margin), up to
 * `maxGrow` × the base extent. Past that the tangent is clipped and marked (see `clipSegment`).
 */
export function velocityViewExtent(speed: number, tipDistance: number, pad = 1.5, maxGrow = 2.4): { extent: number; base: number; grown: boolean } {
  const base = (speed > 0 ? speed : 1) * pad;
  const wanted = tipDistance * 1.12;
  const extent = Math.min(Math.max(base, wanted), base * maxGrow);
  return { extent, base, grown: extent > base * (1 + 1e-9) };
}

/** Clip segment p→q to the box [lo, hi]² (Liang–Barsky). Returns the visible part and whether q was cut off, or null when nothing is visible. */
export function clipSegment(p: readonly [number, number], q: readonly [number, number], lo: number, hi: number): { from: [number, number]; to: [number, number]; clipped: boolean } | null {
  let t0 = 0; let t1 = 1;
  const d = [q[0] - p[0], q[1] - p[1]];
  for (let i = 0; i < 2; i++) {
    for (const [pk, qk] of [[-d[i], p[i] - lo], [d[i], hi - p[i]]] as const) {
      if (pk === 0) { if (qk < 0) return null; continue; }
      const r = qk / pk;
      if (pk < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
  }
  return { from: [p[0] + t0 * d[0], p[1] + t0 * d[1]], to: [p[0] + t1 * d[0], p[1] + t1 * d[1]], clipped: t1 < 1 - 1e-9 };
}

/** A "nice" scale-bar length (1, 2 or 5 × 10ⁿ) not longer than `target`. */
export function niceLength(target: number): number {
  if (!(target > 0)) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(target)));
  const m = target / e;
  return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * e;
}

/** Bring a time that is a whole number of periods outside [min, max] back inside, keeping the angle (a drag target near an end of the range). */
export function foldIntoRange(value: number, period: number, min: number, max: number): number {
  if (!(period > 0) || max - min < period) return clamp(value, min, max);
  let v = value;
  while (v < min) v += period;
  while (v > max) v -= period;
  return v;
}
