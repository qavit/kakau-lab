import { UCM_LIMITS, UCM_MODEL_VERSION } from "../lib/science/circularMotion.ts";
import { DEFAULT_LAYERS, UCM_DT, UCM_TIME_MAX, initialUcmState, type UcmDriveMode, type UcmLayers, type UcmState } from "./circular-motion.ts";

/**
 * Share format v1: a starting setup only. Carries model and format version, the circle, the drive mode, the
 * comparison interval and the layers. Never playback time, guided answers or anything about the learner.
 * Links always open paused at t = 0.
 */
export const UCM_SHARE_FORMAT = 1;
export type UcmShareInput = string | readonly string[] | undefined;
export type UcmShareError = "unreadable" | "format-version" | "model-version";
export interface UcmShare { state: UcmState; layers: UcmLayers; error: UcmShareError | null }

const MAX_LENGTH = 1000;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const inRange = (value: unknown, min: number, max: number): value is number => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const defaults = (error: UcmShareError | null = null): UcmShare => ({ state: initialUcmState(), layers: { ...DEFAULT_LAYERS }, error });

export function decodeUcmShare(encoded: UcmShareInput): UcmShare {
  if (encoded === undefined) return defaults();
  if (typeof encoded !== "string" || encoded.length > MAX_LENGTH) return defaults("unreadable");
  let data: unknown;
  try { data = JSON.parse(encoded); } catch { return defaults("unreadable"); }
  if (!isRecord(data) || typeof data.v !== "number") return defaults("unreadable");
  if (data.v !== UCM_SHARE_FORMAT) return defaults("format-version");
  if (data.model !== UCM_MODEL_VERSION) return defaults("model-version");
  if (data.mode !== "free" || !isRecord(data.setup) || !isRecord(data.compare) || !isRecord(data.layers)) return defaults("unreadable");
  const { radius, omega, theta0 } = data.setup;
  const { t1, dt } = data.compare;
  if (!inRange(radius, UCM_LIMITS.radius.min, UCM_LIMITS.radius.max) || !inRange(omega, UCM_LIMITS.omega.min, UCM_LIMITS.omega.max) || !inRange(theta0, -7, 7)) return defaults("unreadable");
  if (!inRange(t1, 0, UCM_TIME_MAX) || !inRange(dt, UCM_DT.min, UCM_DT.max)) return defaults("unreadable");
  if (data.drive !== "fixed-omega" && data.drive !== "fixed-speed") return defaults("unreadable");
  const layers = { ...DEFAULT_LAYERS };
  for (const key of Object.keys(layers) as (keyof UcmLayers)[]) {
    if (typeof data.layers[key] !== "boolean") return defaults("unreadable");
    layers[key] = data.layers[key];
  }
  return { state: { ...initialUcmState(), radius, omega, theta0, driveMode: data.drive as UcmDriveMode, t1, dt }, layers, error: null };
}

export function encodeUcmShare(state: UcmState, layers: UcmLayers): string {
  const encoded = JSON.stringify({
    v: UCM_SHARE_FORMAT, model: UCM_MODEL_VERSION, mode: "free",
    setup: { radius: state.radius, omega: state.omega, theta0: Math.abs(state.theta0) <= Math.PI ? state.theta0 : Math.atan2(Math.sin(state.theta0), Math.cos(state.theta0)) }, drive: state.driveMode,
    compare: { t1: state.t1, dt: state.dt }, layers,
  });
  if (decodeUcmShare(encoded).error) throw new Error("ucm-share-invalid");
  return encoded;
}
