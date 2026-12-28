/** Share string v1: starting conditions, visible layers and graph scales. Anything invalid is refused whole. */
import { MASS, SHM_MODEL_VERSION, STIFFNESS } from "../lib/science/springOscillator.ts";
import { MAX_OSCILLATORS, isAllowed, type InitialCondition } from "./spring-oscillator.ts";

export const LAYERS = ["velocity", "acceleration", "force", "energy", "circle"] as const;
export type Layer = (typeof LAYERS)[number];
export const V_SCALES = [1, 2, 4] as const; // ± m/s
export const A_SCALES = [5, 20, 80] as const; // ± m/s²

export interface SpringShare {
  osc: InitialCondition[];
  layers: Layer[];
  scales: { v: number; a: number };
}

export function encodeSpringShare({ osc, layers, scales }: SpringShare): string {
  const json = JSON.stringify({ v: 1, model: SHM_MODEL_VERSION, osc, layers, scales });
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const within = (value: unknown, { min, max }: { min: number; max: number }): value is number =>
  typeof value === "number" && value >= min && value <= max;

export function decodeSpringShare(text: string): SpringShare | null {
  if (!text || text.length > 2000) return null;
  try {
    const data = JSON.parse(atob(text.replace(/-/g, "+").replace(/_/g, "/")));
    if (data?.v !== 1 || data.model !== SHM_MODEL_VERSION) return null;
    const { osc, layers, scales } = data;
    if (!Array.isArray(osc) || osc.length < 1 || osc.length > MAX_OSCILLATORS) return null;
    const list: InitialCondition[] = [];
    for (const item of osc) {
      const { m, k, x0, v0 } = item ?? {};
      if (!within(m, MASS) || !within(k, STIFFNESS) || typeof x0 !== "number" || typeof v0 !== "number") return null;
      if (!isAllowed({ m, k }, x0, v0)) return null;
      list.push({ m, k, x0, v0 });
    }
    if (!Array.isArray(layers) || !layers.every((l) => LAYERS.includes(l))) return null;
    if (!V_SCALES.includes(scales?.v) || !A_SCALES.includes(scales?.a)) return null;
    return { osc: list, layers, scales: { v: scales.v, a: scales.a } };
  } catch {
    return null;
  }
}
