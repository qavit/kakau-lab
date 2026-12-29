/** Steady conical pendulum: a point mass on an ideal string from a fixed support on the axis. Closed form, SI units.
 * The full spherical pendulum is not modelled. */
export const CONICAL_MODEL_VERSION = "conical-analytic-1";
export const GRAVITY = 9.80665;
const DEG = Math.PI / 180;
export const LENGTH = { min: 0.3, max: 2 } as const; // m
export const MASS = { min: 0.1, max: 2 } as const; // kg
export const ANGLE = { min: 0, max: 80 * DEG } as const; // rad
const TOLERANCE = 1e-9;

/** Only one of the two is stored: the other follows. `omega` is the angular speed of the chosen steady motion,
 *  not a motor: the string cannot drive the bob round. */
export type Drive = { kind: "angle"; theta: number } | { kind: "omega"; omega: number };
export interface Setup { length: number; mass: number; drive: Drive }

interface Forces { length: number; mass: number; omegaCritical: number; weight: number; tension: number; horizontalNet: number }
export type Solution = Forces & (
  | { kind: "hanging"; theta: 0; radius: 0; depth: number; speed: 0; acceleration: 0; omega: number | null; period: null }
  | { kind: "conical"; theta: number; radius: number; depth: number; speed: number; acceleration: number; omega: number; period: number }
);

export const criticalOmega = (length: number) => Math.sqrt(GRAVITY / length);
/** ω² = g / (L cos θ). At θ = 0 this is the limit of the cone, not a motion of the hanging bob. */
export const omegaForAngle = (length: number, theta: number) => Math.sqrt(GRAVITY / (length * Math.cos(theta)));
export const omegaMax = (length: number) => omegaForAngle(length, ANGLE.max);

const inside = (x: number, { min, max }: { min: number; max: number }) => Number.isFinite(x) && x >= min * (1 - TOLERANCE) - TOLERANCE && x <= max * (1 + TOLERANCE) + TOLERANCE;

/** null when the setup can be solved; otherwise what is wrong with it. */
export function validateSetup({ length, mass, drive }: Setup): "length" | "mass" | "angle" | "omega" | null {
  if (!inside(length, LENGTH)) return "length";
  if (!inside(mass, MASS)) return "mass";
  if (drive.kind === "angle") return inside(drive.theta, ANGLE) ? null : "angle";
  return drive.kind === "omega" && inside(drive.omega, { min: 0, max: omegaMax(length) }) ? null : "omega";
}

export function solveConical(setup: Setup): Solution {
  const problem = validateSetup(setup);
  if (problem) throw new RangeError(`conical pendulum: bad ${problem}`);
  const { length, mass, drive } = setup;
  const omegaCritical = criticalOmega(length);
  const weight = mass * GRAVITY;
  const hanging = drive.kind === "angle" ? drive.theta <= TOLERANCE : drive.omega <= omegaCritical * (1 + TOLERANCE);
  if (hanging) {
    return {
      kind: "hanging", length, mass, theta: 0, radius: 0, depth: length, speed: 0, acceleration: 0, period: null,
      omega: drive.kind === "omega" ? drive.omega : null, omegaCritical, weight, tension: weight, horizontalNet: 0,
    };
  }
  const theta = drive.kind === "angle" ? drive.theta : Math.acos(GRAVITY / (drive.omega ** 2 * length));
  const omega = drive.kind === "omega" ? drive.omega : omegaForAngle(length, theta);
  const radius = length * Math.sin(theta);
  const depth = length * Math.cos(theta); // h: how far the orbit plane lies below the support
  const tension = weight / Math.cos(theta);
  return {
    kind: "conical", length, mass, theta, radius, depth, omega, omegaCritical, weight, tension,
    speed: omega * radius, acceleration: omega * omega * radius, period: (2 * Math.PI) / omega,
    horizontalNet: tension * Math.sin(theta),
  };
}

export type Vec3 = [x: number, y: number, z: number];
/** Position, velocity, acceleration and the forces at azimuth φ. World axes: support at the origin, y up;
 *  counter-clockwise seen from above is positive (x = r cos φ, z = −r sin φ). */
export function vectorsAt(s: Solution, phase: number) {
  const c = Math.cos(phase), n = Math.sin(phase);
  const position: Vec3 = [s.radius * c, -s.depth, -s.radius * n];
  const velocity: Vec3 = [-s.speed * n, 0, -s.speed * c];
  const acceleration: Vec3 = [-s.acceleration * c, 0, s.acceleration * n];
  /** Along the string, towards the support. */
  const tension: Vec3 = [(-s.tension * position[0]) / s.length, (-s.tension * position[1]) / s.length, (-s.tension * position[2]) / s.length];
  const weight: Vec3 = [0, -s.weight, 0];
  const net: Vec3 = [tension[0] + weight[0], tension[1] + weight[1], tension[2] + weight[2]];
  return { position, velocity, acceleration, tension, weight, net };
}
