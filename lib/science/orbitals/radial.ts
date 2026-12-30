/**
 * Radial part of the non-relativistic hydrogenic problem (point nucleus, no spin).
 *
 * Length unit: a₀. R_nl has unit a₀^(−3/2) and is real, with R_nl > 0 just outside the nucleus.
 * The nucleus is infinitely heavy, matching `lib/science/hydrogen.ts`; energies use the same R∞.
 */
import { RYDBERG_ENERGY_EV } from "../hydrogen.ts";
import { factorialRatio, generalizedLaguerre } from "./specialFunctions.ts";

export function assertRadialNumbers(n: number, l: number, z = 1): void {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`n must be a positive integer, got ${n}`);
  if (!Number.isInteger(l) || l < 0 || l >= n) throw new RangeError(`l must be an integer in [0, ${n - 1}] for n = ${n}, got ${l}`);
  if (!(z > 0) || !Number.isFinite(z)) throw new RangeError(`nuclear charge Z must be positive and finite, got ${z}`);
}

/** R_nl as a closure with the normalization precomputed, for hot loops. */
export function createRadial(n: number, l: number, z = 1): (r: number) => number {
  assertRadialNumbers(n, l, z);
  const scale = (2 * z) / n;
  const norm = Math.sqrt((scale ** 3 * factorialRatio(n - l - 1, n + l)) / (2 * n));
  const degree = n - l - 1;
  const alpha = 2 * l + 1;
  return (r) => {
    const rho = scale * r;
    return norm * Math.exp(-rho / 2) * rho ** l * generalizedLaguerre(degree, alpha, rho);
  };
}

export function radialWavefunction(n: number, l: number, r: number, z = 1): number {
  return createRadial(n, l, z)(r);
}

/** P(r) = r² R², the probability per unit distance (a₀⁻¹) of finding the electron at distance r. */
export function radialDistribution(n: number, l: number, r: number, z = 1): number {
  const value = radialWavefunction(n, l, r, z);
  return r * r * value * value;
}

/** Eₙ = −13.6057 eV · Z²/n². Independent of l: the hydrogenic degeneracy. */
export function hydrogenicEnergy(n: number, z = 1): number {
  assertRadialNumbers(n, 0, z);
  return (-RYDBERG_ENERGY_EV * z * z) / (n * n);
}

/** ⟨r⟩ = [3n² − l(l+1)] / 2Z in a₀. */
export function meanRadius(n: number, l: number, z = 1): number {
  assertRadialNumbers(n, l, z);
  return (3 * n * n - l * (l + 1)) / (2 * z);
}

/** The n − l − 1 positive zeros of R_nl, in a₀, ascending. */
export function radialNodes(n: number, l: number, z = 1): number[] {
  assertRadialNumbers(n, l, z);
  const degree = n - l - 1;
  if (degree === 0) return [];
  const value = (rho: number) => generalizedLaguerre(degree, 2 * l + 1, rho);
  // Every zero of L_k^(α) lies below 4k + 2α + 2, and the scan step is far below their spacing.
  const limit = 4 * degree + 2 * (2 * l + 1) + 2;
  const steps = 400 * degree;
  const nodes: number[] = [];
  let low = 0;
  for (let i = 1; i <= steps; i += 1) {
    const high = (limit * i) / steps;
    if (value(low) * value(high) <= 0 && value(low) !== 0) {
      let a = low;
      let b = high;
      const rising = value(a) < 0;
      for (let k = 0; k < 60; k += 1) {
        const middle = (a + b) / 2;
        if (value(middle) < 0 === rising) a = middle;
        else b = middle;
      }
      nodes.push((((a + b) / 2) * n) / (2 * z));
    }
    low = high;
  }
  if (nodes.length !== degree) throw new Error(`expected ${degree} radial nodes for n=${n}, l=${l}, found ${nodes.length}`);
  return nodes;
}

