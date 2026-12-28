/**
 * The algebraic relations of a system with two degrees of freedom, x (> 0) and y (≥ 0), in which every quantity is a
 * monomial k·x^p·y^q. For uniform circular motion x = R and y = |ω|; for an arc x = R and y = |Δθ|.
 *
 * One quantity is held, another is set, and x and y follow. This is deliberately not a general equation solver: it
 * covers exactly the monomial relations the lab states, and says so (null) when a request has no unique answer.
 * The direction of rotation is not part of these magnitudes; the caller keeps it.
 */
export interface Monomial { k: number; p: number; q: number }
export interface Point { x: number; y: number }
export interface Limits { x: readonly [number, number]; yMax: number }
export type Relations<V extends string> = Record<V, Monomial>;

const TAU = 2 * Math.PI;
export const UCM = {
  R: { k: 1, p: 1, q: 0 },
  w: { k: 1, p: 0, q: 1 },
  v: { k: 1, p: 1, q: 1 },
  a: { k: 1, p: 1, q: 2 },
  T: { k: TAU, p: 0, q: -1 },
  f: { k: 1 / TAU, p: 0, q: 1 },
} as const satisfies Relations<string>;
export type UcmVar = keyof typeof UCM;

export const ARC = {
  R: { k: 1, p: 1, q: 0 },
  th: { k: 1, p: 0, q: 1 },
  s: { k: 1, p: 1, q: 1 },
} as const satisfies Relations<string>;
export type ArcVar = keyof typeof ARC;

export const value = <V extends string>(rel: Relations<V>, v: V, { x, y }: Point): number => {
  const { k, p, q } = rel[v];
  return k * x ** p * y ** q;
};

/** Two quantities fix x and y only if their exponents are linearly independent (ω, T and f are not). */
export const independent = <V extends string>(rel: Relations<V>, a: V, b: V) => rel[a].p * rel[b].q - rel[b].p * rel[a].q !== 0;

/** The values `changed` can take while `held` keeps its value, or null if `changed` cannot be set at all. */
export function range<V extends string>(rel: Relations<V>, limits: Limits, at: Point, held: V, changed: V): [number, number] | null {
  if (held === changed || !independent(rel, held, changed)) return null;
  const [xMin, xMax] = limits.x;
  const h = rel[held];
  let ends: [Point, Point];
  if (h.q === 0) ends = [{ x: at.x, y: 0 }, { x: at.x, y: limits.yMax }];
  else if (at.y === 0) {
    // At rest the held quantity is zero (or an endless period): only the radius is free.
    if (rel[changed].q !== 0) return null;
    ends = [{ x: xMin, y: 0 }, { x: xMax, y: 0 }];
  } else if (h.p === 0) ends = [{ x: xMin, y: at.y }, { x: xMax, y: at.y }];
  else {
    const held0 = value(rel, held, at);
    const yOn = (x: number) => (held0 / (h.k * x ** h.p)) ** (1 / h.q);
    // y falls as x grows, so the limit on y bounds x from below.
    const low = Math.min(xMax, Math.max(xMin, (held0 / (h.k * limits.yMax ** h.q)) ** (1 / h.p)));
    ends = [{ x: low, y: yOn(low) }, { x: xMax, y: yOn(xMax) }];
  }
  const [a, b] = ends.map((point) => value(rel, changed, point));
  return [Math.min(a, b), Math.max(a, b)];
}

/** Set `changed` to `target` (clamped to what the limits allow) with `held` unchanged. Null: nothing may change. */
export function solve<V extends string>(rel: Relations<V>, limits: Limits, at: Point, held: V, changed: V, target: number): Point | null {
  const allowed = range(rel, limits, at, held, changed);
  if (!allowed || Number.isNaN(target)) return null;
  const goal = Math.min(allowed[1], Math.max(allowed[0], target));
  const h = rel[held];
  const c = rel[changed];
  if (h.q === 0) return { x: at.x, y: goal === 0 || !Number.isFinite(goal) ? 0 : (goal / (c.k * at.x ** c.p)) ** (1 / c.q) };
  if (at.y === 0) return { x: goal / c.k, y: 0 };
  // Two power laws are two linear equations in ln x and ln y.
  const u = Math.log(value(rel, held, at) / h.k);
  const v = Math.log(goal / c.k);
  const det = h.p * c.q - c.p * h.q;
  const exact = (n: number) => Math.round(n * 1e12) / 1e12;
  return { x: exact(Math.exp((u * c.q - v * h.q) / det)), y: h.p === 0 ? at.y : exact(Math.exp((h.p * v - c.p * u) / det)) };
}
