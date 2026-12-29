/**
 * Simulated time for the concept prototypes: a cursor `t` and an observation interval [t1, t2]. Every motion shown
 * against this clock is the closed form θ(t) = ωt, so scrubbing and replaying are exact. The playback rate only
 * changes how fast `t` advances on the wall clock; it never changes ω.
 */
export const CLOCK = { max: 12, step: 0.1, rates: [0.25, 0.5, 1, 2] } as const;

export interface Clock { t: number; t1: number; t2: number; follow: boolean }

const clamp = (x: number) => Math.min(CLOCK.max, Math.max(0, Math.round(x * 1000) / 1000));

export const initialClock: Clock = { t: 1, t1: 0, t2: 1, follow: true };

/** Move the cursor. While `follow` is on, the end of the interval is the cursor, and the start never passes it. */
export function seek(c: Clock, t: number): Clock {
  const next = clamp(t);
  if (!c.follow) return { ...c, t: next };
  return { ...c, t: next, t2: next, t1: Math.min(c.t1, next) };
}
export const setStart = (c: Clock, t1: number): Clock => ({ ...c, t1: clamp(t1), t2: Math.max(c.t2, clamp(t1)), follow: c.follow && clamp(t1) <= c.t });
export const setEnd = (c: Clock, t2: number): Clock => ({ ...c, t2: clamp(t2), t1: Math.min(c.t1, clamp(t2)), follow: false });
export const setFollow = (c: Clock, follow: boolean): Clock => (follow ? seek({ ...c, follow: true }, c.t) : { ...c, follow: false });

export interface Interval {
  dt: number;
  /** Signed angular displacement over the interval (rad); may exceed a full turn. */
  dtheta: number;
  /** Path length along the circle (m), never negative. */
  path: number;
  /** Δθ/Δt, undefined (null) for an empty interval. */
  omega: number | null;
}

export function interval(omega: number, radius: number, t1: number, t2: number): Interval {
  const dt = t2 - t1;
  const dtheta = omega * dt;
  return { dt, dtheta, path: radius * Math.abs(dtheta), omega: dt > 0 ? dtheta / dt : null };
}

/** Cycles completed in a duration, for a period T; no period (rest) means none. */
export const cycles = (period: number | null, duration: number) => (period === null ? 0 : duration / period);
