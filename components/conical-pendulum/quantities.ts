/** How each quantity is named, written and coloured: one entry, used by formulas, sliders, readouts and the figures. */
import type { Solution } from "@/lib/science/conicalPendulum";

export type Q = "L" | "theta" | "m" | "w" | "T" | "R" | "h" | "v" | "a" | "FT" | "mg" | "Fnet";
export const DEG = Math.PI / 180;

interface Info { sym: string; sub?: string; name: [string, string]; unit: string; digits: number; step: number; q: string; term: string }
export const INFO: Record<Q, Info> = {
  L: { sym: "L", name: ["繩長", "String length"], unit: "m", digits: 2, step: 0.01, q: "L", term: "length" },
  theta: { sym: "θ", name: ["擺角", "Cone angle"], unit: "°", digits: 1, step: 0.1, q: "theta", term: "angle" },
  m: { sym: "m", name: ["質量", "Mass"], unit: "kg", digits: 2, step: 0.01, q: "m", term: "mass" },
  w: { sym: "ω", name: ["角速度", "Angular speed"], unit: "rad/s", digits: 2, step: 0.01, q: "w", term: "omega" },
  T: { sym: "T", name: ["週期", "Period"], unit: "s", digits: 3, step: 0.001, q: "T", term: "period" },
  R: { sym: "R", name: ["軌道半徑", "Orbit radius"], unit: "m", digits: 3, step: 0.001, q: "R", term: "radius" },
  h: { sym: "h", name: ["深度（懸點到軌道面）", "Depth below the support"], unit: "m", digits: 3, step: 0.001, q: "h", term: "depth" },
  v: { sym: "v", name: ["速率", "Speed"], unit: "m/s", digits: 2, step: 0.01, q: "v", term: "speed" },
  a: { sym: "a", name: ["向心加速度", "Centripetal acceleration"], unit: "m/s²", digits: 2, step: 0.01, q: "a", term: "acceleration" },
  FT: { sym: "F", sub: "T", name: ["張力", "Tension"], unit: "N", digits: 2, step: 0.01, q: "FT", term: "tension" },
  mg: { sym: "mg", name: ["重力", "Weight"], unit: "N", digits: 2, step: 0.01, q: "mg", term: "weight" },
  Fnet: { sym: "F", sub: "net", name: ["合力", "Resultant force"], unit: "N", digits: 2, step: 0.01, q: "Fnet", term: "net" },
};

/** Numbers in the units on screen (θ in degrees). null: this state does not define the quantity. */
export const numbers = (s: Solution): Record<Q, number | null> => ({
  L: s.length, theta: s.theta / DEG, m: s.mass,
  w: s.omega, T: s.period, R: s.radius, h: s.depth, v: s.speed, a: s.acceleration,
  FT: s.tension, mg: s.weight, Fnet: s.horizontalNet,
});

export const show = (id: Q, value: number | null) => {
  if (value === null) return "—";
  const { digits, unit } = INFO[id];
  const n = (Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value).toFixed(digits);
  return unit === "°" ? `${n}°` : `${n} ${unit}`;
};
