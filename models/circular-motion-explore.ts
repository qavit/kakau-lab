/**
 * State for the exploration prototypes: one or two bodies whose radius and angular velocity the user changes while
 * they move. Kinematics stays in `lib/science`; this only accumulates what happens over time (angle turned, path
 * walked, lap timing), which a closed form cannot give once the parameters have been changed mid-run.
 */
export const EXPLORE_LIMITS = { radius: { min: 1, max: 3 }, omega: { min: -2.5, max: 2.5 } } as const;

export type Lock = "omega" | "speed" | "free";

export interface Body {
  radius: number;
  omega: number;
  /** Position angle, unwrapped, counter-clockwise from +x. */
  theta: number;
  /** Total angle turned since the last reset, either direction (rad). */
  turned: number;
  /** Total arc length walked since the last reset (m). */
  path: number;
  /** Stopwatch of the current lap; `last` is the duration of the latest lap completed without any change. */
  lap: { angle: number; time: number; last: number | null };
}

const TAU = 2 * Math.PI;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const noLap = { angle: 0, time: 0, last: null };

export const makeBody = (radius: number, omega: number, theta = 0): Body => ({ radius, omega, theta, turned: 0, path: 0, lap: noLap });
export const resetBody = (b: Body): Body => makeBody(b.radius, b.omega);

export function step(b: Body, dt: number): Body {
  if (b.omega === 0 || dt <= 0) return b;
  const d = Math.abs(b.omega) * dt;
  let angle = b.lap.angle + d;
  let time = b.lap.time + dt;
  let last = b.lap.last;
  if (angle >= TAU) {
    const over = (angle % TAU) / Math.abs(b.omega);
    last = TAU / Math.abs(b.omega);
    angle %= TAU;
    time = over;
  }
  return { ...b, theta: b.theta + b.omega * dt, turned: b.turned + d, path: b.path + d * b.radius, lap: { angle, time, last } };
}

/** Move by hand to the position angle `phi`, the short way round. The hand-moved arc counts as walked. */
export function moveTo(b: Body, phi: number): Body {
  const d = phi - b.theta - TAU * Math.round((phi - b.theta) / TAU);
  return { ...b, theta: b.theta + d, turned: b.turned + Math.abs(d), path: b.path + Math.abs(d) * b.radius, lap: noLap };
}

/** The period depends on ω alone, so the lap stopwatch restarts only when ω changes. */
const withMotion = (b: Body, radius: number, omega: number): Body => ({ ...b, radius, omega, lap: omega === b.omega ? b.lap : noLap });
const speed = (b: Body) => Math.abs(b.omega) * b.radius;
const sign = (w: number) => (w < 0 ? -1 : 1);

/** Give both bodies speed `v`, limited to what the tighter circle can reach within the ω limit. */
function sameSpeed(bodies: readonly Body[], v: number, directions: readonly number[]): Body[] {
  const top = Math.min(...bodies.map((b) => b.radius)) * EXPLORE_LIMITS.omega.max;
  const u = clamp(v, 0, top);
  return bodies.map((b, i) => withMotion(b, b.radius, (directions[i] * u) / b.radius));
}

export function setOmega(bodies: readonly Body[], i: number, omega: number, lock: Lock): Body[] {
  const w = clamp(omega, EXPLORE_LIMITS.omega.min, EXPLORE_LIMITS.omega.max);
  if (lock === "omega") return bodies.map((b) => withMotion(b, b.radius, w));
  if (lock === "speed") return sameSpeed(bodies, Math.abs(w) * bodies[i].radius, bodies.map(() => sign(w)));
  return bodies.map((b, j) => (i === j ? withMotion(b, b.radius, w) : b));
}

/** Changing a radius keeps ω, except under the speed lock (or `keepSpeed` for a single body), which keeps v. */
export function setRadius(bodies: readonly Body[], i: number, radius: number, lock: Lock, keepSpeed = false): Body[] {
  const r = clamp(radius, EXPLORE_LIMITS.radius.min, EXPLORE_LIMITS.radius.max);
  const next = bodies.map((b, j) => {
    if (i !== j) return b;
    const omega = keepSpeed || lock === "speed" ? clamp((sign(b.omega) * speed(b)) / r, EXPLORE_LIMITS.omega.min, EXPLORE_LIMITS.omega.max) : b.omega;
    return withMotion(b, r, omega);
  });
  return lock === "speed" ? sameSpeed(next, speed(next[i]), next.map((b) => sign(b.omega))) : next;
}

/** Turning a lock on makes body 2 follow body 1 at once; "free" changes nothing. */
export function applyLock(bodies: readonly Body[], lock: Lock): Body[] {
  if (lock === "omega") return setOmega(bodies, 0, bodies[0].omega, lock);
  if (lock === "speed") return sameSpeed(bodies, speed(bodies[0]), bodies.map(() => sign(bodies[0].omega)));
  return [...bodies];
}
