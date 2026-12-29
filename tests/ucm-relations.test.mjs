import assert from "node:assert/strict";
import test from "node:test";
import { ARC, UCM, independent, range, solve, value } from "../models/ucm-relations.ts";
import { makeBody, setQuantity, solveMotion } from "../models/circular-motion-explore.ts";

const limits = { x: [1, 3], yMax: 2.5 };
const vars = ["R", "w", "v", "a", "T", "f"];
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

/**
 * Independent of the solver and of v = R|ω|, a = Rω²: speed and acceleration as central differences of the
 * trajectory x(t) = R cos ωt, y(t) = R sin ωt, and the period by timing the returns to the start.
 */
function measure(R, w) {
  const p = (t) => [R * Math.cos(w * t), R * Math.sin(w * t)];
  const h = 1e-4;
  const [a, b, c] = [p(0.3 - h), p(0.3), p(0.3 + h)];
  const v = Math.hypot(c[0] - a[0], c[1] - a[1]) / (2 * h);
  const acc = Math.hypot(c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1]) / (h * h);
  let turned = 0;
  let last = 0;
  let t = 0;
  while (turned < 2 * Math.PI) {
    t += 1e-4;
    const [x, y] = p(t);
    const now = Math.atan2(y, x);
    let d = now - last;
    d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
    turned += Math.abs(d);
    last = now;
  }
  return { v, a: acc, T: t };
}

test("relations agree with quantities measured on the trajectory", () => {
  for (const [R, w] of [[1, 0.5], [2, -1.7], [3, 2.5]]) {
    const m = measure(R, w);
    const at = { x: R, y: Math.abs(w) };
    near(value(UCM, "v", at), m.v, 1e-6);
    near(value(UCM, "a", at), m.a, 1e-5);
    near(value(UCM, "T", at), m.T, 1e-4);
    near(value(UCM, "f", at), 1 / m.T, 1e-4);
  }
});

test("every valid pair: the held quantity stays, the target is reached, the trajectory confirms it", () => {
  let pairs = 0;
  for (const held of vars) for (const changed of vars) {
    const at = { x: 2, y: 1.5 };
    const allowed = range(UCM, limits, at, held, changed);
    assert.equal(allowed !== null, held !== changed && independent(UCM, held, changed), `${held}/${changed}`);
    if (!allowed) continue;
    pairs += 1;
    for (const f of [0.25, 0.6, 1]) {
      const target = allowed[0] + (Math.min(allowed[1], 20) - allowed[0]) * f;
      if (target <= 0) continue;
      const next = solve(UCM, limits, at, held, changed, target);
      assert.ok(next.x >= 1 - 1e-9 && next.x <= 3 + 1e-9 && next.y >= 0 && next.y <= 2.5 + 1e-9, `${held}/${changed} out of limits`);
      near(value(UCM, held, next), value(UCM, held, at), 1e-8);
      near(value(UCM, changed, next), target, 1e-8);
      const m = measure(next.x, next.y);
      if (held === "v" || changed === "v") near(m.v, value(UCM, "v", next), 1e-6);
      if (held === "a" || changed === "a") near(m.a, value(UCM, "a", next), 1e-5);
    }
  }
  // R pairs with w, v, a, T, f; v and a pair with each other and with w, T, f. ω, T, f never pair among themselves.
  assert.equal(pairs, 2 * (5 + 3 + 3 + 1));
});

test("targets past the limits stop at the limit and never move the held quantity", () => {
  const at = { x: 2, y: 1.5 };
  const next = solve(UCM, limits, at, "v", "w", 100);
  near(value(UCM, "v", next), 3);
  near(next.y, 2.5);
  near(next.x, 1.2);
});

test("at rest: a held zero speed frees only the radius; a held radius allows starting again", () => {
  const rest = { x: 2, y: 0 };
  for (const held of ["v", "a", "w", "f", "T"]) assert.equal(solve(UCM, limits, rest, held, "v", 3), null);
  assert.deepEqual(solve(UCM, limits, rest, "v", "R", 3), { x: 3, y: 0 });
  near(solve(UCM, limits, rest, "R", "v", 3).y, 1.5);
  assert.equal(value(UCM, "T", rest), Infinity);
  assert.equal(value(UCM, "f", rest), 0);
  assert.equal(solve(UCM, limits, rest, "R", "T", Infinity).y, 0);
  // v cannot be brought to zero while a ≠ 0 is held.
  assert.ok(solve(UCM, limits, { x: 2, y: 1 }, "a", "v", 0).y > 0);
});

test("arc: s = R|Δθ| with any one held", () => {
  const arc = { x: [0.5, 3], yMax: 12.56 };
  const at = { x: 2, y: 2 };
  near(solve(ARC, arc, at, "s", "R", 1).y, 4);
  near(solve(ARC, arc, at, "th", "s", 5).x, 2.5);
  near(solve(ARC, arc, at, "R", "s", 6).y, 3);
});

test("the sense of rotation survives rest and magnitudes keep it", () => {
  const limits2 = { x: [1, 3], yMax: 2.5 };
  let m = solveMotion({ radius: 2, omega: -1, dir: -1 }, "v", 0, "R", limits2);
  assert.equal(m.omega, 0);
  m = solveMotion(m, "v", 3, "R", limits2);
  near(m.omega, -1.5);
  near(solveMotion(m, "w", 0.5, "R", limits2).omega, 0.5);
});

test("comparison rules override per-body locks without contradiction", () => {
  const pair = [makeBody(2, 1), makeBody(1, 1)];
  const sharedW = setQuantity(pair, 0, "R", 3, "R", "omega");
  assert.deepEqual(sharedW.map((b) => [b.radius, b.omega]), [[3, 1], [1, 1]]);
  const byV = setQuantity(pair, 0, "v", 3, "w", "omega");
  assert.deepEqual(byV.map((b) => [b.radius, b.omega]), [[2, 1.5], [1, 1.5]]);
  const shared = [makeBody(2, 1), makeBody(1, 2)];
  const r = setQuantity(shared, 0, "R", 3, "R", "speed");
  near(r[0].radius * r[0].omega, 2);
  assert.equal(r[1], shared[1]);
  const w = setQuantity(shared, 1, "w", 1, "a", "speed");
  near(w[0].radius * w[0].omega, 1);
  near(w[1].radius * w[1].omega, 1);
  assert.equal(setQuantity([pair[0]], 0, "R", 3, "R", "free")[0], pair[0]);
});
