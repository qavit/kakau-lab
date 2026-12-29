/**
 * Point-like pucks on a horizontal turntable (model `disk-kinetic-1`).
 *
 * Ground (inertial) frame, origin on the axle, counter-clockwise positive. A puck either sticks (static friction
 * supplies the whole acceleration of the disk point below it, radial AND tangential), slides (kinetic friction
 * opposite to its velocity relative to the disk surface), or has left the disk. Sliding is integrated with a fixed
 * step, so the result never depends on the frame rate.
 */
export const DISK_MODEL_VERSION = "disk-kinetic-1";
export const DISK = { radius: 0.5, g: 9.80665, dt: 0.001 } as const;
const TOLERANCE = 1e-9;

export type PuckState = "stuck" | "slide" | "held" | "gone";
export interface Puck {
  state: PuckState;
  mu: number;
  m: number;
  /** Position on the disk, meaningful while stuck. */
  r: number;
  phi: number;
  /** Ground-frame position and velocity, meaningful while sliding, held or gone. */
  x: number;
  y: number;
  vx: number;
  vy: number;
}
export interface Motion { theta: number; omega: number; alpha: number }

/** Acceleration needed to stay with a disk point at radius r: radial ω²r and tangential αr together. */
export const requiredAcceleration = (r: number, omega: number, alpha: number) => r * Math.hypot(omega * omega, alpha);

export type FrictionKind = "stick" | "critical" | "slip";
export function frictionCheck(r: number, mu: number, omega: number, alpha: number) {
  const required = requiredAcceleration(r, omega, alpha);
  const max = mu * DISK.g;
  const tolerance = TOLERANCE * Math.max(1, max);
  const kind: FrictionKind = required <= tolerance ? "stick" : Math.abs(required - max) <= tolerance ? "critical" : required < max ? "stick" : "slip";
  return { kind, required, max, radial: omega * omega * r, tangential: alpha * r };
}

/** A puck still marked as resting on the disk although the disk now asks for more than static friction can give
 *  (the clock is stopped, or it was just put there). It starts to slide on the next step. */
export const overLimit = (p: Puck, { omega, alpha }: Motion) => p.state === "stuck" && frictionCheck(p.r, p.mu, omega, alpha).kind === "slip";

/** |ω| at which a puck at r reaches the static limit while the disk has angular acceleration α. */
export function criticalOmega(mu: number, r: number, alpha = 0): number | null {
  if (!(r > 0)) return null;
  const budget = (mu * DISK.g / r) ** 2 - alpha * alpha;
  return budget < 0 ? 0 : budget ** 0.25;
}
/** Radius at which the static limit is reached; null when nothing is needed anywhere. */
export function criticalRadius(mu: number, omega: number, alpha = 0): number | null {
  const per = Math.hypot(omega * omega, alpha);
  return per > 0 ? (mu * DISK.g) / per : null;
}

/** The motor closes on its target with a bounded angular acceleration. */
export function motorStep(omega: number, target: number, alphaMax: number, dt: number = DISK.dt) {
  const change = Math.max(-alphaMax * dt, Math.min(alphaMax * dt, target - omega));
  const next = Math.abs(target - omega - change) < 1e-12 ? target : omega + change;
  return { omega: next, alpha: change / dt };
}

export const onDisk = (r: number, phi: number, theta: number) => [r * Math.cos(theta + phi), r * Math.sin(theta + phi)] as const;
/** Ground coordinates to disk-fixed coordinates, and back. */
export const toDisk = (x: number, y: number, theta: number) => [x * Math.cos(theta) + y * Math.sin(theta), -x * Math.sin(theta) + y * Math.cos(theta)] as const;
export const toGround = (x: number, y: number, theta: number) => toDisk(x, y, -theta);

