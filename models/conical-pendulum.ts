/** State of the playground: one setup and where the bob is on its circle. A parameter change is another steady
 *  state, not a transient; the phase is kept so the bob does not jump round. */
import { ANGLE, MASS, solveConical, validateSetup, type Drive, type Setup } from "../lib/science/conicalPendulum.ts";

export const RATES = [0.1, 0.25, 0.5, 1, 2] as const;
export const STEPS_PER_PERIOD = 24;
export const MAX_DT = 0.1; // s: a hidden or stalled page does not leap ahead
export const DEFAULT_SETUP: Setup = { length: 1, mass: 0.5, drive: { kind: "angle", theta: Math.PI / 6 } };

export interface Experiment { setup: Setup; phase: number; time: number; playing: boolean; rate: number }
export const createExperiment = (setup: Setup = DEFAULT_SETUP): Experiment => ({ setup, phase: 0, time: 0, playing: false, rate: 0.5 });

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** A setup that cannot be solved is refused and the old one kept. */
export function withSetup(e: Experiment, setup: Setup): Experiment {
  if (validateSetup(setup)) return e;
  const hanging = solveConical(setup).kind === "hanging";
  return { ...e, setup, playing: hanging ? false : e.playing };
}

/** Move time by dt seconds of the model (negative: backwards). The phase is exact for any frame rate. */
export function advance(e: Experiment, dt: number): Experiment {
  const s = solveConical(e.setup);
  if (s.kind !== "conical") return e;
  const turn = 2 * Math.PI;
  return { ...e, time: e.time + dt, phase: (((e.phase + s.omega * dt) % turn) + turn) % turn };
}
export const tick = (e: Experiment, seconds: number): Experiment =>
  e.playing && seconds > 0 ? advance(e, Math.min(seconds, MAX_DT) * e.rate) : e;
export function step(e: Experiment, direction: 1 | -1): Experiment {
  const s = solveConical(e.setup);
  return s.kind === "conical" ? advance({ ...e, playing: false }, (direction * s.period) / STEPS_PER_PERIOD) : e;
}
export const setPlaying = (e: Experiment, playing: boolean): Experiment => ({ ...e, playing: playing && solveConical(e.setup).kind === "conical" });
export const rewind = (e: Experiment): Experiment => ({ ...e, phase: 0, time: 0, playing: false });

/** Dragging the bob: the string keeps its length, so the hand picks the angle of another steady state. */
export function setAngle(e: Experiment, theta: number): Experiment {
  return withSetup(e, { ...e.setup, drive: { kind: "angle", theta: clamp(theta, ANGLE.min, ANGLE.max) } });
}
/** Turn the bob to another place on its circle (a hand on the bob seen from above). */
export const setPhase = (e: Experiment, phase: number): Experiment => ({ ...e, phase, playing: false });

export const massRange: [number, number] = [MASS.min, MASS.max];
