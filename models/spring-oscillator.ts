/** Imports `lib/science` only: the oscillators, their history, the shared clock and the events that change them. */
import {
  AMPLITUDE_MAX,
  MASS,
  STIFFNESS,
  amplitude,
  limitReleaseVelocity,
  retune,
  stateAfter,
  type SpringState,
  type SpringSystem,
} from "../lib/science/springOscillator.ts";

export const RATES = [0.25, 0.5, 1, 2] as const;
export const STEP = 0.1; // s, forward step
export const HISTORY = 8; // s of trace kept
export const MAX_OSCILLATORS = 3;
export const FLICK_WINDOW = 80; // ms of wall clock
export const MAX_FRAME = 0.1; // s of wall clock

/** A stretch of motion. A held piece records the hand's path; a free piece is the closed form from `t0`. */
export type Piece =
  | { kind: "free"; t0: number; x: number; v: number; m: number; k: number; retuned?: boolean }
  | { kind: "held"; t0: number; points: { t: number; x: number }[] };

export interface Oscillator {
  id: number;
  m: number;
  k: number;
  /** Starting condition, written only by a release (or by adding/resetting). */
  start: SpringState;
  pieces: Piece[];
  /** The last release asked for more than the amplitude limit. */
  limited: boolean;
}

export interface Experiment {
  t: number;
  playing: boolean;
  rate: number;
  oscillators: Oscillator[];
}

export const clampX = (x: number) => Math.min(AMPLITUDE_MAX, Math.max(-AMPLITUDE_MAX, x));
const clampTo = (value: number, { min, max, step }: { min: number; max: number; step: number }) =>
  Number((Math.round(Math.min(max, Math.max(min, value)) / step) * step).toFixed(2));

function makeOscillator(id: number, t: number, x: number, sys: SpringSystem = { m: 0.4, k: 12 }): Oscillator {
  return { id, ...sys, start: { x, v: 0 }, pieces: [{ kind: "free", t0: t, x, v: 0, ...sys }], limited: false };
}

export const createExperiment = (playing = false): Experiment =>
  ({ t: 0, playing, rate: 1, oscillators: [makeOscillator(0, 0, 0.16)] });

const last = (o: Oscillator) => o.pieces[o.pieces.length - 1];
export const isHeld = (o: Oscillator) => last(o).kind === "held";

/** Position and velocity now; velocity is null while the hand holds the block. */
export function read(o: Oscillator, t: number): { x: number; v: number | null } {
  const piece = last(o);
  if (piece.kind === "held") return { x: piece.points[piece.points.length - 1].x, v: null };
  const s = stateAfter(piece, piece, t - piece.t0);
  return { x: s.x, v: s.v };
}

/** Position at a past instant, or null before the oscillator's history. */
export function positionAt(o: Oscillator, t: number): number | null {
  for (let i = o.pieces.length - 1; i >= 0; i -= 1) {
    const piece = o.pieces[i];
    if (piece.t0 > t) continue;
    if (piece.kind === "free") return stateAfter(piece, piece, t - piece.t0).x;
    let x = piece.points[0].x;
    for (const p of piece.points) { if (p.t > t) break; x = p.x; }
    return x;
  }
  return null;
}

const update = (e: Experiment, id: number, change: (o: Oscillator) => Oscillator): Experiment =>
  ({ ...e, oscillators: e.oscillators.map((o) => (o.id === id ? change(o) : o)) });

/** Drop pieces that ended before the retained window. */
function prune(o: Oscillator, t: number): Oscillator {
  let first = 0;
  while (first < o.pieces.length - 1 && o.pieces[first + 1].t0 < t - HISTORY) first += 1;
  return first ? { ...o, pieces: o.pieces.slice(first) } : o;
}

export function tick(e: Experiment, wallSeconds: number): Experiment {
  if (!e.playing) return e;
  return advance(e, Math.min(MAX_FRAME, Math.max(0, wallSeconds)) * e.rate);
}
export function advance(e: Experiment, seconds: number): Experiment {
  const t = e.t + seconds;
  return { ...e, t, oscillators: e.oscillators.map((o) => prune(o, t)) };
}
export const stepForward = (e: Experiment): Experiment => ({ ...advance(e, STEP), playing: false });
export const setPlaying = (e: Experiment, playing: boolean): Experiment => ({ ...e, playing });
export const setRate = (e: Experiment, rate: number): Experiment =>
  ((RATES as readonly number[]).includes(rate) ? { ...e, rate } : e);

