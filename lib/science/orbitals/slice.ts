/** ψ on a coordinate plane through the nucleus, plus the scale factors a display needs. */
import { realHarmonic } from "./angular.ts";
import { createWavefunction, type RealOrbital } from "./orbital.ts";
import { createRadial, createRadialTable } from "./radial.ts";

export type SlicePlane = "xy" | "xz" | "yz";

export type OrbitalSlice = {
  plane: SlicePlane;
  size: number;
  halfSize: number;
  /** ψ at pixel centres, row 0 at the top (largest vertical coordinate). */
  psi: Float64Array;
  /** Largest |ψ| anywhere in space, so colours mean the same thing on every plane. */
  peak: number;
  /** True when ψ vanishes on the whole plane, i.e. the plane is an angular node. */
  nodal: boolean;
};

/** Largest |ψ| in space, on a scan of r and direction. ψ factorizes, so the two maxima are separate. */
export function peakAmplitude({ n, l, component, z = 1 }: RealOrbital): number {
  const radial = createRadial(n, l, z);
  let radialPeak = 0;
  for (const r of createRadialTable(n, l, z, 2048).r) radialPeak = Math.max(radialPeak, Math.abs(radial(r)));
  let angularPeak = 0;
  for (let i = 0; i <= 90; i += 1) {
    for (let j = 0; j <= 90; j += 1) {
      const value = realHarmonic(l, component, Math.cos((i * Math.PI) / 180), (j * Math.PI) / 180);
      angularPeak = Math.max(angularPeak, Math.abs(value));
    }
  }
  return radialPeak * angularPeak;
}

export function sliceOrbital(orbital: RealOrbital, plane: SlicePlane, halfSize: number, size: number): OrbitalSlice {
  const wavefunction = createWavefunction(orbital);
  const psi = new Float64Array(size * size);
  const step = (2 * halfSize) / size;
  let largest = 0;
  for (let row = 0; row < size; row += 1) {
    const v = halfSize - (row + 0.5) * step;
    for (let column = 0; column < size; column += 1) {
      const u = (column + 0.5) * step - halfSize;
      const value = plane === "xy" ? wavefunction(u, v, 0) : plane === "xz" ? wavefunction(u, 0, v) : wavefunction(0, u, v);
      psi[row * size + column] = value;
      largest = Math.max(largest, Math.abs(value));
    }
  }
  const peak = peakAmplitude(orbital);
  return { plane, size, halfSize, psi, peak, nodal: largest < peak * 1e-9 };
}
