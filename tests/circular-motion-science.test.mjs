import assert from "node:assert/strict";
import test from "node:test";
import { UCM_LIMITS, compareInstants, dtForT2Angle, magnitude, omegaForSpeed, ucmKinematics, ucmPeriod, validateUcmSetup } from "../lib/science/circularMotion.ts";

const close = (actual, expected, tolerance = 1e-9, message = "") =>
  assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)), `${message} ${actual} vs ${expected}`);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const radii = [0.5, 1, 3.7, 40];
const omegas = [-6, -0.3, 0.001, 0.5, 2 * Math.PI, 40];
const times = [0, 0.37, 2.9, 25];

test("v = |ω|R, a = ω²R = v²/R, a = −ω²r for every sampled state", () => {
  for (const radius of radii) for (const omega of omegas) for (const theta0 of [0, 1, -2.5]) for (const t of times) {
    const k = ucmKinematics({ radius, omega, theta0 }, t);
    close(magnitude(k.velocity), Math.abs(omega) * radius, 1e-12, "|v|");
    close(magnitude(k.acceleration), omega * omega * radius, 1e-12, "|a|");
    close(k.centripetal, k.speed ** 2 / radius, 1e-12, "a=v²/R");
    close(k.acceleration[0], -omega * omega * k.position[0], 1e-12);
    close(k.acceleration[1], -omega * omega * k.position[1], 1e-12);
  }
});

test("r ⟂ v and v ⟂ a (speed constant, direction changing)", () => {
  for (const radius of radii) for (const omega of omegas) for (const t of times) {
    const k = ucmKinematics({ radius, omega, theta0: 0.4 }, t);
    const scale = Math.max(1, radius * radius * Math.abs(omega) ** 3);
    assert.ok(Math.abs(dot(k.position, k.velocity)) < 1e-9 * scale);
    assert.ok(Math.abs(dot(k.velocity, k.acceleration)) < 1e-9 * scale);
  }
});

test("period: state repeats after T, none when ω = 0, sign of ω sets the sense of rotation", () => {
  const setup = { radius: 2, omega: 3, theta0: 0.4 };
  const T = ucmPeriod(setup);
  close(T, (2 * Math.PI) / 3);
  const a = ucmKinematics(setup, 0.6);
  const b = ucmKinematics(setup, 0.6 + T);
  close(a.position[0], b.position[0], 1e-9);
  close(a.velocity[1], b.velocity[1], 1e-9);
  assert.equal(ucmPeriod({ radius: 2, omega: 0, theta0: 0 }), null);
  const ccw = ucmKinematics({ radius: 1, omega: 1, theta0: 0 }, 0);
  const cw = ucmKinematics({ radius: 1, omega: -1, theta0: 0 }, 0);
  assert.equal(ccw.velocity[1] > 0, true);
  assert.equal(cw.velocity[1] < 0, true);
  const still = ucmKinematics({ radius: 1, omega: 0, theta0: 0 }, 5);
  assert.deepEqual([still.speed, still.centripetal], [0, 0]);
});

test("velocity difference: |Δv| = 2v·sin(|Δθ|/2) and Δv/Δt points along a at the midpoint", () => {
  const setup = { radius: 2, omega: 3, theta0: 0.4 };
  for (const dt of [1, 0.5, 0.25, 0.1, 0.01, -0.3, 0.9]) {
    const c = compareInstants(setup, 0.5, dt);
    close(magnitude(c.dv), 2 * 2 * 3 * Math.abs(Math.sin((3 * dt) / 2)), 1e-12, `dt=${dt}`);
    const cross = c.averageAcceleration[0] * c.accelerationAtMidpoint[1] - c.averageAcceleration[1] * c.accelerationAtMidpoint[0];
    assert.ok(Math.abs(cross) < 1e-9 * magnitude(c.averageAcceleration) * magnitude(c.accelerationAtMidpoint), "parallel to a(mid)");
    assert.ok(dot(c.averageAcceleration, c.accelerationAtMidpoint) > 0, "same sense as a(mid)");
  }
});

test("difference quotient converges to a(t1) to first order; direction error is |ω·Δt|/2", () => {
  const setup = { radius: 2, omega: 3, theta0: 0.4 };
  let previous = Infinity;
  for (const dt of [1, 0.5, 0.25, 0.1, 0.01, 0.001]) {
    const c = compareInstants(setup, 0.5, dt);
    const error = magnitude([c.averageAcceleration[0] - c.accelerationAtT1[0], c.averageAcceleration[1] - c.accelerationAtT1[1]]) / magnitude(c.accelerationAtT1);
    assert.ok(error < previous, `monotone at dt=${dt}`);
    previous = error;
    close(c.directionErrorRad, Math.abs(3 * dt) / 2, 1e-9, `direction error dt=${dt}`);
    if (dt <= 0.01) close(error, (3 * dt) / 2, 0.02, "first-order error ≈ ω·Δt/2");
  }
  assert.ok(previous < 2e-3);
});

