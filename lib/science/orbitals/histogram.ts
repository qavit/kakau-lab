/** Radial histogram of position samples, normalized to compare directly with P(r). */
import { cumulativeProbability, type RadialTable } from "./radial.ts";

export type RadialHistogram = {
  width: number;
  /** Samples per bin ÷ (all samples × bin width): an estimate of P(r) in a₀⁻¹. */
  density: Float64Array;
  /** Samples farther than the last bin. They stay in the normalization. */
  outside: number;
  /**
   * Total variation distance ½Σ|observed − expected| over the bins and the outside, between 0 and 1.
   * For a faithful sampler it shrinks like 1/√N. Null without samples.
   */
  distance: number | null;
};

/** Uses the first `count` radii only, so a prefix of a longer run is itself a complete experiment. */
export function radialHistogram(radii: ArrayLike<number>, count: number, max: number, bins: number, table: RadialTable): RadialHistogram {
  if (!Number.isInteger(count) || count < 0 || count > radii.length) throw new RangeError(`count must lie in [0, ${radii.length}], got ${count}`);
  const width = max / bins;
  const density = new Float64Array(bins);
  let outside = 0;
  for (let i = 0; i < count; i += 1) {
    const bin = Math.floor(radii[i] / width);
    if (bin < bins) density[bin] += 1;
    else outside += 1;
  }
  if (count === 0) return { width, density, outside, distance: null };
  let difference = Math.abs(outside / count - (1 - cumulativeProbability(table, max)));
  for (let bin = 0; bin < bins; bin += 1) {
    const expected = cumulativeProbability(table, (bin + 1) * width) - cumulativeProbability(table, bin * width);
    difference += Math.abs(density[bin] / count - expected);
    density[bin] /= count * width;
  }
  return { width, density, outside, distance: difference / 2 };
}
