/** Share string v1: the starting setup, visible layers and view. Anything invalid is refused whole. */
import { DISK, DISK_MODEL_VERSION } from "../lib/science/rotatingDisk.ts";
import { ALPHA_MAX, KAPPA, MAX_PUCKS, MU, OMEGA, PUCK_MASS, type DiskSetup } from "./rotating-disk.ts";

export const LAYERS = ["friction", "ring", "trail", "path", "velocity", "relative", "acceleration"] as const;
export type Layer = (typeof LAYERS)[number];
export const MODES = ["concepts", "explore"] as const;
export const TABS = ["speed", "centripetal", "friction", "tangential", "frames"] as const;
export const FRAMES = ["ground", "disk"] as const;
export type Mode = (typeof MODES)[number];
export type Tab = (typeof TABS)[number];
export type Frame = (typeof FRAMES)[number];
export interface DiskShare { setup: DiskSetup; layers: Layer[]; mode: Mode; tab: Tab; frame: Frame }

export function encodeDiskShare({ setup, layers, mode, tab, frame }: DiskShare): string {
  const json = JSON.stringify({ v: 1, model: DISK_MODEL_VERSION, setup, layers, mode, tab, frame });
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const within = (value: unknown, { min, max }: { min: number; max: number }): value is number =>
  typeof value === "number" && value >= min && value <= max;

export function decodeDiskShare(text: string): DiskShare | null {
  if (!text || text.length > 2000) return null;
  try {
    const data = JSON.parse(atob(text.replace(/-/g, "+").replace(/_/g, "/")));
    if (data?.v !== 1 || data.model !== DISK_MODEL_VERSION) return null;
    const { setup, layers, mode, tab, frame } = data;
    const { omega, alphaMax, kappa, pucks } = setup ?? {};
    if (!within(omega, OMEGA) || !within(alphaMax, ALPHA_MAX) || !within(kappa, KAPPA)) return null;
    if (!Array.isArray(pucks) || pucks.length > MAX_PUCKS) return null;
    const list = [];
    for (const item of pucks) {
      const { mu, m, r, phi } = item ?? {};
      if (!within(mu, MU) || !within(m, PUCK_MASS) || !within(r, { min: 0, max: DISK.radius }) || !Number.isFinite(phi)) return null;
      list.push({ mu, m, r, phi: phi as number });
    }
    if (!Array.isArray(layers) || !layers.every((l) => LAYERS.includes(l))) return null;
    if (!MODES.includes(mode) || !TABS.includes(tab) || !FRAMES.includes(frame)) return null;
    return { setup: { omega, alphaMax, kappa, pucks: list }, layers, mode, tab, frame };
  } catch {
    return null;
  }
}
