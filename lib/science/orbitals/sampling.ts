/**
 * Exact-density Monte Carlo sampling of |ψ|².
 *
 * ψ factorizes, so distance and direction are independent random variables:
 * - r by inverse CDF of P(r) = r²R² (tabulated, linear interpolation inside a cell);
 * - direction by rejection from the uniform sphere against the bound (2l+1)/4π. Since S² averages to
 *   1/4π, the acceptance rate is exactly 1/(2l+1), and the bound is a theorem rather than a searched
 *   maximum, so no peak can be clipped.
 * Every accepted point has equal weight: local point density is proportional to |ψ|².
 *
 * Draws are made one after another from one seeded stream, so the first k points do not depend on how
 * many follow: a longer run extends a shorter one with the same seed.
 */
import { angularDensityBound, realHarmonic } from "./angular.ts";
import { assertRealOrbital, type RealOrbital } from "./orbital.ts";
import { createRadial, createRadialTable, radialQuantile } from "./radial.ts";

/** Mulberry32: a 32-bit seeded generator, uniform on [0, 1). Same seed, same cloud, in any engine. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type OrbitalSample = {
  /** x, y, z triples in a₀. */
  positions: Float32Array;
  /** Sign of ψ at each point: +1 or −1. */
  signs: Int8Array;
  /** Distance from the nucleus at each point, in a₀. */
  radii: Float32Array;
  /** Directions proposed, for checking the acceptance rate. */
  proposals: number;
};

export function sampleOrbital(orbital: RealOrbital, count: number, seed: number): OrbitalSample {
  assertRealOrbital(orbital);
  if (!Number.isInteger(count) || count < 0) throw new RangeError(`count must be a non-negative integer, got ${count}`);
  const { n, l, component, z = 1 } = orbital;
  const random = createRandom(seed);
  const table = createRadialTable(n, l, z);
  const radial = createRadial(n, l, z);
  const bound = angularDensityBound(l);
  const positions = new Float32Array(count * 3);
  const signs = new Int8Array(count);
  const radii = new Float32Array(count);
  let proposals = 0;
  for (let i = 0; i < count; i += 1) {
    const r = radialQuantile(table, random());
    let cosTheta = 0;
    let phi = 0;
    let angular = 0;
    do {
      cosTheta = 2 * random() - 1;
      phi = 2 * Math.PI * random();
      angular = realHarmonic(l, component, cosTheta, phi);
      proposals += 1;
    } while (random() * bound >= angular * angular);
    const planar = r * Math.sqrt(1 - cosTheta * cosTheta);
    positions[3 * i] = planar * Math.cos(phi);
    positions[3 * i + 1] = planar * Math.sin(phi);
    positions[3 * i + 2] = r * cosTheta;
    radii[i] = r;
    signs[i] = radial(r) * angular < 0 ? -1 : 1;
  }
  return { positions, signs, radii, proposals };
}
