/**
 * Uniform circular motion (UCM), analytic kinematics. Pure science: no React, no DOM, no rendering.
 *
 * Plane x–y, centre at the origin, counter-clockwise positive. The state is the circle (radius, signed angular
 * velocity) and the starting angle; everything else is derived. This is kinematics only: it says nothing about
 * which force produces the centripetal acceleration.
 */
export const UCM_MODEL_VERSION = "ucm-analytic-1";

export type Vec2 = readonly [x: number, y: number];
export type UcmSetup = { readonly radius: number; readonly omega: number; readonly theta0: number };

/** Teaching ranges (SI). They bound the interface; the equations themselves hold for any finite values. */
export const UCM_LIMITS = {
  radius: { min: 0.5, max: 4 },
  omega: { min: -6, max: 6 },
  speed: { min: 0, max: 6 },
} as const;

const finite = (value: number) => Number.isFinite(value);

/** Returns a reason string, or null when the setup is a valid circle. */
export function validateUcmSetup(setup: UcmSetup): string | null {
  if (![setup.radius, setup.omega, setup.theta0].every(finite)) return "not-finite";
  if (setup.radius <= 0) return "radius";
  return null;
}

const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
export const magnitude = (a: Vec2) => Math.hypot(a[0], a[1]);
const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];

export interface UcmKinematics {
  theta: number;
  position: Vec2;
  velocity: Vec2;
  acceleration: Vec2;
  speed: number;
  centripetal: number;
}

export function ucmKinematics(setup: UcmSetup, time: number): UcmKinematics {
  const { radius: R, omega: w } = setup;
  const theta = setup.theta0 + w * time;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return {
    theta,
    position: [R * c, R * s],
    velocity: [-R * w * s, R * w * c],
    acceleration: [-R * w * w * c, -R * w * w * s],
    speed: Math.abs(w) * R,
    centripetal: w * w * R,
  };
}

/** Period in seconds, or null when omega = 0 (no motion, no period). */
export function ucmPeriod(setup: UcmSetup): number | null {
  return setup.omega === 0 ? null : (2 * Math.PI) / Math.abs(setup.omega);
}

/** Signed angular velocity for a given speed, keeping the direction of rotation. */
export function omegaForSpeed(speed: number, radius: number, direction: 1 | -1): number {
  return (direction * speed) / radius;
}

export interface InstantComparison {
  t1: number;
  t2: number;
  dt: number;
  v1: Vec2;
  v2: Vec2;
  /** v(t2) − v(t1). */
  dv: Vec2;
  /** Δv/Δt, the average acceleration over the interval. */
  averageAcceleration: Vec2;
  /** Instantaneous acceleration at t1, the limit of the difference quotient as Δt → 0. */
  accelerationAtT1: Vec2;
  /** Turn angle of the velocity over the interval, ω·Δt (signed). */
  turnAngle: number;
  /** |Δv| / |a(t1)·Δt|: how much of the instantaneous value the difference quotient reproduces. */
  magnitudeRatio: number | null;
  /** Angle between Δv/Δt and a(t1); equals |ω·Δt|/2 while the turn is under one full revolution. */
  directionErrorRad: number | null;
  /** Δv/Δt points exactly along a at the midpoint t1 + Δt/2 (central direction). */
  accelerationAtMidpoint: Vec2;
  /** The interval covers at least one full turn, so Δv/Δt no longer represents the acceleration. */
  fullTurnOrMore: boolean;
  /** Δv is zero although the acceleration is not (Δt is a whole number of periods). */
  velocitiesCoincide: boolean;
}

/** Compare the velocity at t1 and t1 + dt. dt may be negative; dt = 0 yields null quotient fields. */
export function compareInstants(setup: UcmSetup, t1: number, dt: number): InstantComparison {
  const t2 = t1 + dt;
  const k1 = ucmKinematics(setup, t1);
  const k2 = ucmKinematics(setup, t2);
  const mid = ucmKinematics(setup, t1 + dt / 2);
  const dv = sub(k2.velocity, k1.velocity);
  const aBar: Vec2 = dt === 0 ? [0, 0] : [dv[0] / dt, dv[1] / dt];
  const aMag = magnitude(k1.acceleration);
  const aBarMag = magnitude(aBar);
  const turnAngle = setup.omega * dt;
  const tolerance = 1e-9 * Math.max(1, k1.speed);
  const coincide = dt !== 0 && aMag > 0 && magnitude(dv) <= tolerance;
  // Δv = 0 (Δt a whole number of periods): Δv/Δt is the zero vector and has no direction, so no gap is defined.
  const usable = dt !== 0 && aMag > 0 && !coincide && aBarMag > 1e-12 * Math.max(1, aMag);
  const cos = usable ? dot(aBar, k1.acceleration) / (aBarMag * aMag) : 1;
  return {
    t1,
    t2,
    dt,
    v1: k1.velocity,
    v2: k2.velocity,
    dv,
    averageAcceleration: aBar,
    accelerationAtT1: k1.acceleration,
    turnAngle,
    magnitudeRatio: dt !== 0 && aMag > 0 ? aBarMag / aMag : null,
    directionErrorRad: usable ? Math.acos(Math.min(1, Math.max(-1, cos))) : null,
    accelerationAtMidpoint: mid.acceleration,
    fullTurnOrMore: Math.abs(turnAngle) >= 2 * Math.PI,
    velocitiesCoincide: coincide,
  };
}

const wrapPi = (x: number) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));

/** The time nearest to `current` at which the particle is at world angle `phi` (radians, counter-clockwise from +x). Null when ω = 0. */
export function nearestTimeAtAngle(setup: UcmSetup, current: number, phi: number): number | null {
  if (setup.omega === 0) return null;
  return current + wrapPi(phi - (setup.theta0 + setup.omega * current)) / setup.omega;
}

/**
 * Δt for a t₂ handle dragged to world angle `phi`. ω·Δt ≡ phi − θ(t₁) (mod 2π); of the infinitely many solutions this
 * returns the one closest to `currentDt`, so pressing the handle does not move it and a continuous drag can pass one
 * full turn. Null when ω = 0.
 */
export function dtForT2Angle(setup: UcmSetup, t1: number, phi: number, currentDt: number): number | null {
  const t2 = nearestTimeAtAngle(setup, t1 + currentDt, phi);
  return t2 === null ? null : t2 - t1;
}