export function grab(e: Experiment, id: number, x: number): Experiment {
  if (!Number.isFinite(x)) return e;
  return update(e, id, (o) => ({
    ...o,
    limited: false,
    pieces: isHeld(o) ? o.pieces : [...o.pieces, { kind: "held", t0: e.t, points: [{ t: e.t, x: clampX(x) }] }],
  }));
}

export function drag(e: Experiment, id: number, x: number): Experiment {
  if (!Number.isFinite(x)) return e;
  return update(e, id, (o) => {
    const piece = last(o);
    if (piece.kind !== "held") return o;
    // while time is stopped the pen is lifted: only the latest position is kept
    const points = piece.points[piece.points.length - 1].t === e.t
      ? [...piece.points.slice(0, -1), { t: e.t, x: clampX(x) }]
      : [...piece.points, { t: e.t, x: clampX(x) }];
    return { ...o, pieces: [...o.pieces.slice(0, -1), { ...piece, points }] };
  });
}

export function release(e: Experiment, id: number, velocity: number): Experiment {
  return update(e, id, (o) => {
    if (!isHeld(o)) return o;
    const { x } = read(o, e.t);
    const asked = e.playing && Number.isFinite(velocity) ? velocity : 0;
    const { v, limited } = limitReleaseVelocity(o, x, asked);
    return { ...o, limited, start: { x, v }, pieces: [...o.pieces, { kind: "free", t0: e.t, x, v, m: o.m, k: o.k }] };
  });
}

export function setSystem(e: Experiment, id: number, change: Partial<SpringSystem>): Experiment {
  return update(e, id, (o) => {
    const next = {
      m: clampTo(Number.isFinite(change.m) ? (change.m as number) : o.m, MASS),
      k: clampTo(Number.isFinite(change.k) ? (change.k as number) : o.k, STIFFNESS),
    };
    if (next.m === o.m && next.k === o.k) return o;
    const start = retune(o, next, o.start);
    if (isHeld(o)) return { ...o, ...next, start, limited: false };
    const piece = last(o) as Extract<Piece, { kind: "free" }>;
    const now = stateAfter(piece, piece, e.t - piece.t0);
    const state = retune(piece, next, now);
    return { ...o, ...next, start, limited: false, pieces: [...o.pieces, { kind: "free", t0: e.t, x: state.x, v: state.v, ...next, retuned: true }] };
  });
}

export const clearTrace = (e: Experiment): Experiment => ({
  ...e,
  oscillators: e.oscillators.map((o) => {
    const piece = last(o);
    if (piece.kind === "held") return { ...o, pieces: [{ kind: "held", t0: e.t, points: [{ t: e.t, x: read(o, e.t).x }] }] };
    const s = stateAfter(piece, piece, e.t - piece.t0);
    return { ...o, pieces: [{ kind: "free", t0: e.t, x: s.x, v: s.v, m: o.m, k: o.k }] };
  }),
});

export const amplitudeNow = (o: Oscillator, t: number): number | null => {
  const { x, v } = read(o, t);
  return v === null ? null : amplitude(o, { x, v });
};

/** Release velocity in model m/s from the hand's recent samples (wall-clock ms), by a least-squares slope. */
export function flickVelocity(samples: readonly { wall: number; x: number }[], now: number, rate: number): number {
  const recent = samples.filter((s) => now - s.wall <= FLICK_WINDOW);
  if (recent.length < 2) return 0;
  const n = recent.length;
  const mt = recent.reduce((a, s) => a + s.wall, 0) / n;
  const mx = recent.reduce((a, s) => a + s.x, 0) / n;
  const den = recent.reduce((a, s) => a + (s.wall - mt) ** 2, 0);
  if (den === 0) return 0;
  const slope = recent.reduce((a, s) => a + (s.wall - mt) * (s.x - mx), 0) / den; // m per wall ms
  return (slope * 1000) / rate;
}
