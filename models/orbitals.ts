/** Orbital Explorer PoC state: which orbital, how it is drawn, and every number the views share. */
import { angularDensityBound } from "../lib/science/orbitals/angular.ts";
import { type ContainmentLevel } from "../lib/science/orbitals/containment.ts";
import { type RealOrbital } from "../lib/science/orbitals/orbital.ts";
import { createRadial, createRadialTable, hydrogenicEnergy, meanRadius, radialNodes, radialQuantile } from "../lib/science/orbitals/radial.ts";
import { type SlicePlane } from "../lib/science/orbitals/slice.ts";

export type OrbitalEntry = RealOrbital & {
  id: string;
  /** Shell + letter, then the Cartesian subscript, kept apart so views can typeset it. */
  symbol: string;
  subscript: string;
  /** Plane that shows the lobes; other planes may be nodal. */
  plane: SlicePlane;
  angularNodes: string;
  /** Which magnetic quantum numbers the state contains. */
  magnetic: string;
};

const mixed = (k: number) => `無單一值：mℓ = +${k} 與 −${k} 的等權組合`;

export const ORBITALS: readonly OrbitalEntry[] = [
  { id: "1s", symbol: "1s", subscript: "", n: 1, l: 0, component: 0, plane: "xz", angularNodes: "無", magnetic: "0" },
  { id: "2s", symbol: "2s", subscript: "", n: 2, l: 0, component: 0, plane: "xz", angularNodes: "無", magnetic: "0" },
  { id: "2px", symbol: "2p", subscript: "x", n: 2, l: 1, component: 1, plane: "xz", angularNodes: "yz 平面（x = 0）", magnetic: mixed(1) },
  { id: "2py", symbol: "2p", subscript: "y", n: 2, l: 1, component: -1, plane: "yz", angularNodes: "xz 平面（y = 0）", magnetic: mixed(1) },
  { id: "2pz", symbol: "2p", subscript: "z", n: 2, l: 1, component: 0, plane: "xz", angularNodes: "xy 平面（z = 0）", magnetic: "0" },
  { id: "3s", symbol: "3s", subscript: "", n: 3, l: 0, component: 0, plane: "xz", angularNodes: "無", magnetic: "0" },
  { id: "3dz2", symbol: "3d", subscript: "z²", n: 3, l: 2, component: 0, plane: "xz", angularNodes: "兩個圓錐面（與 z 軸夾 54.7°）", magnetic: "0" },
  { id: "3dxz", symbol: "3d", subscript: "xz", n: 3, l: 2, component: 1, plane: "xz", angularNodes: "xy 與 yz 平面", magnetic: mixed(1) },
  { id: "3dyz", symbol: "3d", subscript: "yz", n: 3, l: 2, component: -1, plane: "yz", angularNodes: "xy 與 xz 平面", magnetic: mixed(1) },
  { id: "3dx2-y2", symbol: "3d", subscript: "x²−y²", n: 3, l: 2, component: 2, plane: "xy", angularNodes: "x = y 與 x = −y 平面", magnetic: mixed(2) },
  { id: "3dxy", symbol: "3d", subscript: "xy", n: 3, l: 2, component: -2, plane: "xy", angularNodes: "xz 與 yz 平面", magnetic: mixed(2) },
];

export const CONTAINMENTS = [0.5, 0.75, 0.9, 0.95] as const;
export const POINT_COUNTS = [5000, 20000, 50000, 100000] as const;
/** Shared half-width for comparing sizes: just holds the largest orbital offered. */
export const FIXED_HALF_SIZE = 26;

export type OrbitalState = {
  orbitalId: string;
  view: "cloud" | "surface";
  containment: number;
  points: number;
  seed: number;
  plane: SlicePlane;
  quantity: "density" | "psi";
  scale: "linear" | "log";
  size: "auto" | "fixed";
  cutaway: boolean;
};

export function initialOrbitalState(): OrbitalState {
  return {
    orbitalId: "2px", view: "cloud", containment: 0.9, points: 20000, seed: 1,
    plane: "xz", quantity: "density", scale: "linear", size: "auto", cutaway: false,
  };
}

export function findOrbital(id: string): OrbitalEntry {
  const entry = ORBITALS.find((orbital) => orbital.id === id);
  if (!entry) throw new RangeError(`unknown orbital id: ${id}`);
  return entry;
}

/** Switching orbital also moves the slice to a plane that shows its lobes. */
export function selectOrbital(state: OrbitalState, id: string): OrbitalState {
  return { ...state, orbitalId: id, plane: findOrbital(id).plane };
}

export function deriveOrbital(id: string) {
  const orbital = findOrbital(id);
  const { n, l } = orbital;
  const table = createRadialTable(n, l);
  const radial = createRadial(n, l);
  let mostProbableRadius = 0;
  let distributionPeak = 0;
  for (const r of table.r) {
    const value = (r * radial(r)) ** 2;
    if (value > distributionPeak) {
      distributionPeak = value;
      mostProbableRadius = r;
    }
  }
  return {
    orbital,
    energyEv: hydrogenicEnergy(n),
    meanRadius: meanRadius(n, l),
    radialNodes: radialNodes(n, l),
    mostProbableRadius,
    distributionPeak,
    distribution: (r: number) => (r * radial(r)) ** 2,
    /** Holds 99 % of the probability by distance. */
    autoHalfSize: radialQuantile(table, 0.99),
  };
}

/** Radius of a ball certain to hold the whole region |ψ|² ≥ density: the box the isosurface needs. */
export function regionRadius({ n, l, z = 1 }: RealOrbital, density: ContainmentLevel["density"]): number {
  const radial = createRadial(n, l, z);
  const { r } = createRadialTable(n, l, z, 2048);
  for (let i = r.length - 1; i > 0; i -= 1) if (radial(r[i]) ** 2 * angularDensityBound(l) >= density) return r[i];
  return r[1];
}
