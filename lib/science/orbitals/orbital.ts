/** Complete real hydrogenic orbitals ψ(x, y, z) = R_nl(r) S_l,component(θ, φ), in a₀^(−3/2). */
import { assertAngularNumbers, realHarmonic } from "./angular.ts";
import { assertRadialNumbers, createRadial } from "./radial.ts";

/** `component` labels a real harmonic (see `angular.ts`); it is not the magnetic quantum number. */
export type RealOrbital = { n: number; l: number; component: number; z?: number };

export function assertRealOrbital({ n, l, component, z = 1 }: RealOrbital): void {
  assertRadialNumbers(n, l, z);
  assertAngularNumbers(l, component);
}

export type Wavefunction = (x: number, y: number, z: number) => number;

export function createWavefunction(orbital: RealOrbital): Wavefunction {
  assertRealOrbital(orbital);
  const { l, component } = orbital;
  const radial = createRadial(orbital.n, l, orbital.z ?? 1);
  return (x, y, z) => {
    const r = Math.sqrt(x * x + y * y + z * z);
    // At the nucleus the direction is undefined, but R vanishes there for every l > 0.
    if (r === 0) return l === 0 ? radial(0) * realHarmonic(0, 0, 1, 0) : 0;
    const cosTheta = Math.max(-1, Math.min(1, z / r));
    return radial(r) * realHarmonic(l, component, cosTheta, component === 0 ? 0 : Math.atan2(y, x));
  };
}
