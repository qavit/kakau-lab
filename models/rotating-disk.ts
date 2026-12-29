/** State of the turntable and its pucks. Time is a whole number of fixed steps. */
import { DISK, motorStep, onDisk, stepPuck, toDisk, type Puck } from "../lib/science/rotatingDisk.ts";

export const OMEGA = { min: -8, max: 8 } as const; // rad/s
export const ALPHA_MAX = { min: 0.2, max: 6 } as const; // rad/s², how hard the motor can push
export const KAPPA = { min: 0, max: 1 } as const; // μk / μs, an illustrative preset
export const MU = { min: 0.05, max: 1 } as const;
export const PUCK_MASS = { min: 0.05, max: 0.5 } as const;
export const MAX_PUCKS = 6;
export const RATES = [0.25, 0.5, 1, 2] as const;
export const MATERIALS = { ice: 0.15, wood: 0.4, rubber: 0.8 } as const; // illustrative μs
export type Material = keyof typeof MATERIALS;

const SAMPLE = 10; // steps between trail points
const TRAIL_LIMIT = 800;
export type Point = readonly [number, number];

export interface PuckSetup { mu: number; m: number; r: number; phi: number }
export interface DiskSetup { omega: number; alphaMax: number; kappa: number; pucks: PuckSetup[] }
export interface DiskPuck extends Puck {
  id: number;
  home: { r: number; phi: number };
  /** Path relative to the disk surface (disk coordinates) — the mark left on the disk. */
  trail: Point[];
  /** The same motion seen from the ground. */
  path: Point[];
  goneAt: number | null;
}
export interface DiskState {
  steps: number;
  theta: number;
  omega: number;
  alpha: number;
  target: number;
  alphaMax: number;
  kappa: number;
  pucks: DiskPuck[];
  nextId: number;
}

export const clamp = (x: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, x));
/** Where the puck was put or came to rest; while it is off that spot, where it was put. */
export const placedRadius = (p: DiskPuck) => (p.state === "stuck" ? p.r : p.home.r);
export const timeOf = (s: DiskState) => s.steps * DISK.dt;

const newPuck = (id: number, { mu, m, r, phi }: PuckSetup): DiskPuck => ({
  id, mu, m, r, phi, state: "stuck", x: 0, y: 0, vx: 0, vy: 0, home: { r, phi }, trail: [], path: [], goneAt: null,
});

export const DEFAULT_SETUP: DiskSetup = {
  omega: 0, alphaMax: 1.2, kappa: 0.8,
  pucks: [{ mu: 0.4, m: 0.2, r: 0.18, phi: 0 }, { mu: 0.4, m: 0.2, r: 0.38, phi: 2.4 }, { mu: 0.8, m: 0.2, r: 0.38, phi: 4.4 }],
};

/** A disk at rest at t = 0, about to be driven towards the setup's speed. */
export function createDisk(setup: DiskSetup = DEFAULT_SETUP): DiskState {
  return {
    steps: 0, theta: 0, omega: 0, alpha: 0, target: setup.omega, alphaMax: setup.alphaMax, kappa: setup.kappa,
    pucks: setup.pucks.map((p, i) => newPuck(i + 1, p)), nextId: setup.pucks.length + 1,
  };
}
export const setupOf = (s: DiskState): DiskSetup => ({
  omega: s.target, alphaMax: s.alphaMax, kappa: s.kappa,
  pucks: s.pucks.map((p) => ({ mu: p.mu, m: p.m, r: p.home.r, phi: p.home.phi })),
});

const push = (points: Point[], point: Point) => { if (points.push(point) > TRAIL_LIMIT) points.shift(); };

export function advance(state: DiskState, count: number): DiskState {
  if (count <= 0) return state;
  let { steps, theta, omega, alpha } = state;
  const pucks = state.pucks.map((p) => ({ ...p, trail: p.trail.slice(), path: p.path.slice() }));
  for (let n = 0; n < count; n += 1) {
    const next = motorStep(omega, state.target, state.alphaMax);
    alpha = next.alpha;
    const after = theta + ((omega + next.omega) / 2) * DISK.dt;
    for (let i = 0; i < pucks.length; i += 1) {
      const before = pucks[i];
      if (before.state !== "stuck" && before.state !== "slide") continue;
      const p = stepPuck(before, { theta, omega, alpha }, state.kappa);
      if (p.state !== "stuck") {
        if (before.state === "stuck") {
          const start = onDisk(before.r, before.phi, theta);
          push(p.trail, toDisk(start[0], start[1], theta));
          push(p.path, start);
        }
        if ((steps + 1) % SAMPLE === 0 || p.state === "gone") {
          push(p.trail, toDisk(p.x, p.y, after));
          push(p.path, [p.x, p.y]);
        }
      }
      if (p.state === "gone") p.goneAt = steps + 1;
      pucks[i] = p;
    }
    steps += 1;
    theta = after;
    omega = next.omega;
  }
  return { ...state, steps, theta, omega, alpha, pucks };
}

