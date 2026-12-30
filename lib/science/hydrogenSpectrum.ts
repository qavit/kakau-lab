/**
 * Hydrogen line positions with the finite proton mass included.
 *
 * Gross structure only: Eₙ = −h·c·R_H / n², where R_H = R∞ / (1 + mₑ/mₚ). Fine structure, the Lamb
 * shift and line widths are left out, which moves lines by up to about ten parts per million. The
 * model says where lines are. It says nothing about how bright they are: that needs transition
 * probabilities and level populations, which are not modelled here.
 *
 * `hydrogen.ts` keeps the infinitely heavy nucleus for the older Bohr page and the orbital page.
 */
import { HC_EV_NM, PLANCK_EV_S, RYDBERG_CONSTANT_PER_M, regionOf, type Region } from "./hydrogen.ts";

/** Changes whenever a printed value would: constants, the energy formula or the air conversion. */
export const SPECTRUM_MODEL_VERSION = "hydrogen-gross-1";
/** mₑ / mₚ (CODATA 2022). */
export const ELECTRON_PROTON_MASS_RATIO = 5.446170214889e-4;
/** Rydberg constant for ¹H in m⁻¹. */
export const RYDBERG_HYDROGEN_PER_M = RYDBERG_CONSTANT_PER_M / (1 + ELECTRON_PROTON_MASS_RATIO);
/** Binding energy of n = 1 in eV, without fine structure. */
export const BINDING_ENERGY_EV = HC_EV_NM * RYDBERG_HYDROGEN_PER_M * 1e-9;

export type SpectralLine = {
  upper: number;
  lower: number;
  /** eV, always positive. */
  photonEnergy: number;
  /** nm, in vacuum. */
  wavelength: number;
  /** Hz. */
  frequency: number;
  region: Region;
};

function assertQuantumNumber(n: number): void {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`principal quantum number must be a positive integer, got ${n}`);
}

/** Energy of level n in eV; zero for a free electron at rest. */
export function energyOf(n: number): number {
  assertQuantumNumber(n);
  return -BINDING_ENERGY_EV / (n * n);
}

/** λ ↔ E for a photon, in nm and eV. The conversion is its own inverse. */
export const photonConvert = (value: number) => HC_EV_NM / value;

export function spectralLine(upper: number, lower: number): SpectralLine {
  assertQuantumNumber(upper);
  assertQuantumNumber(lower);
  if (upper <= lower) throw new RangeError(`upper level (${upper}) must be greater than lower level (${lower})`);
  // One division instead of a difference of two nearly equal energies, so high n keeps full precision.
  const photonEnergy = (BINDING_ENERGY_EV * (upper - lower) * (upper + lower)) / (lower * lower * upper * upper);
  const wavelength = photonConvert(photonEnergy);
  return { upper, lower, photonEnergy, wavelength, frequency: photonEnergy / PLANCK_EV_S, region: regionOf(wavelength) };
}

/** Photon energy of the series limit (n → ∞), which is also the ionisation energy from `lower`. */
export const seriesLimitEnergy = (lower: number) => -energyOf(lower);

/** Wavelengths between these, in nm, are tabulated in air by convention. */
export const AIR_RANGE_NM = [200, 2000] as const;

/** Wavelength in standard air (15 °C, 101 325 Pa, dry), from the dispersion formula NIST ASD uses; null outside its usual range. */
export function airWavelength(vacuumNm: number): number | null {
  if (vacuumNm < AIR_RANGE_NM[0] || vacuumNm > AIR_RANGE_NM[1]) return null;
  const s = (1000 / vacuumNm) ** 2;
  return vacuumNm / (1 + (8342.13 + 2406030 / (130 - s) + 15997 / (38.9 - s)) * 1e-8);
}
