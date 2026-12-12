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
