/** Share string v1: the starting setup, the view and the visible layers. Anything invalid is refused whole. */
import { BANK_MODEL_VERSION } from "../lib/science/bankedTurn.ts";
import { isAllowedSetup, type Setup } from "./banked-turn.ts";

export const MODES = ["concepts", "explore"] as const;
export const TABS = ["accel", "design", "friction", "range"] as const;
export const LAYERS = ["forces", "components", "velocity", "acceleration"] as const;
export type Mode = (typeof MODES)[number];
export type Tab = (typeof TABS)[number];
export type Layer = (typeof LAYERS)[number];
export const DEFAULT_LAYERS: Layer[] = ["forces"];

export interface BankShare { setup: Setup; mode: Mode; tab: Tab; layers: Layer[] }

export function encodeBankShare({ setup, mode, tab, layers }: BankShare): string {
  const { r, theta, mu, v, m } = setup;
  const json = JSON.stringify({ v: 1, model: BANK_MODEL_VERSION, setup: { r, theta, mu, v, m }, mode, tab, layers });
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeBankShare(text: string): BankShare | null {
  if (!text || text.length > 1000) return null;
  try {
    const data = JSON.parse(atob(text.replace(/-/g, "+").replace(/_/g, "/")));
    if (data?.v !== 1 || data.model !== BANK_MODEL_VERSION) return null;
    const { setup, mode, tab, layers } = data;
    if (!isAllowedSetup(setup) || !MODES.includes(mode) || !TABS.includes(tab)) return null;
    if (!Array.isArray(layers) || !layers.every((l) => LAYERS.includes(l))) return null;
    const { r, theta, mu, v, m } = setup;
    return { setup: { r, theta, mu, v, m }, mode, tab, layers: [...new Set(layers)] as Layer[] };
  } catch {
    return null;
  }
}
