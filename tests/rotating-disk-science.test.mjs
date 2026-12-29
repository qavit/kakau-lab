import assert from "node:assert/strict";
import test from "node:test";
import { DISK, criticalOmega, criticalRadius, frictionCheck, kinematics, motorStep, stepPuck } from "../lib/science/rotatingDisk.ts";

const g = DISK.g;
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} ${a} vs ${b}`);
const puck = (o) => ({ state: "stuck", mu: 0.4, m: 0.2, r: 0.3, phi: 0, x: 0, y: 0, vx: 0, vy: 0, ...o });

test("reference values: critical speed, radius, and actual friction below the maximum", () => {
  close(criticalOmega(0.5, 0.2), 4.951427, 1e-5);
  close(criticalRadius(0.5, 4), 0.306458, 1e-5);
  const k = kinematics(puck({ r: 0.2, m: 0.1, mu: 0.5 }), { theta: 0, omega: 3, alpha: 0 }, 0.8);
  close(Math.hypot(...k.friction), 0.18, 1e-12);
  assert.ok(k.friction[0] < 0, "points to the axle");
  close(k.vx * k.ax + k.vy * k.ay, 0, 1e-12, "velocity ⟂ acceleration");
  assert.ok(k.vy > 0, "counter-clockwise positive");
});

test("states either side of the limit, zero cases, and no critical value at r = 0", () => {
  const w = criticalOmega(0.5, 0.2);
  assert.equal(frictionCheck(0.2, 0.5, w * (1 - 1e-6), 0).kind, "stick");
  assert.equal(frictionCheck(0.2, 0.5, w, 0).kind, "critical");
  assert.equal(frictionCheck(0.2, 0.5, w * (1 + 1e-6), 0).kind, "slip");
  assert.equal(frictionCheck(0, 0.5, 8, 6).kind, "stick");
  assert.equal(frictionCheck(0.3, 0, 0, 0).kind, "stick");
  assert.equal(criticalOmega(0.5, 0), null);
  assert.equal(criticalRadius(0.5, 0, 0), null);
});

test("the tangential term alone can start slipping, and lowers the critical speed", () => {
  assert.equal(frictionCheck(0.45, 0.05, 0, 0).kind, "stick");
  assert.equal(frictionCheck(0.45, 0.05, 0, 1.2).kind, "slip");
  assert.ok(criticalOmega(0.4, 0.3, 6) < criticalOmega(0.4, 0.3, 0));
  const k = kinematics(puck({}), { theta: 0, omega: 2, alpha: 3 }, 0.8);
  close(Math.hypot(...k.friction), 0.2 * 0.3 * Math.hypot(4, 3), 1e-12);
});

test("motor acceleration is bounded and lands on the target", () => {
  let w = 0;
  for (let i = 0; i < 3000; i += 1) {
    const s = motorStep(w, 2, 1.2);
    assert.ok(Math.abs(s.alpha) <= 1.2 + 1e-9);
    w = s.omega;
  }
  assert.equal(w, 2);
});

/* ---- Independent check: the same motion written in the rotating frame, with centrifugal, Coriolis and Euler terms,
 * integrated by RK4 at a tenth of the step. It shares no code with lib/science. ω(t) is piecewise linear. ---- */
function profile(w0, target, amax) {
  const T = Math.abs(target - w0) / amax;
  const a = Math.sign(target - w0) * amax;
  return {
    w: (t) => (t < T ? w0 + a * t : target),
    a: (t) => (t < T ? a : 0),
    theta: (t) => (t < T ? w0 * t + (a * t * t) / 2 : w0 * T + (a * T * T) / 2 + target * (t - T)),
  };
}
function rotatingFrame(s, t, motion, ak, h) {
  const f = ([x, y, u, v], time) => {
    const w = motion.w(time), al = motion.a(time);
    const speed = Math.hypot(u, v);
    let fx, fy;
    if (speed > 1e-9) { fx = (-ak * u) / speed; fy = (-ak * v) / speed; }
    else {
      const nx = w * w * x + al * y, ny = w * w * y - al * x, n = Math.hypot(nx, ny) || 1;
      fx = (-ak * nx) / n; fy = (-ak * ny) / n;
    }
    return [u, v, fx + w * w * x + 2 * w * v + al * y, fy + w * w * y - 2 * w * u - al * x];
  };
  const add = (p, q, k) => p.map((value, i) => value + k * q[i]);
  const k1 = f(s, t), k2 = f(add(s, k1, h / 2), t + h / 2), k3 = f(add(s, k2, h / 2), t + h / 2), k4 = f(add(s, k3, h), t + h);
  return s.map((value, i) => value + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}

/** Both integrators from the onset of slipping until leaving, stopping (relative), or 2 s later. */
function compare({ r, mu, w0, target, amax, kappa = 0.8 }) {
  const motion = profile(w0, target, amax);
  const ak = kappa * mu * g;
  let p = puck({ r, mu });
  let w = w0, theta = 0, step = 0;
  while (p.state === "stuck" && step < 20000) {
    const m = motorStep(w, target, amax);
    p = stepPuck(p, { theta, omega: w, alpha: m.alpha }, kappa);
    theta += ((w + m.omega) / 2) * DISK.dt;
    w = m.omega;
    step += 1;
  }
  assert.equal(p.state === "stuck", false, "it must slip");
  const onset = (step - 1) * DISK.dt;
  // the reference starts at rest on the disk at the onset time
  let ref = [r, 0, 0, 0];
  let t = onset, worst = 0, moved = false;
  // bring the reference up to the integrator's time (one step ahead of onset)
  for (;;) {
    while (t < step * DISK.dt - 1e-12) { ref = rotatingFrame(ref, t, motion, ak, DISK.dt / 10); t += DISK.dt / 10; }
    const th = motion.theta(t);
    const px = p.x * Math.cos(th) + p.y * Math.sin(th), py = -p.x * Math.sin(th) + p.y * Math.cos(th);
    worst = Math.max(worst, Math.hypot(px - ref[0], py - ref[1]));
    const speed = Math.hypot(ref[2], ref[3]);
    if (speed > 0.02) moved = true;
    if (p.state !== "slide" || (moved && speed < 0.01) || Math.hypot(ref[0], ref[1]) > DISK.radius || t > onset + 2) break;
    const m = motorStep(w, target, amax);
    p = stepPuck(p, { theta, omega: w, alpha: m.alpha }, kappa);
    theta += ((w + m.omega) / 2) * DISK.dt;
    w = m.omega;
    step += 1;
  }
  return { onset, worst, duration: t - onset };
}

test("α ≠ 0: ground-frame stepping agrees with a rotating-frame RK4 (spin-up, strong spin-up, braking, reversal)", () => {
  const cases = [
    { r: 0.3, mu: 0.4, w0: 0, target: 8, amax: 1.2 },
    { r: 0.1, mu: 0.15, w0: 0, target: -8, amax: 6 },
    { r: 0.45, mu: 0.2, w0: 0, target: 8, amax: 6 }, // tangential term dominates at onset
    { r: 0.45, mu: 0.05, w0: 0, target: 3, amax: 1.2 }, // slips at once from the tangential term
    { r: 0.3, mu: 0.4, w0: 3.5, target: 0, amax: 6 }, // hard braking
    { r: 0.35, mu: 0.4, w0: 3, target: -6, amax: 4 }, // reversal
    { r: 0.25, mu: 0.8, w0: 0, target: 8, amax: 3, kappa: 0.5 },
  ];
  for (const c of cases) {
    const out = compare(c);
    assert.ok(out.duration > 0.05, `ran ${JSON.stringify(c)} ${out.duration}`);
    assert.ok(out.worst < 0.002, `frames disagree ${JSON.stringify(c)} by ${out.worst} m`);
  }
});

test("onset time in a uniform spin-up matches the closed form including the tangential term", () => {
  const r = 0.3, mu = 0.4, a = 2;
  const expected = ((mu * g / r) ** 2 - a * a) ** 0.25 / a;
  close(compare({ r, mu, w0: 0, target: 8, amax: a }).onset, expected, 0.002);
});

test("onset asymptote, kinetic magnitude, and a resting-disk slide to v²/(2 μk g)", () => {
  const w = 5, r0 = 0.3, mu = 0.4, ak = 0.8 * mu * g;
  let p = puck({ r: r0, mu }), th = 0;
  for (let i = 0; i < 50; i += 1) { p = stepPuck(p, { theta: th, omega: w, alpha: 0 }, 0.8); th += w * DISK.dt; }
  const k = kinematics(p, { theta: th, omega: w, alpha: 0 }, 0.8);
  close(Math.hypot(k.ax, k.ay), ak, 1e-12);
  assert.ok(k.ax * k.relx + k.ay * k.rely < 0, "opposes the relative velocity");
  close(k.r - r0, 0.5 * (w * w * r0 - ak) * 0.05 ** 2, 0.05 * 0.5 * (w * w * r0 - ak) * 0.05 ** 2);
  let s = puck({ state: "slide", x: 0, y: 0, vx: 1, mu });
  for (let i = 0; i < 2000 && s.state === "slide"; i += 1) s = stepPuck(s, { theta: 0, omega: 0, alpha: 0 }, 0.8);
  assert.equal(s.state, "stuck");
  close(s.r, 1 / (2 * ak), 0.001);
});

test("κ = 0 gives straight uniform motion in the ground frame; no free-motion friction when held or gone", () => {
  let p = puck({ r: 0.2, mu: 0.05 }), th = 0;
  for (let i = 0; i < 300; i += 1) { p = stepPuck(p, { theta: th, omega: 3, alpha: 0 }, 0); th += 0.003; }
  close(p.x, 0.2, 1e-9);
  close(p.vy, 0.6, 1e-9);
  assert.equal(kinematics(puck({ state: "held" }), { theta: 0, omega: 3, alpha: 1 }, 0.8).friction, null);
  assert.equal(kinematics(puck({ state: "gone" }), { theta: 0, omega: 3, alpha: 1 }, 0.8).friction, null);
});

test("near-critical spin-up leaves the disk at both step sizes (no false re-stick)", () => {
  for (const [r, mu, fraction] of [[0.3, 0.4, 0.999], [0.2, 0.15, 0.995], [0.25, 0.4, 0.999]]) {
    const target = fraction * Math.sqrt((mu * g) / r);
    for (const dt of [0.001, 0.0001]) {
      let p = puck({ r, mu }), th = 0, w = 0;
      for (let t = 0; t < 12 && p.state !== "gone"; t += dt) {
        const m = motorStep(w, target, 1.2, dt);
        p = stepPuck(p, { theta: th, omega: w, alpha: m.alpha }, 0.8, dt);
        th += ((w + m.omega) / 2) * dt;
        w = m.omega;
      }
      assert.equal(p.state, "gone", `${r} ${mu} ${dt}`);
    }
  }
});
