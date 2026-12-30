/**
 * Angular functions: complex spherical harmonics and the real combinations chemistry draws.
 *
 * θ is the polar angle from +z, φ the azimuth from +x. Y_l^m carries the Condon–Shortley phase.
 *
 * A real harmonic is labelled by a signed `component`, which is NOT a magnetic quantum number.
 * For component ≠ 0 the function mixes m = +|component| and m = −|component| equally:
 *
 *   component = +k :  S = √2 (−1)^k Re Y_l^k   ∝ cos kφ    (k=1: p_x, d_xz;  k=2: d_x²−y²)
 *   component = −k :  S = √2 (−1)^k Im Y_l^k   ∝ sin kφ    (k=1: p_y, d_yz;  k=2: d_xy)
 *   component =  0 :  S = Y_l^0                             (s, p_z, d_z²)
 *
 * With this sign choice p_x, p_y, p_z are positive on the +x, +y, +z side, d_xy is positive where
 * xy > 0, and so on: the label itself is the sign rule. The overall sign has no physical meaning.
 */
import { associatedLegendre, factorialRatio } from "./specialFunctions.ts";

export type Complex = { re: number; im: number };

export function assertAngularNumbers(l: number, m: number): void {
  if (!Number.isInteger(l) || l < 0) throw new RangeError(`l must be a non-negative integer, got ${l}`);
  if (!Number.isInteger(m) || Math.abs(m) > l) throw new RangeError(`|m| must be an integer not exceeding l = ${l}, got ${m}`);
}

/** √[(2l+1)/4π · (l−m)!/(l+m)!] for m ≥ 0. */
function harmonicNorm(l: number, m: number): number {
  return Math.sqrt(((2 * l + 1) / (4 * Math.PI)) * factorialRatio(l - m, l + m));
}

/** Complex spherical harmonic Y_l^m(θ, φ), Condon–Shortley phase included. */
export function sphericalHarmonic(l: number, m: number, cosTheta: number, phi: number): Complex {
  assertAngularNumbers(l, m);
  const k = Math.abs(m);
  const parity = k % 2 === 0 ? 1 : -1;
  const magnitude = harmonicNorm(l, k) * associatedLegendre(l, k, cosTheta);
  // Y_l^{−k} = (−1)^k conj(Y_l^k), so the phase factor survives only for m > 0.
  const sign = m > 0 ? parity : 1;
  return { re: sign * magnitude * Math.cos(m * phi), im: sign * magnitude * Math.sin(m * phi) };
}

/** Real harmonic S_{l,component}(θ, φ), normalized over the sphere. */
export function realHarmonic(l: number, component: number, cosTheta: number, phi: number): number {
  assertAngularNumbers(l, component);
  const k = Math.abs(component);
  const polar = harmonicNorm(l, k) * associatedLegendre(l, k, cosTheta);
  if (component === 0) return polar;
  return Math.SQRT2 * polar * (component > 0 ? Math.cos(k * phi) : Math.sin(k * phi));
}

/** The expansion S_{l,component} = Σ c_m Y_l^m, as the non-zero (m, c_m) pairs. */
export function realHarmonicExpansion(l: number, component: number): Array<{ m: number; coefficient: Complex }> {
  assertAngularNumbers(l, component);
  if (component === 0) return [{ m: 0, coefficient: { re: 1, im: 0 } }];
  const k = Math.abs(component);
  const parity = k % 2 === 0 ? 1 : -1;
  if (component > 0) {
    return [
      { m: k, coefficient: { re: parity * Math.SQRT1_2, im: 0 } },
      { m: -k, coefficient: { re: Math.SQRT1_2, im: 0 } },
    ];
  }
  // 1/i = −i, so Im Y = (Y − conj Y) / 2i becomes these imaginary coefficients.
  return [
    { m: k, coefficient: { re: 0, im: -parity * Math.SQRT1_2 } },
    { m: -k, coefficient: { re: 0, im: Math.SQRT1_2 } },
  ];
}

/**
 * Rigorous upper bound of S² (and |Y|²) on the sphere. The addition theorem gives
 * Σ_m |Y_l^m|² = (2l+1)/4π at every direction, and each term is non-negative.
 */
export function angularDensityBound(l: number): number {
  return (2 * l + 1) / (4 * Math.PI);
}
