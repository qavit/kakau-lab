import assert from "node:assert/strict";
import test from "node:test";

import { ANGLE, GRAVITY, LENGTH, criticalOmega, omegaForAngle, omegaMax, solveConical, validateSetup, vectorsAt } from "../lib/science/conicalPendulum.ts";

const DEG = Math.PI / 180;
const angle = (deg, length = 1, mass = 0.5) => ({ length, mass, drive: { kind: "angle", theta: deg * DEG } });
const omega = (w, length = 1, mass = 0.5) => ({ length, mass, drive: { kind: "omega", omega: w } });
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test("reference values: L = 1 m, θ = 60°", () => {
  const s = solveConical(angle(60));
  near(s.omega, 4.428691, 1e-6);
  near(s.period, 1.418746, 1e-6);
  near(s.tension, 9.80665);
  near(s.depth, 0.5);
  near(solveConical(omega(4)).theta / DEG, 52.19938, 1e-6);
});

/** Independent check: Newton's law for a point mass held at distance L, with the constraint force found from
 *  d²(|r|²)/dt² = 0 at every step. Nothing from the closed form of the cone is used except the starting state. */
function integrate(L, theta, speed, m, T) {
  const g = 9.80665;
  let r = [L * Math.sin(theta), -L * Math.cos(theta), 0], v = [0, 0, -speed];
  const force = (r, v) => {
    const r2 = r[0] ** 2 + r[1] ** 2 + r[2] ** 2;
    const lambda = (m * (v[0] ** 2 + v[1] ** 2 + v[2] ** 2) - m * g * r[1]) / r2;
    return { pull: lambda * Math.sqrt(r2), a: [(-lambda * r[0]) / m, -g - (lambda * r[1]) / m, (-lambda * r[2]) / m] };
  };
  const add = (a, b, k) => a.map((x, i) => x + k * b[i]);
  const n = 4000, h = T / n;
  let t = 0, turned = 0, last = 0, period = null, lowest = 0, highest = -Infinity;
  for (let i = 0; i < n; i += 1) {
    const k1 = { r: v, v: force(r, v).a };
    const k2 = { r: add(v, k1.v, h / 2), v: force(add(r, k1.r, h / 2), add(v, k1.v, h / 2)).a };
    const k3 = { r: add(v, k2.v, h / 2), v: force(add(r, k2.r, h / 2), add(v, k2.v, h / 2)).a };
    const k4 = { r: add(v, k3.v, h), v: force(add(r, k3.r, h), add(v, k3.v, h)).a };
    r = r.map((x, j) => x + (h / 6) * (k1.r[j] + 2 * k2.r[j] + 2 * k3.r[j] + k4.r[j]));
    v = v.map((x, j) => x + (h / 6) * (k1.v[j] + 2 * k2.v[j] + 2 * k3.v[j] + k4.v[j]));
    t += h;
    const phi = Math.atan2(-r[2], r[0]);
    let d = phi - last;
    if (d < -Math.PI) d += 2 * Math.PI;
    const before = turned;
    turned += d; last = phi;
    if (period === null && turned >= 2 * Math.PI) period = t - h * ((turned - 2 * Math.PI) / (turned - before));
    lowest = Math.min(lowest, r[1]); highest = Math.max(highest, r[1]);
  }
  return { period, lowest, highest, end: r, tension: force(r, v).pull };
}

test("numerical integration keeps the cone: constant height, same period and tension", () => {
  for (const L of [0.3, 1, 2]) for (const deg of [5, 30, 60, 80]) {
    const s = solveConical(angle(deg, L, 0.7));
    const run = integrate(L, deg * DEG, s.speed, 0.7, s.period * 1.05);
    near(run.lowest, -s.depth, 1e-6);
    near(run.highest, -s.depth, 1e-6);
    near(run.period, s.period, 1e-5);
    near(run.tension, s.tension, 1e-6);
  }
});

