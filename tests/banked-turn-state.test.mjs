import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_SETUP, RANGES, START, advance, evaluate, planPosition, relationRange, relationSolve, triple, withSetup } from "../models/banked-turn.ts";
import { decodeBankShare, encodeBankShare } from "../models/banked-turn-serialization.ts";

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const slots = ["u", "w", "y"];
const setups = [DEFAULT_SETUP, { ...DEFAULT_SETUP, theta: 0 }, { ...DEFAULT_SETUP, v: 0 }, { ...DEFAULT_SETUP, r: 20, theta: 45, v: 60 }, { ...DEFAULT_SETUP, r: 300, theta: 2, v: 3 }];

test("a held quantity never moves, results stay in range, and range ends are reachable", () => {
  for (const rel of ["design", "accel"]) for (const s of setups) for (const held of slots) for (const changed of slots) {
    const at = triple(rel, s);
    const range = relationRange(rel, at, held, changed);
    if (!range) { assert.equal(relationSolve(rel, s, held, changed, 10), null); continue; }
    assert.ok(range[0] <= range[1] + 1e-9, `${rel} ${held} ${changed} ${range}`);
    for (const target of [-1e9, range[0], (range[0] + range[1]) / 2, range[1], 1e9]) {
      const next = { ...s, ...relationSolve(rel, s, held, changed, target) };
      const after = triple(rel, next);
      near(after[held], at[held], 1e-6);
      near(after[changed], Math.min(range[1], Math.max(range[0], target)), 1e-6);
      for (const k of ["r", "theta", "v"]) assert.ok(next[k] >= RANGES[k].min && next[k] <= RANGES[k].max, `${rel} ${held} ${changed} ${k}=${next[k]}`);
    }
  }
});

test("reference lock cases", () => {
  // design speed held: a longer radius needs less bank
  const next = relationSolve("design", DEFAULT_SETUP, "y", "u", 160);
  assert.ok(next.theta < DEFAULT_SETUP.theta);
  near(Math.tan((next.theta * Math.PI) / 180), Math.tan((20 * Math.PI) / 180) / 2, 1e-12);
  // acceleration held: twice the radius needs √2 the speed
  near(relationSolve("accel", DEFAULT_SETUP, "y", "u", 160).v, 15 * Math.SQRT2);
  // flat road, θ held: v₀ cannot be changed
  assert.equal(relationRange("design", triple("design", { ...DEFAULT_SETUP, theta: 0 }), "w", "y"), null);
});

test("clock accumulates phase, keeps the position across a parameter change and stands still when infeasible", () => {
  const a = advance(START, DEFAULT_SETUP, 2);
  near(a.phase, (15 / 80) * 2);
  const b = advance(a, { ...DEFAULT_SETUP, v: 18 }, 1);
  near(b.phase, a.phase + 18 / 80);
  assert.equal(advance(b, { ...DEFAULT_SETUP, v: 40 }, 1), b);
  near(advance(a, DEFAULT_SETUP, -10).t, 0); near(advance(a, DEFAULT_SETUP, -10).phase, 0, 1e-9);
});

test("many small steps equal one large step", () => {
  let c = START;
  for (let i = 0; i < 600; i += 1) c = advance(c, DEFAULT_SETUP, 1 / 60);
  near(c.phase, advance(START, DEFAULT_SETUP, 10).phase, 1e-9);
});

test("the path's second difference gives the reported centripetal acceleration, towards the centre", () => {
  const { r, v } = DEFAULT_SETUP, h = 1e-3, w = v / r;
  const [p, q, s] = [-h, 0, h].map((t) => planPosition(r, 0.7 + w * t));
  const ax = (p.x - 2 * q.x + s.x) / h ** 2, ay = (p.y - 2 * q.y + s.y) / h ** 2;
  near(Math.hypot(ax, ay), evaluate(DEFAULT_SETUP).acceleration, 1e-5);
  assert.ok(ax * q.x + ay * q.y < 0);
  near(Math.hypot((s.x - p.x) / (2 * h), (s.y - p.y) / (2 * h)), v, 1e-5);
});

test("out-of-range changes stop at the limit; non-numbers are refused", () => {
  assert.equal(withSetup(DEFAULT_SETUP, { v: 99 }).v, 60);
  assert.equal(withSetup(DEFAULT_SETUP, { v: NaN }).v, 15);
});

test("share v1 round-trips exactly and fails closed", () => {
  const data = { setup: { ...DEFAULT_SETUP, v: Math.sqrt(9.80665 * 80 * Math.tan(Math.PI / 9)) }, mode: "concepts", tab: "range", layers: ["forces", "velocity"] };
  const code = encodeBankShare(data);
  assert.deepEqual(decodeBankShare(code), data);
  const wrap = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const base = JSON.parse(Buffer.from(code, "base64url").toString());
  for (const bad of ["", "%%%", "x".repeat(1001), wrap({ ...base, v: 2 }), wrap({ ...base, model: "bank-static-2" }), wrap({ ...base, setup: { ...base.setup, v: 61 } }),
    wrap({ ...base, setup: { ...base.setup, mu: "0.2" } }), wrap({ ...base, mode: "quiz" }), wrap({ ...base, layers: ["skid"] }), wrap({ ...base, setup: null }), wrap(null)]) {
    assert.equal(decodeBankShare(bad), null, bad);
  }
});

test("3D directions: N is normal to the road, f along it, and the three forces sum to mv²/r towards the centre", async () => {
  const { forceVectors, frame, roadPoint } = await import("../models/banked-turn-geometry.ts");
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const theta of [0, 0.2, Math.PI / 4]) for (const v of [0, 12, 30]) for (const phi of [0, 1.1, 4]) {
    const setup = { ...DEFAULT_SETUP, v, theta: (theta * 180) / Math.PI };
    const s = evaluate(setup);
    const f = forceVectors(phi, theta, s);
    const at = frame(phi, theta);
    near(dot(at.normal, at.upSlope), 0); near(dot(at.normal, at.forward), 0); near(dot(at.upSlope, at.forward), 0);
    near(f.net[2], 0, 1e-8);
    near(dot(f.net, at.radial), -(setup.m * v * v) / setup.r, 1e-8);
    near(dot(f.net, at.forward), 0, 1e-8);
    // the road surface itself is banked by θ
    const a = roadPoint(setup.r, theta, phi, -1), b = roadPoint(setup.r, theta, phi, 1);
    near(Math.atan2(b[2] - a[2], Math.hypot(b[0] - a[0], b[1] - a[1])), theta, 1e-12);
  }
});
