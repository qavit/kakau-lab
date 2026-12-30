/** Atomic Orbital Explorer state: which orbital, how it is drawn, and every number the views share. */
import { angularDensityBound } from "../lib/science/orbitals/angular.ts";
import { type ContainmentLevel } from "../lib/science/orbitals/containment.ts";
import { type RealOrbital } from "../lib/science/orbitals/orbital.ts";
import { createRadial, createRadialTable, hydrogenicEnergy, meanRadius, mostProbableRadius, radialNodes, radialQuantile } from "../lib/science/orbitals/radial.ts";
import { type SlicePlane } from "../lib/science/orbitals/slice.ts";

/**
 * Names the wavefunctions together with the list of draws that a seed stands for. Raise it when either changes:
 * a link shared from another version would then show different points, so it is refused.
 */
export const ORBITAL_MODEL_VERSION = "hydrogenic-real-1";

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
  { id: "3px", symbol: "3p", subscript: "x", n: 3, l: 1, component: 1, plane: "xz", angularNodes: "yz 平面（x = 0）", magnetic: mixed(1) },
  { id: "3py", symbol: "3p", subscript: "y", n: 3, l: 1, component: -1, plane: "yz", angularNodes: "xz 平面（y = 0）", magnetic: mixed(1) },
  { id: "3pz", symbol: "3p", subscript: "z", n: 3, l: 1, component: 0, plane: "xz", angularNodes: "xy 平面（z = 0）", magnetic: "0" },
  { id: "3dz2", symbol: "3d", subscript: "z²", n: 3, l: 2, component: 0, plane: "xz", angularNodes: "兩個圓錐面（與 z 軸夾 54.7°）", magnetic: "0" },
  { id: "3dxz", symbol: "3d", subscript: "xz", n: 3, l: 2, component: 1, plane: "xz", angularNodes: "xy 與 yz 平面", magnetic: mixed(1) },
  { id: "3dyz", symbol: "3d", subscript: "yz", n: 3, l: 2, component: -1, plane: "yz", angularNodes: "xy 與 xz 平面", magnetic: mixed(1) },
  { id: "3dx2-y2", symbol: "3d", subscript: "x²−y²", n: 3, l: 2, component: 2, plane: "xy", angularNodes: "x = y 與 x = −y 平面", magnetic: mixed(2) },
  { id: "3dxy", symbol: "3d", subscript: "xy", n: 3, l: 2, component: -2, plane: "xy", angularNodes: "xz 與 yz 平面", magnetic: mixed(2) },
];

export type Subshell = { label: string; l: number; orbitals: readonly OrbitalEntry[] };
export type Shell = { n: number; energyEv: number; subshells: readonly Subshell[] };

/** Shell → subshell → orbital: the hierarchy the selector shows. */
export const SHELLS: readonly Shell[] = [1, 2, 3].map((n) => ({
  n,
  energyEv: hydrogenicEnergy(n),
  subshells: Array.from({ length: n }, (_, l) => ({
    label: `${n}${"spd"[l]}`,
    l,
    orbitals: ORBITALS.filter((orbital) => orbital.n === n && orbital.l === l),
  })),
}));

export const CONTAINMENTS = [0.5, 0.75, 0.9, 0.95] as const;
export const BATCHES = [1, 100, 1000, 10000] as const;
/** Samples per second while accumulating. */
export const RATES = [10, 100, 1000, 10000] as const;
export const MAX_SAMPLES = 100000;
/** Shared half-width for comparing sizes: just holds the largest orbital offered. */
export const FIXED_HALF_SIZE = 26;

export type OrbitalState = {
  orbitalId: string;
  view: "cloud" | "surface";
  /** Colours the sign of ψ. Off: every view shows probability only, in one hue. */
  signed: boolean;
  containment: number;
  /**
   * The sampling experiment. A seed fixes one endless list of independent draws per orbital, and `total`
   * says how many from its start have been taken. So adding k draws, in any split, always gives the same
   * points as taking them all at once; clearing and repeating reproduces them; only a new seed differs.
   */
  total: number;
  seed: number;
  rate: number;
  theory: boolean;
  /** "auto" follows the orbital to a plane that shows its lobes; a named plane stays put. */
  plane: SlicePlane | "auto";
  scale: "linear" | "log";
  size: "auto" | "fixed";
  cutaway: boolean;
  /** Outlines the plane of the 2D section in the 3D view. */
  outline: boolean;
};

export function initialOrbitalState(): OrbitalState {
  return {
    orbitalId: "2px", view: "cloud", signed: false, containment: 0.9, total: 20000, seed: 1, rate: 100,
    theory: true, plane: "auto", scale: "linear", size: "auto", cutaway: false, outline: true,
  };
}

export function addSamples(state: OrbitalState, count: number): OrbitalState {
  return { ...state, total: Math.min(MAX_SAMPLES, state.total + count) };
}

/** Starts a different list of draws, keeping the number taken so the two clouds can be compared. */
export function reseed(state: OrbitalState): OrbitalState {
  return { ...state, seed: state.seed + 1 };
}

export function slicePlaneOf(state: OrbitalState): SlicePlane {
  return state.plane === "auto" ? findOrbital(state.orbitalId).plane : state.plane;
}

/** Camera direction in degrees: azimuth from +x, polar angle from +z. */
export type ViewDirection = { azimuth: number; polar: number };

/**
 * A direction that shows this orbital's lobes: nearly facing the plane that holds them, tilted so that all
 * three axes stay readable. An s orbital looks the same from everywhere, so it gets the isometric direction.
 * Only offered to the user; choosing an orbital never turns the camera.
 */
export function recommendedView({ l, plane }: Pick<OrbitalEntry, "l" | "plane">): ViewDirection {
  if (l === 0) return { azimuth: -45, polar: (Math.acos(1 / Math.sqrt(3)) * 180) / Math.PI };
  return { azimuth: plane === "yz" ? 23 : -67, polar: plane === "xy" ? 32 : 72 };
}

export function findOrbital(id: string): OrbitalEntry {
  const entry = ORBITALS.find((orbital) => orbital.id === id);
  if (!entry) throw new RangeError(`unknown orbital id: ${id}`);
  return entry;
}

export function deriveOrbital(id: string) {
  const orbital = findOrbital(id);
  const { n, l } = orbital;
  const table = createRadialTable(n, l);
  const radial = createRadial(n, l);
  const distribution = (r: number) => (r * radial(r)) ** 2;
  const peak = mostProbableRadius(n, l);
  return {
    orbital,
    table,
    energyEv: hydrogenicEnergy(n),
    meanRadius: meanRadius(n, l),
    radialNodes: radialNodes(n, l),
    mostProbableRadius: peak,
    distributionPeak: distribution(peak),
    distribution,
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
