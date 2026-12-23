/**
 * Highest-density regions: the density level c for which the region |ψ|² ≥ c holds a chosen
 * probability. Its boundary is what textbooks call the "90 % boundary surface".
 *
 * The level is found by quadrature, never by eye: cells of a (r, cosθ, φ) product grid are ranked by
 * density and summed until the requested probability is reached. |ψ|² is a product of R² and S², and
 * S² is unchanged by z → −z and by φ → −φ and φ → π − φ, so one octant represents the sphere.
 */
import { assertRealOrbital, type RealOrbital } from "./orbital.ts";
import { realHarmonic } from "./angular.ts";
import { createRadial, createRadialTable, radialQuantile } from "./radial.ts";

export type ContainmentLevel = {
  probability: number;
  /** Density level c in a₀⁻³. */
  density: number;
  /** √c in a₀^(−3/2): the surface |ψ|² = c is the pair of surfaces ψ = ±√c. */
  amplitude: number;
  /** Estimated absolute error of the enclosed probability, from a coarser independent grid. */
  probabilityError: number;
};

export type ContainmentGrid = { radial: number; polar: number; azimuthal: number };
export const DEFAULT_CONTAINMENT_GRID: ContainmentGrid = { radial: 600, polar: 32, azimuthal: 24 };

type RankedDensity = { density: Float64Array; cumulative: Float64Array };

function rankDensity(orbital: RealOrbital, grid: ContainmentGrid): RankedDensity {
  assertRealOrbital(orbital);
  const { n, l, component, z = 1 } = orbital;
  const radial = createRadial(n, l, z);
  const rMax = radialQuantile(createRadialTable(n, l, z), 0.99999);
  const dr = rMax / grid.radial;
  // Without φ dependence the azimuthal cells are worth more as extra polar ones.
  const polar = l === 0 ? 1 : component === 0 ? grid.polar * grid.azimuthal : grid.polar;
  const azimuthal = component === 0 ? 1 : grid.azimuthal;
  const solidAngle = (4 * Math.PI) / (polar * azimuthal);
  const count = grid.radial * polar * azimuthal;
  const density = new Float64Array(count);
  const weight = new Float64Array(count);
  let index = 0;
  for (let i = 0; i < grid.radial; i += 1) {
    const r = (i + 0.5) * dr;
    const radialSquare = radial(r) ** 2;
    const volume = ((((i + 1) * dr) ** 3 - (i * dr) ** 3) / 3) * solidAngle;
    for (let j = 0; j < polar; j += 1) {
      const cosTheta = (j + 0.5) / polar;
      for (let k = 0; k < azimuthal; k += 1) {
        const phi = ((k + 0.5) / azimuthal) * (Math.PI / 2);
        density[index] = radialSquare * realHarmonic(l, component, cosTheta, phi) ** 2;
        weight[index] = density[index] * volume;
        index += 1;
      }
    }
  }
  const order = Uint32Array.from({ length: count }, (_, i) => i).sort((a, b) => density[b] - density[a]);
  const ranked = { density: new Float64Array(count), cumulative: new Float64Array(count) };
  let total = 0;
  order.forEach((source, rank) => {
    ranked.density[rank] = density[source];
    // A cell's midpoint density splits the cell, so only half of it lies above that density.
    ranked.cumulative[rank] = total + weight[source] / 2;
    total += weight[source];
  });
  return ranked;
}

/** Position (rank plus fraction) where a monotonic array first reaches `target`. */
function fractionalRank(values: Float64Array, target: number, descending: boolean): number {
  let low = 0;
  let high = values.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (descending ? values[middle] > target : values[middle] < target) low = middle;
    else high = middle;
  }
  const span = values[high] - values[low];
  return low + (span === 0 ? 0 : Math.min(1, Math.max(0, (target - values[low]) / span)));
}

function valueAt(values: Float64Array, rank: number): number {
  const index = Math.min(values.length - 2, Math.floor(rank));
  return values[index] + (values[index + 1] - values[index]) * (rank - index);
}

export function containmentLevel(
  orbital: RealOrbital,
  probability: number,
  grid: ContainmentGrid = DEFAULT_CONTAINMENT_GRID,
): ContainmentLevel {
  if (!(probability > 0 && probability < 0.999)) throw new RangeError(`probability must lie in (0, 0.999), got ${probability}`);
  const fine = rankDensity(orbital, grid);
  const density = valueAt(fine.density, fractionalRank(fine.cumulative, probability, false));
  // Not a factor of two, so the coarse cells do not nest inside the fine ones.
  const coarse = rankDensity(orbital, {
    radial: Math.round(grid.radial / 1.7),
    polar: Math.round(grid.polar / 1.7),
    azimuthal: Math.round(grid.azimuthal / 1.7),
  });
  const coarseProbability = valueAt(coarse.cumulative, fractionalRank(coarse.density, density, true));
  return { probability, density, amplitude: Math.sqrt(density), probabilityError: Math.abs(coarseProbability - probability) };
}