/** Advance one puck by one step, from the disk state at the start of the step. */
export function stepPuck<P extends Puck>(puck: P, { theta, omega, alpha }: Motion, kappa: number, dt: number = DISK.dt): P {
  let p = puck;
  // The demand is tested at the faster end of the step, so a limit crossed just as the motor arrives is not skipped.
  const next = omega + alpha * dt;
  const peak = Math.abs(next) > Math.abs(omega) ? next : omega;
  if (p.state === "stuck") {
    if (frictionCheck(p.r, p.mu, peak, alpha).kind !== "slip") return p;
    const [x, y] = onDisk(p.r, p.phi, theta);
    p = { ...p, state: "slide", x, y, vx: -omega * y, vy: omega * x }; // velocity is continuous at onset
  }
  if (p.state !== "slide") return p;
  const kinetic = kappa * p.mu * DISK.g;
  const rx = p.vx + omega * p.y;
  const ry = p.vy - omega * p.x;
  const relative = Math.hypot(rx, ry);
  // acceleration of the disk point under the puck
  const nx = -omega * omega * p.x - alpha * p.y;
  const ny = -omega * omega * p.y + alpha * p.x;
  const n = Math.hypot(nx, ny);
  const still = relative < 1e-9;
  // rate of change of the relative speed: it may stick only when that speed is zero, or reaching zero in this step
  const rate = still ? 0 : -kinetic - (rx * nx + ry * ny) / relative;
  const r = Math.hypot(p.x, p.y);
  if ((still || (rate < 0 && relative <= -rate * dt)) && frictionCheck(r, p.mu, peak, alpha).kind !== "slip") {
    return { ...p, state: "stuck", r, phi: Math.atan2(p.y, p.x) - theta, vx: 0, vy: 0 };
  }
  const ax = !still ? (-kinetic * rx) / relative : n > 0 ? (kinetic * nx) / n : 0;
  const ay = !still ? (-kinetic * ry) / relative : n > 0 ? (kinetic * ny) / n : 0;
  const vx = p.vx + ax * dt;
  const vy = p.vy + ay * dt;
  const x = p.x + ((p.vx + vx) / 2) * dt;
  const y = p.y + ((p.vy + vy) / 2) * dt;
  return { ...p, x, y, vx, vy, state: Math.hypot(x, y) > DISK.radius ? "gone" : "slide" };
}

export interface Kinematics {
  x: number; y: number; r: number;
  /** Ground-frame velocity and acceleration. */
  vx: number; vy: number; ax: number; ay: number;
  /** Velocity relative to the disk point below, in ground components. */
  relx: number; rely: number;
  /** Friction force in newtons; null when there is none to show: hand-held, gone, or a demand friction cannot meet. */
  friction: readonly [number, number] | null;
}
export function kinematics(p: Puck, { theta, omega, alpha }: Motion, kappa: number): Kinematics {
  if (p.state === "stuck") {
    const [x, y] = onDisk(p.r, p.phi, theta);
    const ax = -omega * omega * x - alpha * y;
    const ay = -omega * omega * y + alpha * x;
    return { x, y, r: p.r, vx: -omega * y, vy: omega * x, ax, ay, relx: 0, rely: 0, friction: overLimit(p, { theta, omega, alpha }) ? null : [p.m * ax, p.m * ay] };
  }
  const { x, y } = p;
  const r = Math.hypot(x, y);
  if (p.state !== "slide") return { x, y, r, vx: 0, vy: 0, ax: 0, ay: 0, relx: 0, rely: 0, friction: null };
  const relx = p.vx + omega * y;
  const rely = p.vy - omega * x;
  const relative = Math.hypot(relx, rely);
  let dx = relative > 1e-9 ? -relx : -omega * omega * x - alpha * y;
  let dy = relative > 1e-9 ? -rely : -omega * omega * y + alpha * x;
  const d = Math.hypot(dx, dy) || 1;
  dx /= d;
  dy /= d;
  const a = kappa * p.mu * DISK.g;
  return { x, y, r, vx: p.vx, vy: p.vy, ax: a * dx, ay: a * dy, relx, rely, friction: [p.m * a * dx, p.m * a * dy] };
}