/**
 * Radius of the global maximum of P(r) = (r R)², in a₀.
 *
 * With ρ = 2Zr/n, r R ∝ ρ^(l+1) e^(−ρ/2) L(ρ). It vanishes at the nucleus, at every radial node and at infinity,
 * and has exactly one extremum between each neighbouring pair: the only zero there of
 * (l + 1 − ρ/2) L + ρ L′, with L′ = −L_{k−1}^(α+1). Each is bisected to machine precision; the highest wins.
 */
export function mostProbableRadius(n: number, l: number, z = 1): number {
  assertRadialNumbers(n, l, z);
  const degree = n - l - 1;
  const alpha = 2 * l + 1;
  const slope = (rho: number) => {
    const derivative = degree ? -generalizedLaguerre(degree - 1, alpha + 1, rho) : 0;
    return (l + 1 - rho / 2) * generalizedLaguerre(degree, alpha, rho) + rho * derivative;
  };
  const toRho = (2 * z) / n;
  const radial = createRadial(n, l, z);
  // Past its last extremum r R only decays; ρ = 4n + 30 lies far beyond it.
  const edges = [0, ...radialNodes(n, l, z).map((r) => r * toRho), 4 * n + 30];
  let best = { r: 0, value: -1 };
  for (let i = 1; i < edges.length; i += 1) {
    let [low, high] = [edges[i - 1], edges[i]];
    // Just inside the left edge |r R| grows, whatever its sign.
    const start = slope(low + (high - low) * 1e-6) > 0;
    for (let k = 0; k < 80; k += 1) {
      const middle = (low + high) / 2;
      if (slope(middle) > 0 === start) low = middle;
      else high = middle;
    }
    const r = (low + high) / 2 / toRho;
    const value = (r * radial(r)) ** 2;
    if (value > best.value) best = { r, value };
  }
  return best.r;
}

export type RadialTable = {
  /** Uniform radii 0 … rMax in a₀. */
  r: Float64Array;
  /** Cumulative probability F(r) at each radius, normalized so the last entry is exactly 1. */
  cdf: Float64Array;
  rMax: number;
  /** ∫₀^rMax P dr before that normalization: its distance from 1 is truncation + quadrature error. */
  integral: number;
};

/** Cumulative radial probability by Simpson's rule on every cell. */
export function createRadialTable(n: number, l: number, z = 1, cells = 4096): RadialTable {
  const radial = createRadial(n, l, z);
  const density = (r: number) => (r * radial(r)) ** 2;
  // ρ = 2Zr/n runs to 4n + 30, where the ρ^(2n) e^(−ρ) tail holds less than 1e-9 for n ≤ 7.
  const rMax = (n * (4 * n + 30)) / (2 * z);
  const h = rMax / cells;
  const r = new Float64Array(cells + 1);
  const cdf = new Float64Array(cells + 1);
  let left = density(0);
  for (let i = 1; i <= cells; i += 1) {
    r[i] = i * h;
    const right = density(r[i]);
    cdf[i] = cdf[i - 1] + (h / 6) * (left + 4 * density(r[i] - h / 2) + right);
    left = right;
  }
  const integral = cdf[cells];
  for (let i = 0; i <= cells; i += 1) cdf[i] /= integral;
  return { r, cdf, rMax, integral };
}

/** Inverse of F: the radius inside which a fraction `probability` of the electron density lies. */
export function radialQuantile(table: RadialTable, probability: number): number {
  if (!(probability >= 0 && probability <= 1)) throw new RangeError(`probability must lie in [0, 1], got ${probability}`);
  const { r, cdf } = table;
  let low = 0;
  let high = cdf.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (cdf[middle] <= probability) low = middle;
    else high = middle;
  }
  const span = cdf[high] - cdf[low];
  return span > 0 ? r[low] + ((r[high] - r[low]) * (probability - cdf[low])) / span : r[low];
}

/** F(r): probability of finding the electron within distance r. */
export function cumulativeProbability(table: RadialTable, radius: number): number {
  if (radius <= 0) return 0;
  if (radius >= table.rMax) return 1;
  const position = (radius / table.rMax) * (table.r.length - 1);
  const index = Math.floor(position);
  return table.cdf[index] + (table.cdf[index + 1] - table.cdf[index]) * (position - index);
}