test("a different speed at the same angle does not stay on a cone", () => {
  const s = solveConical(angle(40));
  const run = integrate(1, 40 * DEG, s.speed * 1.2, 0.5, s.period);
  assert.ok(run.highest - run.lowest > 0.05);
});

test("components, resultant and directions", () => {
  for (const deg of [5, 30, 75]) for (const phase of [0, 1, 4]) {
    const s = solveConical(angle(deg, 1.3, 0.8));
    near(s.tension * Math.cos(s.theta), s.mass * GRAVITY);
    near(s.tension * Math.sin(s.theta), s.mass * s.omega ** 2 * s.radius);
    near(s.tension, s.mass * s.omega ** 2 * s.length);
    near(Math.tan(s.theta), s.speed ** 2 / (GRAVITY * s.radius));
    near(s.period, 2 * Math.PI * Math.sqrt(s.depth / GRAVITY));
    const v = vectorsAt(s, phase);
    near(Math.hypot(...v.position), s.length);
    v.net.forEach((x, i) => near(x, s.mass * v.acceleration[i], 1e-9));
    near(v.net[2], 0);
    assert.ok(v.acceleration[0] * v.position[0] + v.acceleration[1] * v.position[1] < 0, "towards the axis");
    assert.ok(v.tension[2] > 0 && v.weight[2] < 0);
    near(v.velocity[0] * v.position[0] + v.velocity[1] * v.position[1], 0);
    assert.ok(v.position[0] * v.velocity[1] - v.position[1] * v.velocity[0] > 0, "counter-clockwise seen from above (+z)");
  }
});

test("velocity is the derivative of position along the phase", () => {
  const s = solveConical(angle(45));
  const dt = 1e-6;
  const a = vectorsAt(s, 1).position, b = vectorsAt(s, 1 + s.omega * dt).position;
  vectorsAt(s, 1).velocity.forEach((x, i) => near((b[i] - a[i]) / dt, x, 1e-5));
});

test("at and below the critical angular speed the bob hangs, and keeps the ω it was given", () => {
  const wc = criticalOmega(1);
  near(wc, 3.131557, 1e-6);
  for (const w of [0, 1, wc, wc * (1 - 1e-6)]) {
    const s = solveConical(omega(w));
    assert.equal(s.kind, "hanging");
    assert.equal(s.omega, w);
    assert.equal(s.radius, 0);
    assert.equal(s.period, null);
    near(s.tension, s.weight);
    assert.ok(Object.values(vectorsAt(s, 1)).flat().every(Number.isFinite));
  }
  const above = solveConical(omega(wc * (1 + 1e-6)));
  assert.equal(above.kind, "conical");
  assert.ok(above.theta > 0 && above.theta < 0.2 * DEG + 1e-3);
  const zero = solveConical(angle(0));
  assert.equal(zero.kind, "hanging");
  assert.equal(zero.omega, null);
});

test("mass changes the forces only; same ω gives the same depth for any length", () => {
  const a = solveConical(angle(35, 1, 0.1)), b = solveConical(angle(35, 1, 2));
  near(a.omega, b.omega); near(a.period, b.period); near(b.tension / a.tension, 20);
  near(solveConical(omega(5, 0.6)).depth, solveConical(omega(5, 1.8)).depth);
});

test("angle round trip and illegal input", () => {
  for (const deg of [5, 30, 60, 80]) near(solveConical(omega(omegaForAngle(1.4, deg * DEG), 1.4)).theta, deg * DEG, 1e-9);
  for (const bad of [angle(-1), angle(81), angle(NaN), omega(-1), omega(omegaMax(1) * 1.01), omega(Infinity), { ...angle(30), length: LENGTH.min / 2 }, { ...angle(30), length: 0 }, { ...angle(30), mass: 0 }, { ...angle(30), mass: 3 }]) {
    assert.notEqual(validateSetup(bad), null);
    assert.throws(() => solveConical(bad), RangeError);
  }
  assert.equal(validateSetup(angle(ANGLE.max / DEG)), null);
});
