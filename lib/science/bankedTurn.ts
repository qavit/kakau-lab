/**
 * Banked turn: a point-mass vehicle in steady circular motion of radius r on a road banked by θ (outer side higher),
 * with lateral static friction only. SI units; θ in radians. Friction is signed along the slope, **up-slope
 * (outward) positive**. Closed form; nothing here integrates in time and nothing models what happens after a slide.
 */
export const BANK_MODEL_VERSION = "bank-static-1";
export const GRAVITY = 9.80665;
/** Forces within this fraction of the weight of each other count as equal. */
export const TOLERANCE = 1e-9;

export interface BankInput {
  /** radius of the horizontal circle, m */
  r: number;
  /** bank angle, rad, 0 ≤ θ < π/2 */
  theta: number;
  /** coefficient of static friction */
  mu: number;
  /** speed, m/s */
  v: number;
  /** mass, kg */
  m: number;
  g?: number;
}

export type BankKind = "design" | "friction-up" | "friction-down" | "slides-down" | "slides-out";

export interface BankState {
  kind: BankKind;
  feasible: boolean;
  /** v = 0 and held by friction: a parked car, not circular motion. */
  atRest: boolean;
  weight: number;
  /** Normal force needed for this circle. When `feasible` is false it is a requirement, not a force that acts. */
  normal: number;
  /** Friction needed, signed (up-slope positive). Same caveat. */
  friction: number;
  /** μs·N of the required normal force. */
  frictionMax: number;
  /** v²/r, horizontal, towards the centre. */
  acceleration: number;
  /** m v²/r, the horizontal resultant the circle needs. */
  resultant: number;
  designSpeed: number;
  vMin: number;
  /** null: no upper limit in this model (μs·tanθ ≥ 1). */
  vMax: number | null;
}

function check(values: number[]) {
  if (!values.every(Number.isFinite)) throw new RangeError("banked turn: inputs must be finite");
}

export function designSpeed(r: number, theta: number, g = GRAVITY): number {
  check([r, theta, g]);
  return Math.sqrt(g * r * Math.tan(theta));
}

export function speedLimits(r: number, theta: number, mu: number, g = GRAVITY): { min: number; max: number | null } {
  check([r, theta, mu, g]);
  const t = Math.tan(theta);
  const min = t <= mu ? 0 : Math.sqrt((g * r * (t - mu)) / (1 + mu * t));
  const room = 1 - mu * t;
  const max = room <= TOLERANCE ? null : Math.sqrt((g * r * (t + mu)) / room);
  return { min, max };
}

export function evaluateBank({ r, theta, mu, v, m, g = GRAVITY }: BankInput): BankState {
  check([r, theta, mu, v, m, g]);
  if (r <= 0 || m <= 0 || g <= 0 || mu < 0 || v < 0 || theta < 0 || theta >= Math.PI / 2) throw new RangeError("banked turn: input out of domain");
  const acceleration = (v * v) / r;
  const weight = m * g;
  const normal = m * (g * Math.cos(theta) + acceleration * Math.sin(theta));
  const friction = m * (g * Math.sin(theta) - acceleration * Math.cos(theta));
  const frictionMax = mu * normal;
  const slack = TOLERANCE * weight;
  const holds = Math.abs(friction) <= frictionMax + slack;
  const kind: BankKind = !holds
    ? (friction > 0 ? "slides-down" : "slides-out")
    : Math.abs(friction) <= slack ? "design" : friction > 0 ? "friction-up" : "friction-down";
  const limits = speedLimits(r, theta, mu, g);
  return {
    kind, feasible: holds, atRest: v === 0 && holds, weight, normal, friction, frictionMax, acceleration,
    resultant: m * acceleration, designSpeed: designSpeed(r, theta, g), vMin: limits.min, vMax: limits.max,
  };
}
