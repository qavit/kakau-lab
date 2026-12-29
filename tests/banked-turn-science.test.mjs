import assert from "node:assert/strict";
import test from "node:test";
import { BANK_MODEL_VERSION, GRAVITY as g, designSpeed, evaluateBank, speedLimits } from "../lib/science/bankedTurn.ts";

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const rad = (d) => (d * Math.PI) / 180;
const at = (over = {}) => evaluateBank({ r: 80, theta: rad(20), mu: 0.2, v: 15, m: 1000, ...over });
const THETAS = [0, 5, 15, 30, 45, 60];
const MUS = [0, 0.2, 0.6, 1, 1.2];

/* Independent of the formulas under test: solve Newton's two equations as a linear system by elimination. */
function solveForces({ r, theta, v, m }) {
  const rows = [[Math.sin(theta), -Math.cos(theta), (m * v * v) / r], [Math.cos(theta), Math.sin(theta), m * g]];
  if (Math.abs(rows[0][0]) < Math.abs(rows[1][0])) rows.reverse();
  const k = rows[1][0] / rows[0][0];
  const f = (rows[1][2] - k * rows[0][2]) / (rows[1][1] - k * rows[0][1]);
  return { f, N: (rows[0][2] - rows[0][1] * f) / rows[0][0] };
}
/* and find the feasible edges by bisection on μN − |f| */
function edge(params, lo, hi) {
  const margin = (v) => { const s = solveForces({ ...params, v }); return params.mu * s.N - Math.abs(s.f); };
  const sign = Math.sign(margin(lo));
  for (let i = 0; i < 200; i += 1) { const mid = (lo + hi) / 2; if (Math.sign(margin(mid)) === sign) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

test("BT-01..03 reference values", () => {
  near(designSpeed(80, rad(20)), 16.898115, 1e-6);
  const s = speedLimits(80, rad(20), 0.2);
  near(s.min, 10.950392, 1e-6); near(s.max, 21.844661, 1e-6);
  const flat = speedLimits(80, 0, 0.6);
  near(flat.max, 21.696064, 1e-6); assert.equal(flat.min, 0);
  assert.equal(BANK_MODEL_VERSION, "bank-static-1");
});

test("BT-04 N and f agree with an independent solution of Newton's equations over a grid", () => {
  for (const d of THETAS) for (const v of [0, 5, 16, 30, 60]) for (const r of [20, 80, 300]) for (const m of [500, 3000]) {
    const s = evaluateBank({ r, theta: rad(d), mu: 0.3, v, m });
    const x = solveForces({ r, theta: rad(d), v, m });
    near(s.normal, x.N, 1e-6); near(s.friction, x.f, 1e-6);
    near(s.normal * Math.sin(rad(d)) - s.friction * Math.cos(rad(d)), (m * v * v) / r, 1e-6);
    near(s.normal * Math.cos(rad(d)) + s.friction * Math.sin(rad(d)), m * g, 1e-6);
    assert.ok(s.normal > 0, "BT-12");
  }
});

test("BT-05 the speed limits are where bisection finds the friction limit", () => {
  for (const d of THETAS) for (const mu of MUS.filter((x) => x > 0)) {
    const params = { r: 80, theta: rad(d), mu, m: 1000 };
    const { min, max } = speedLimits(80, rad(d), mu);
    const v0 = designSpeed(80, rad(d));
    if (min > 0) near(edge(params, 0, v0), min, 1e-7);
    else assert.ok(at({ theta: rad(d), mu, v: 0 }).feasible);
    if (max !== null) near(edge(params, v0, 1e4), max, 1e-6);
    else for (const v of [v0, 100, 1e4, 1e6]) assert.ok(evaluateBank({ ...params, v }).feasible);
    // boundaries count as feasible, with |f| = μN
    for (const v of [min, max]) {
      if (v === null || v === 0) continue;
      const s = evaluateBank({ ...params, v });
      assert.ok(s.feasible); near(Math.abs(s.friction), s.frictionMax, 1e-6);
    }
  }
});

test("BT-05b friction-cone form of the same condition: θ − φ ≤ atan(v²/gr) ≤ θ + φ", () => {
  for (const d of THETAS) for (const mu of MUS) for (let v = 0.37; v < 60; v += 0.91) {
    const lean = Math.atan((v * v) / (g * 80)), phi = Math.atan(mu);
    assert.equal(at({ theta: rad(d), mu, v }).feasible, lean >= rad(d) - phi - 1e-12 && lean <= rad(d) + phi + 1e-12, `${d} ${mu} ${v}`);
  }
});

test("BT-06 and BT-11 states and friction sign on both sides of each edge", () => {
  const { min, max } = speedLimits(80, rad(20), 0.2);
  const v0 = designSpeed(80, rad(20));
  const kind = (v) => at({ v }).kind;
  assert.equal(kind(min - 1e-4), "slides-down"); assert.equal(kind(min + 1e-4), "friction-up");
  assert.equal(kind(v0 - 1e-4), "friction-up"); assert.equal(kind(v0), "design"); assert.equal(kind(v0 + 1e-4), "friction-down");
  assert.equal(kind(max - 1e-4), "friction-down"); assert.equal(kind(max + 1e-4), "slides-out");
  assert.ok(at({ v: 12 }).friction > 0, "slow: friction up the slope");
  assert.ok(at({ v: 20 }).friction < 0, "fast: friction down the slope");
  assert.ok(at({ v: 40 }).friction < 0 && !at({ v: 40 }).feasible);
});

test("BT-07 zero friction leaves exactly the design speed", () => {
  const v0 = designSpeed(80, rad(20));
  assert.equal(at({ mu: 0, v: v0 }).kind, "design");
  assert.equal(at({ mu: 0, v: v0 - 0.001 }).kind, "slides-down");
  assert.equal(at({ mu: 0, v: v0 + 0.001 }).kind, "slides-out");
  const l = speedLimits(80, rad(20), 0); near(l.min, v0); near(l.max, v0);
});

test("BT-08 no upper limit when μ·tanθ ≥ 1, including the floating-point edge", () => {
  for (const mu of [1, 1.2]) {
    assert.equal(speedLimits(80, rad(45), mu).max, null);
    assert.ok(at({ theta: rad(45), mu, v: 60 }).feasible);
  }
  assert.notEqual(speedLimits(80, rad(45), 0.99).max, null);
});

test("BT-09 parked car: held when tanθ ≤ μ, slides down otherwise", () => {
  const held = at({ mu: 0.6, v: 0 });
  assert.ok(held.atRest); assert.equal(held.kind, "friction-up"); near(held.friction, 1000 * g * Math.sin(rad(20)), 1e-9);
  assert.equal(at({ mu: 0.2, v: 0 }).kind, "slides-down"); assert.equal(at({ mu: 0.2, v: 0 }).atRest, false);
  const flat = at({ theta: 0, mu: 0, v: 0 }); assert.ok(flat.atRest); assert.equal(flat.kind, "design"); assert.equal(flat.friction, 0);
});

test("flat road: N = mg, friction points to the centre and equals mv²/r", () => {
  const s = at({ theta: 0, mu: 0.6, v: 10 });
  near(s.normal, 1000 * g); near(s.friction, -(1000 * 100) / 80); assert.equal(s.kind, "friction-down"); assert.equal(s.designSpeed, 0);
});

test("BT-10 mass changes the forces in proportion and no speed limit", () => {
  const a = at({ m: 1000 }), b = at({ m: 2000 });
  assert.equal(a.vMin, b.vMin); assert.equal(a.vMax, b.vMax); assert.equal(a.kind, b.kind);
  near(b.normal / a.normal, 2); near(b.friction / a.friction, 2); near(b.resultant / a.resultant, 2);
});

test("units scale: speeds go as √(g r)", () => {
  near(designSpeed(320, rad(20)) / designSpeed(80, rad(20)), 2);
  near(speedLimits(320, rad(20), 0.2).max / speedLimits(80, rad(20), 0.2).max, 2);
});

test("invalid input is refused", () => {
  for (const bad of [{ v: NaN }, { r: 0 }, { m: -1 }, { mu: -0.1 }, { v: -1 }, { theta: Math.PI / 2 }, { r: Infinity }]) assert.throws(() => at(bad), RangeError);
});
