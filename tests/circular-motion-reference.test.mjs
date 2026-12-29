import assert from "node:assert/strict";
import test from "node:test";
import { compareInstants, ucmKinematics, ucmPeriod } from "../lib/science/circularMotion.ts";
import { DEFAULT_LAYERS, initialUcmState, setDriveMode, setRadius } from "../models/circular-motion.ts";
import { decodeUcmShare, encodeUcmShare } from "../models/circular-motion-serialization.ts";

/*
 * Independent reference: only the position r(t) = R(cos, sin) is written here. Velocity and acceleration come from
 * numerical derivatives of it and Δv from numerical integration of that acceleration, so none of these checks
 * compares a formula of the implementation with itself.
 */
const position = ({ radius, omega, theta0 }, t) => [radius * Math.cos(theta0 + omega * t), radius * Math.sin(theta0 + omega * t)];
const h = 1e-4;
const velocity = (s, t) => [0, 1].map((i) => (position(s, t + h)[i] - position(s, t - h)[i]) / (2 * h));
const acceleration = (s, t) => [0, 1].map((i) => (position(s, t + h)[i] - 2 * position(s, t)[i] + position(s, t - h)[i]) / (h * h));
const integral = (s, t1, dt, n = 400) => {
  const step = dt / n; const sum = [0, 0];
  for (let k = 0; k <= n; k++) {
    const w = k === 0 || k === n ? 1 : k % 2 ? 4 : 2; const a = acceleration(s, t1 + k * step);
    sum[0] += w * a[0]; sum[1] += w * a[1];
  }
  return sum.map((x) => (x * step) / 3);
};
const near = (got, want, tol, label) => assert.ok(Math.hypot(got[0] - want[0], got[1] - want[1]) <= tol, `${label}: ${got} vs ${want}`);
const setups = [-6, -2.3, -0.4, 0.7, 2, 6].flatMap((omega) => [0.5, 2, 4].map((radius) => ({ radius, omega, theta0: 0.6 })));

test("reference: v and a match numerical derivatives of position; a points to the centre; the sense follows the sign of ω", () => {
  for (const s of setups) for (const t of [0, 0.37, 5.2]) {
    const k = ucmKinematics(s, t);
    near(k.velocity, velocity(s, t), 1e-5, "v");
    near(k.acceleration, acceleration(s, t), 1e-4, "a");
    assert.ok(k.position[0] * k.acceleration[0] + k.position[1] * k.acceleration[1] < 0);
    assert.equal(Math.sign(k.position[0] * k.velocity[1] - k.position[1] * k.velocity[0]), Math.sign(s.omega));
  }
});

test("reference: finite Δv equals the integral of acceleration for Δt below, at half, at and beyond a period", () => {
  for (const s of setups) {
    const T = (2 * Math.PI) / Math.abs(s.omega);
    assert.ok(Math.abs(ucmPeriod(s) - T) < 1e-12);
    for (const dt of [T / 8, T / 2, T, 1.3 * T, 2.6 * T]) {
      const c = compareInstants(s, 0.4, dt);
      const dv = integral(s, 0.4, dt);
      near(c.dv, dv, 2e-3, `dv Δt/T=${dt / T}`);
      near(c.averageAcceleration, dv.map((x) => x / dt), 2e-3, "average");
      if (Math.abs(dt - T / 2) < 1e-12) near(c.dv, velocity(s, 0.4).map((x) => -2 * x), 1e-5, "half period");
      if (Math.abs(dt - T) < 1e-12) {
        assert.equal(c.velocitiesCoincide, true);
        assert.equal(c.directionErrorRad, null);
      }
    }
  }
});

test("reference: the average acceleration converges to the numerical a(t₁), first order in Δt", () => {
  const s = { radius: 2, omega: -2.3, theta0: 0.6 };
  const a = acceleration(s, 0.4);
  const error = (dt) => { const c = compareInstants(s, 0.4, dt); return Math.hypot(c.averageAcceleration[0] - a[0], c.averageAcceleration[1] - a[1]); };
  const [e1, e2, e3] = [0.1, 0.05, 0.025].map(error);
  assert.ok(e1 / e2 > 1.9 && e1 / e2 < 2.1 && e2 / e3 > 1.9 && e2 / e3 < 2.1, `${e1} ${e2} ${e3}`);
});

test("reference: doubling R doubles a at fixed ω and halves it at fixed speed (numerical a)", () => {
  const size = (s) => Math.hypot(...acceleration(s, 0));
  const base = { ...initialUcmState(), radius: 2, omega: -2 };
  assert.ok(Math.abs(size(setRadius(base, 4)) / size(base) - 2) < 1e-4);
  assert.ok(Math.abs(size(setRadius(setDriveMode(base, "fixed-speed"), 4)) / size(base) - 0.5) < 1e-4);
});

test("share: a starting angle many turns away still encodes, and restores the same position", () => {
  for (const theta0 of [-183.2, -7.5, 0.3, 40]) {
    const state = { ...initialUcmState(), theta0 };
    const back = decodeUcmShare(encodeUcmShare(state, DEFAULT_LAYERS));
    assert.equal(back.error, null);
    near(position(back.state, 0), position(state, 0), 1e-9, "position");
  }
});