test("degenerate intervals: Δt = 0, Δt = T (Δv = 0 although a ≠ 0), Δt = T/2 (Δv = −2v), ω = 0", () => {
  const setup = { radius: 2, omega: 3, theta0: 0.4 };
  const zero = compareInstants(setup, 1, 0);
  assert.equal(zero.magnitudeRatio, null);
  assert.equal(zero.directionErrorRad, null);
  const T = ucmPeriod(setup);
  const full = compareInstants(setup, 1, T);
  assert.equal(full.velocitiesCoincide, true);
  assert.equal(full.fullTurnOrMore, true);
  const half = compareInstants(setup, 1, T / 2);
  close(magnitude(half.dv), 2 * 6, 1e-9);
  close(half.v2[0], -half.v1[0], 1e-9);
  const still = compareInstants({ radius: 2, omega: 0, theta0: 0 }, 1, 0.5);
  assert.equal(still.velocitiesCoincide, false);
  assert.equal(still.magnitudeRatio, null);
  assert.equal(still.directionErrorRad, null);
});

test("direction gap beyond one turn: |Δθ|/2 only holds below 2π; Δv/Δt = sinc(Δθ/2)·a(mid) flips sense when sinc < 0", () => {
  const fold = (x) => { const r = Math.abs(x) % (2 * Math.PI); return r > Math.PI ? 2 * Math.PI - r : r; };
  for (const omega of [3, -3]) for (const dtOverT of [0.3, 0.9, 1.2, 1.7, 2.3, 2.9, -1.2, -2.3]) {
    const setup = { radius: 2, omega, theta0: 0.4 };
    const dt = dtOverT * ucmPeriod(setup);
    const c = compareInstants(setup, 0.5, dt);
    const half = (omega * dt) / 2;
    const sinc = Math.sin(half) / half;
    // Δv/Δt = sinc(Δθ/2)·a(mid): same sense as a(mid) iff sinc > 0.
    assert.equal(dot(c.averageAcceleration, c.accelerationAtMidpoint) > 0, sinc > 0, `sense at Δt/T=${dtOverT}`);
    close(c.directionErrorRad, fold(Math.abs(half) + (sinc < 0 ? Math.PI : 0)), 1e-9, `gap at Δt/T=${dtOverT}`);
    if (Math.abs(c.turnAngle) < 2 * Math.PI) close(c.directionErrorRad, Math.abs(c.turnAngle) / 2, 1e-9, "simple |Δθ|/2 below one turn");
    else assert.equal(c.fullTurnOrMore, true);
  }
});

test("fixed-speed helper keeps the sense of rotation; limits and validation", () => {
  close(omegaForSpeed(6, 2, 1), 3);
  close(omegaForSpeed(6, 2, -1), -3);
  assert.equal(validateUcmSetup({ radius: 1, omega: 1, theta0: 0 }), null);
  assert.equal(validateUcmSetup({ radius: 0, omega: 1, theta0: 0 }), "radius");
  assert.equal(validateUcmSetup({ radius: -1, omega: 1, theta0: 0 }), "radius");
  assert.equal(validateUcmSetup({ radius: Number.NaN, omega: 1, theta0: 0 }), "not-finite");
  assert.equal(validateUcmSetup({ radius: 1, omega: Infinity, theta0: 0 }), "not-finite");
  assert.ok(UCM_LIMITS.speed.max / UCM_LIMITS.radius.min >= UCM_LIMITS.omega.max, "speed range at the smallest radius reaches the ω limit");
});

test("Δv = 0 (Δt = kT): Δv/Δt is the zero vector and no direction gap is defined, for both senses and any t₁", () => {
  for (const omega of [3, -3, 0.7]) for (const t1 of [0, 0.5, 4.123]) for (const k of [1, 2, 3, -1]) {
    const setup = { radius: 2, omega, theta0: 0.9 };
    const c = compareInstants(setup, t1, k * ucmPeriod(setup));
    assert.equal(c.velocitiesCoincide, true, `ω=${omega} t1=${t1} k=${k}`);
    assert.equal(c.directionErrorRad, null, "no direction when Δv = 0");
    assert.ok(magnitude(c.averageAcceleration) < 1e-9, "Δv/Δt ≈ 0");
    assert.equal(c.fullTurnOrMore, true);
  }
});

test("dtForT2Angle: pressing the t₂ handle keeps Δt (even past one turn); a drag stays continuous; ω = 0 gives null", () => {
  const setup = { radius: 2, omega: 2, theta0: 0.3 };
  const T = ucmPeriod(setup);
  const phiOf = (t1, dt) => setup.theta0 + setup.omega * (t1 + dt);
  for (const dt of [0.4, 1, 4, 2.5 * T, 9.9]) {
    const got = dtForT2Angle(setup, 0.5, phiOf(0.5, dt), dt);
    close(got, dt, 1e-9, `press at Δt=${dt}`);
  }
  // Dragging a small step moves Δt by that step, not by a full turn.
  const step = 0.1;
  close(dtForT2Angle(setup, 0.5, phiOf(0.5, 4) + step, 4), 4 + step / 2, 1e-9);
  // Dragging across the old wrap point keeps going instead of snapping back below T.
  let dt = 0.9 * T;
  for (let i = 0; i < 40; i++) dt = dtForT2Angle(setup, 0.5, phiOf(0.5, dt) + 0.2, dt);
  assert.ok(dt > T, `continuous drag passed one period: ${dt}`);
  // Clockwise rotation.
  const cw = { radius: 2, omega: -3, theta0: 1 };
  close(dtForT2Angle(cw, 1, cw.theta0 + cw.omega * (1 + 3) , 3.4), 3, 1e-9);
  assert.equal(dtForT2Angle({ radius: 2, omega: 0, theta0: 0 }, 0, 1, 1), null);
});
