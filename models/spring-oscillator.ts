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

export const DEFAULT_X = [0.16, -0.06] as const;
export const ADDED_X = 0.08;

export const createExperiment = (playing = false): Experiment =>
  ({ t: 0, playing, rate: 1, oscillators: DEFAULT_X.map((x, id) => makeOscillator(id, 0, x)) });

export interface InitialCondition { m: number; k: number; x0: number; v0: number }

export const isAllowed = (sys: SpringSystem, x: number, v: number) =>
  Number.isFinite(x) && Number.isFinite(v) && amplitude(sys, { x, v }) <= AMPLITUDE_MAX * (1 + 1e-9);

/** A paused experiment at t = 0 from starting conditions that have already been validated. */
export function experimentFrom(list: readonly InitialCondition[]): Experiment {
  return {
    t: 0, playing: false, rate: 1,
    oscillators: list.map(({ m, k, x0, v0 }, id) => ({
      id, m, k, start: { x: x0, v: v0 }, limited: false, pieces: [{ kind: "free", t0: 0, x: x0, v: v0, m, k }],
    })),
  };
}

/** The new oscillator takes the lowest free id, which fixes its shape and line style. */
export function addOscillator(e: Experiment): Experiment {
  const id = [0, 1, 2].slice(0, MAX_OSCILLATORS).find((n) => !e.oscillators.some((o) => o.id === n));
  if (id === undefined) return e;
  return { ...e, oscillators: [...e.oscillators, makeOscillator(id, e.t, ADDED_X)].sort((a, b) => a.id - b.id) };
}

export const removeOscillator = (e: Experiment, id: number): Experiment =>
  e.oscillators.length < 2 ? e : { ...e, oscillators: e.oscillators.filter((o) => o.id !== id) };

const last = (o: Oscillator) => o.pieces[o.pieces.length - 1];
export const isHeld = (o: Oscillator) => last(o).kind === "held";

/** Position and velocity now; velocity is null while the hand holds the block. */
export function read(o: Oscillator, t: number): { x: number; v: number | null } {
  const piece = last(o);
  if (piece.kind === "held") return { x: piece.points[piece.points.length - 1].x, v: null };
  const s = stateAfter(piece, piece, t - piece.t0);
  return { x: s.x, v: s.v };
}

/** Position and velocity at a past instant; null before the history, v null while held. */
export function stateAt(o: Oscillator, t: number): { x: number; v: number | null; a: number | null } | null {
  for (let i = o.pieces.length - 1; i >= 0; i -= 1) {
    const piece = o.pieces[i];
    if (piece.t0 > t) continue;
    if (piece.kind === "free") {
      const s = stateAfter(piece, piece, t - piece.t0);
      return { x: s.x, v: s.v, a: s.a };
    }
    let x = piece.points[0].x;
    for (const p of piece.points) { if (p.t > t) break; x = p.x; }
    return { x, v: null, a: null };
  }
  return null;
}
export const positionAt = (o: Oscillator, t: number): number | null => stateAt(o, t)?.x ?? null;

/** Instants where the position is discontinuous (moved while time stood still): no line may join across them. */
export function jumpTimes(o: Oscillator): number[] {
  const at = (piece: Piece, t: number) =>
    piece.kind === "free" ? stateAfter(piece, piece, t - piece.t0).x : piece.points[piece.points.length - 1].x;
  return o.pieces.slice(1).filter((piece, i) => {
    const before = at(o.pieces[i], piece.t0);
    const after = piece.kind === "free" ? piece.x : piece.points[0].x;
    return Math.abs(after - before) > 1e-6;
  }).map((piece) => piece.t0);
}

/** Every oscillator starts again from its own starting condition at the same instant. */
export const restartAll = (e: Experiment): Experiment => ({
  ...e,
  oscillators: e.oscillators.map((o) =>
    ({ ...o, limited: false, pieces: [...o.pieces, { kind: "free", t0: e.t, ...o.start, m: o.m, k: o.k }] })),
});

/** Starting condition typed by hand: refused (unchanged) when it exceeds the amplitude limit. */
export function applyInitial(e: Experiment, id: number, x: number, v: number): Experiment {
  const target = e.oscillators.find((o) => o.id === id);
  if (!target || !isAllowed(target, x, v)) return e;
  return update(e, id, (o) =>
    ({ ...o, limited: false, start: { x, v }, pieces: push(o.pieces, { kind: "free", t0: e.t, x, v, m: o.m, k: o.k }) }));
}

/** A free piece that begins at the same instant as the last one replaces it: a slider dragged while time stands still
 *  must not pile up history. */
function push(pieces: Piece[], piece: Piece): Piece[] {
  const before = pieces[pieces.length - 1];
  return before.kind === "free" && before.t0 === piece.t0 ? [...pieces.slice(0, -1), piece] : [...pieces, piece];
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

/** `exact` keeps the value as solved from an equation; a slider of m or k itself stays on its steps. */
export function setSystem(e: Experiment, id: number, change: Partial<SpringSystem>, exact = false): Experiment {
  return update(e, id, (o) => {
    const fit = (value: number | undefined, now: number, limits: typeof MASS | typeof STIFFNESS) =>
      !Number.isFinite(value) ? now : exact ? Math.min(limits.max, Math.max(limits.min, value as number)) : clampTo(value as number, limits);
    const next = { m: fit(change.m, o.m, MASS), k: fit(change.k, o.k, STIFFNESS) };
    if (next.m === o.m && next.k === o.k) return o;
    const start = retune(o, next, o.start);
    if (isHeld(o)) return { ...o, ...next, start, limited: false };
    const piece = last(o) as Extract<Piece, { kind: "free" }>;
    const now = stateAfter(piece, piece, e.t - piece.t0);
    const state = retune(piece, next, now);
    return { ...o, ...next, start, limited: false, pieces: push(o.pieces, { kind: "free", t0: e.t, x: state.x, v: state.v, ...next, retuned: true }) };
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
