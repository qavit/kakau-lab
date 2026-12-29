/** Where the road, the car and the force directions are in the 3D scene (z up). Pure geometry, no three.js.
 *  Lengths on screen are schematic: the drawn radius is 2.8 + r/100 units and the road width is fixed, so a longer
 *  radius always draws a wider ring, but road and car are not to the scale of the radius. Angles are true. */
import type { Vec3 } from "../components/stage3d/math.ts";

export const HALF_WIDTH = 1.1;
/** height of the inner road edge above the ground */
export const LIFT = 0.06;
/** the car is drawn this many times its unit model, so that it and its forces can be read */
export const CAR_SCALE = 1.9;
/** height of the drawn point mass above the road surface, along the road normal */
export const CAR_HEIGHT = 0.3 * CAR_SCALE;

export const drawnRadius = (r: number) => 2.8 + r / 100;
export const radiusFromDrawn = (rho: number) => (rho - 2.8) * 100;

/** The stage `span` (half of its shorter side) that shows ±halfWidth × ±halfHeight at this width/height ratio. */
export const fitSpan = (halfWidth: number, halfHeight: number, aspect: number) =>
  Math.max(halfWidth / Math.max(1, aspect), halfHeight * Math.min(1, aspect));

/** Framing of the whole road. `reach` is the longest drawn force arrow; the result does not depend on the phase. */
export function overviewSpan(view: "oblique" | "top" | "side", r: number, aspect: number, reach: number): number {
  const edge = drawnRadius(r) + HALF_WIDTH + 0.3;
  if (view === "top") return fitSpan(edge, edge, aspect);
  if (view === "side") return fitSpan(edge, reach + 0.8, aspect);
  return fitSpan(edge, drawnRadius(r) * Math.sin((33 * Math.PI) / 180) + reach * 0.85 + 0.5, aspect);
}

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Unit vectors at azimuth φ on a road banked by θ (rad). */
export function frame(phi: number, theta: number) {
  const radial: Vec3 = [Math.cos(phi), Math.sin(phi), 0];
  const up: Vec3 = [0, 0, 1];
  return {
    radial, up,
    /** direction of travel (counter-clockwise from above) */
    forward: [-Math.sin(phi), Math.cos(phi), 0] as Vec3,
    /** road normal: up and towards the centre */
    normal: [-Math.sin(theta) * radial[0], -Math.sin(theta) * radial[1], Math.cos(theta)] as Vec3,
    /** along the slope, up and outwards */
    upSlope: [Math.cos(theta) * radial[0], Math.cos(theta) * radial[1], Math.sin(theta)] as Vec3,
  };
}

/** A point of the road surface: `s` units up the slope from the middle of the road. */
export function roadPoint(r: number, theta: number, phi: number, s = 0): Vec3 {
  const rho = drawnRadius(r) + s * Math.cos(theta);
  return [rho * Math.cos(phi), rho * Math.sin(phi), LIFT + (HALF_WIDTH + s) * Math.sin(theta)];
}
export const carPoint = (r: number, theta: number, phi: number): Vec3 => add(roadPoint(r, theta, phi), frame(phi, theta).normal, CAR_HEIGHT);

/** Force vectors in world axes, newtons. `net` is the sum of the three; it is the horizontal resultant. */
export function forceVectors(phi: number, theta: number, forces: { weight: number; normal: number; friction: number }) {
  const at = frame(phi, theta);
  const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
  const weight = scale(at.up, -forces.weight), normal = scale(at.normal, forces.normal), friction = scale(at.upSlope, forces.friction);
  return { weight, normal, friction, net: add(add(weight, normal), friction) };
}