const update = (s: DiskState, id: number, change: (p: DiskPuck) => DiskPuck): DiskState => ({ ...s, pucks: s.pucks.map((p) => (p.id === id ? change(p) : p)) });

export const setTarget = (s: DiskState, omega: number): DiskState => (Number.isFinite(omega) ? { ...s, target: clamp(omega, OMEGA) } : s);
export const setMotor = (s: DiskState, change: Partial<Pick<DiskState, "alphaMax" | "kappa">>): DiskState => ({
  ...s,
  alphaMax: clamp(change.alphaMax ?? s.alphaMax, ALPHA_MAX),
  kappa: clamp(change.kappa ?? s.kappa, KAPPA),
});

/** Put a new puck down, moving with the disk point it lands on. */
export function placePuck(s: DiskState, mu: number, r: number, phi: number, m = 0.2): DiskState {
  if (s.pucks.length >= MAX_PUCKS || !(r >= 0 && r <= DISK.radius)) return s;
  return { ...s, pucks: [...s.pucks, newPuck(s.nextId, { mu: clamp(mu, MU), m: clamp(m, PUCK_MASS), r, phi })], nextId: s.nextId + 1 };
}
export const removePuck = (s: DiskState, id: number): DiskState => ({ ...s, pucks: s.pucks.filter((p) => p.id !== id) });
/** In the hand: no contact, so no friction and no motion of its own. */
export const holdPuck = (s: DiskState, id: number, x: number, y: number): DiskState =>
  update(s, id, (p) => ({ ...p, state: "held", x, y, vx: 0, vy: 0, goneAt: null }));
/** Let go: on the disk it co-moves at that point, a new starting place; off the disk it is put away. */
export function dropPuck(s: DiskState, id: number): DiskState {
  const puck = s.pucks.find((p) => p.id === id);
  if (!puck || puck.state !== "held") return s;
  const r = Math.hypot(puck.x, puck.y);
  if (r > DISK.radius) return removePuck(s, id);
  return placeAt(s, id, r, Math.atan2(puck.y, puck.x) - s.theta);
}
export function placeAt(s: DiskState, id: number, r: number, phi: number): DiskState {
  const to = { r: clamp(r, { min: 0, max: DISK.radius }), phi };
  return update(s, id, (p) => ({ ...p, ...to, home: to, state: "stuck", vx: 0, vy: 0, trail: [], path: [], goneAt: null }));
}
export const setPuck = (s: DiskState, id: number, change: { mu?: number; m?: number; r?: number }): DiskState => {
  const puck = s.pucks.find((p) => p.id === id);
  if (!puck) return s;
  const next = update(s, id, (p) => ({ ...p, mu: clamp(change.mu ?? p.mu, MU), m: clamp(change.m ?? p.m, PUCK_MASS) }));
  if (change.r === undefined || !Number.isFinite(change.r)) return next;
  const phi = puck.state === "stuck" ? puck.phi : Math.atan2(puck.y, puck.x) - s.theta;
  return placeAt(next, id, change.r, phi);
};
/** Everything back where it was put, disk at rest; the target speed returns to zero. */
export const restore = (s: DiskState): DiskState => ({ ...createDisk({ ...setupOf(s), omega: 0 }), pucks: s.pucks.map((p) => newPuck(p.id, { mu: p.mu, m: p.m, ...p.home })), nextId: s.nextId });
/** The same experiment from t = 0: pucks where they were placed, disk at rest, the target speed kept. */
export const restart = (s: DiskState): DiskState => ({ ...restore(s), target: s.target });
/** History for stepping back. A puck in the hand is never recorded: rewinding must not leave one hanging. */
export const HISTORY = 400;
export function remember(past: DiskState[], s: DiskState) {
  if (past[past.length - 1] === s || s.pucks.some((p) => p.state === "held")) return;
  if (past.push(s) > HISTORY) past.shift();
}
/** The latest recorded state at least `count` steps before `s` (or the earliest there is). Consumes the history. */
export function rewind(past: DiskState[], s: DiskState, count: number): DiskState {
  const want = s.steps - count;
  let found = s;
  while (past.length && found.steps > want) found = past.pop()!;
  return found;
}

/** The longest arrow drawn, world metres. */
export const ARROW_CAP = 0.35;
/** Drawing scale that keeps a quantity of size `magnitude` within the cap. */
export const cappedScale = (magnitude: number, scale: number) => (magnitude * scale > ARROW_CAP ? ARROW_CAP / magnitude : scale);

export const clearTrails = (s: DiskState): DiskState => ({ ...s, pucks: s.pucks.map((p) => ({ ...p, trail: [], path: [] })) });
