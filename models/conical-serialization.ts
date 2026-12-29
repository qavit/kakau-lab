/** Share string v1: the starting setup and what is shown. Anything invalid is refused whole. */
import { CONICAL_MODEL_VERSION, validateSetup, type Setup } from "../lib/science/conicalPendulum.ts";

export const LAYERS = ["tension", "weight", "net", "components", "velocity", "acceleration", "cone", "orbit", "radius", "length", "angle"] as const;
export type Layer = (typeof LAYERS)[number];
export const DEFAULT_LAYERS: Layer[] = ["tension", "weight", "orbit", "radius", "angle"];
export const MODES = ["concepts", "explore"] as const;
export type Mode = (typeof MODES)[number];
export const CONCEPTS = ["geometry", "forces", "rate", "period", "motion"] as const;
export type Concept = (typeof CONCEPTS)[number];

export interface ConicalShare { setup: Setup; layers: Layer[]; mode: Mode; concept: Concept }

export function encodeConicalShare({ setup, layers, mode, concept }: ConicalShare): string {
  const json = JSON.stringify({ v: 1, model: CONICAL_MODEL_VERSION, setup, layers, mode, concept });
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeConicalShare(text: string): ConicalShare | null {
  if (!text || text.length > 1000) return null;
  try {
    const data = JSON.parse(atob(text.replace(/-/g, "+").replace(/_/g, "/")));
    if (data?.v !== 1 || data.model !== CONICAL_MODEL_VERSION) return null;
    const { setup, layers, mode, concept } = data;
    const { length, mass, drive } = setup ?? {};
    const value = drive?.kind === "angle" ? drive.theta : drive?.kind === "omega" ? drive.omega : undefined;
    if (![length, mass, value].every((x) => typeof x === "number")) return null;
    const clean: Setup = { length, mass, drive: drive.kind === "angle" ? { kind: "angle", theta: value } : { kind: "omega", omega: value } };
    if (validateSetup(clean)) return null;
    if (!Array.isArray(layers) || !layers.every((l) => LAYERS.includes(l))) return null;
    if (!MODES.includes(mode) || !CONCEPTS.includes(concept)) return null;
    return { setup: clean, layers, mode, concept };
  } catch {
    return null;
  }
}
