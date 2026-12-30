/** Share string v1: everything needed to draw the same picture again. Anything invalid is refused whole. */
import {
  CONTAINMENTS, MAX_SAMPLES, ORBITAL_MODEL_VERSION, ORBITALS, RATES, type OrbitalState,
} from "./orbitals.ts";

/** Where the camera stands: angles in radians; `target` moves off the nucleus by panning, in scene units. */
export type OrbitalCamera = { azimuth: number; polar: number; zoom: number; target: readonly [number, number, number] };
/** `camera` is null when there was no 3D view to read it from. */
export type OrbitalShare = { state: OrbitalState; camera: OrbitalCamera | null };

export const ZOOM_RANGE = [0.5, 12] as const;
const MAX_LENGTH = 1500;
const MAX_SEED = 1e9;
const MAX_PAN = 50;

const oneOf = (...values: readonly unknown[]) => (value: unknown) => values.includes(value);
const flag = oneOf(true, false);
const integer = (min: number, max: number) => (value: unknown) => Number.isInteger(value) && between(value, min, max);
const between = (value: unknown, min: number, max: number) => typeof value === "number" && value >= min && value <= max;

/** One rule per field: the type makes it an error to add a field to the state and forget it here. */
const RULES: Record<keyof OrbitalState, (value: unknown) => boolean> = {
  orbitalId: oneOf(...ORBITALS.map(({ id }) => id)),
  view: oneOf("cloud", "surface"),
  signed: flag,
  containment: oneOf(...CONTAINMENTS),
  total: integer(0, MAX_SAMPLES),
  seed: integer(1, MAX_SEED),
  rate: oneOf(...RATES),
  theory: flag,
  plane: oneOf("auto", "xy", "xz", "yz"),
  scale: oneOf("linear", "log"),
  size: oneOf("auto", "fixed"),
  cutaway: flag,
  outline: flag,
};
const FIELDS = Object.keys(RULES) as (keyof OrbitalState)[];
const pick = (state: Record<string, unknown>) => Object.fromEntries(FIELDS.map((field) => [field, state[field]]));

const round = (value: number) => Math.round(value * 1e5) / 1e5;

export function encodeOrbitalShare({ state, camera }: OrbitalShare): string {
  const json = JSON.stringify({
    v: 1,
    model: ORBITAL_MODEL_VERSION,
    state: pick(state),
    camera: camera && {
      azimuth: round(camera.azimuth), polar: round(camera.polar), zoom: round(camera.zoom),
      target: camera.target.map((value) => round(Math.min(MAX_PAN, Math.max(-MAX_PAN, value)))),
    },
  });
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** `undefined` when present but not a camera. */
function readCamera(data: unknown): OrbitalCamera | null | undefined {
  if (data === null) return null;
  const { azimuth, polar, zoom, target } = (data ?? {}) as Record<string, unknown>;
  if (!between(azimuth, -3.15, 3.15) || !between(polar, 0, 3.15) || !between(zoom, ...ZOOM_RANGE)) return undefined;
  if (!Array.isArray(target) || target.length !== 3 || !target.every((value) => between(value, -MAX_PAN, MAX_PAN))) return undefined;
  return { azimuth, polar, zoom, target } as unknown as OrbitalCamera;
}

export function decodeOrbitalShare(text: string): OrbitalShare | null {
  if (!text || text.length > MAX_LENGTH) return null;
  try {
    const data = JSON.parse(atob(text.replace(/-/g, "+").replace(/_/g, "/")));
    if (data?.v !== 1 || data.model !== ORBITAL_MODEL_VERSION || !data.state) return null;
    if (!FIELDS.every((field) => RULES[field](data.state[field]))) return null;
    const camera = readCamera(data.camera);
    return camera === undefined ? null : { state: pick(data.state) as OrbitalState, camera };
  } catch {
    return null;
  }
}
