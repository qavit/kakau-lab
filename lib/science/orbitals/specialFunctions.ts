/**
 * Special functions behind the hydrogenic wavefunctions, by upward recurrence.
 *
 * Conventions (they differ between textbooks and libraries, so they are fixed here):
 * - Laguerre: the "mathematician's" L_k^(α)(x), i.e. L_1^(α)(x) = 1 + α − x. SciPy's `genlaguerre`
 *   and Mathematica's `LaguerreL` agree. Some quantum texts use a version larger by (n + l)!.
 * - Legendre: P_l^m WITHOUT the Condon–Shortley factor (−1)^m. That factor lives in the spherical
 *   harmonic (`angular.ts`) so it is applied in exactly one place.
 */

function assertNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) throw new RangeError(`${name} must be a non-negative integer, got ${value}`);
}

/** a! / b! without forming either factorial. */
export function factorialRatio(a: number, b: number): number {
  assertNonNegativeInteger(a, "a");
  assertNonNegativeInteger(b, "b");
  let ratio = 1;
  for (let k = Math.min(a, b) + 1; k <= Math.max(a, b); k += 1) ratio *= k;
  return a >= b ? ratio : 1 / ratio;
}

/** Generalized Laguerre polynomial L_k^(α)(x). */
export function generalizedLaguerre(k: number, alpha: number, x: number): number {
  assertNonNegativeInteger(k, "degree k");
  let previous = 1;
  if (k === 0) return previous;
  let current = 1 + alpha - x;
  for (let i = 1; i < k; i += 1) {
    const next = ((2 * i + 1 + alpha - x) * current - (i + alpha) * previous) / (i + 1);
    previous = current;
    current = next;
  }
  return current;
}

/** Associated Legendre function P_l^m(x) for 0 ≤ m ≤ l and |x| ≤ 1, without the Condon–Shortley phase. */
export function associatedLegendre(l: number, m: number, x: number): number {
  assertNonNegativeInteger(l, "l");
  assertNonNegativeInteger(m, "m");
  if (m > l) throw new RangeError(`m (${m}) must not exceed l (${l})`);
  if (!(Math.abs(x) <= 1)) throw new RangeError(`x must lie in [-1, 1], got ${x}`);
  const sinTheta = Math.sqrt((1 - x) * (1 + x));
  let previous = 1;
  for (let k = 1; k <= m; k += 1) previous *= (2 * k - 1) * sinTheta;
  if (l === m) return previous;
  let current = x * (2 * m + 1) * previous;
  for (let degree = m + 2; degree <= l; degree += 1) {
    const next = ((2 * degree - 1) * x * current - (degree + m - 1) * previous) / (degree - m);
    previous = current;
    current = next;
  }
  return current;
}
