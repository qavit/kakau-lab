import assert from "node:assert/strict";
import test from "node:test";
import {
  AMPLITUDE_MAX, amplitude, angularFrequency, limitReleaseVelocity, period, phaseConstant, retune, stateAfter, zeroCrossings,
} from "../lib/science/springOscillator.ts";

const near = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const sys = { m: 0.4, k: 12 };

test("SP-01 reference values", () => {
  near(angularFrequency(sys), 5.477226, 1e-6);
  near(period(sys), 1.147147, 1e-6);
});

test("SP-02 a full period returns the state and conserves energy", () => {
  for (const from of [{ x: 0.1, v: 0 }, { x: -0.05, v: 0.4 }, { x: 0, v: -0.9 }]) {
    const end = stateAfter(sys, from, period(sys));
    near(end.x, from.x, 1e-12); near(end.v, from.v, 1e-11);
    const e0 = 0.5 * sys.m * from.v ** 2 + 0.5 * sys.k * from.x ** 2;
    for (let i = 0; i <= 200; i += 1) {
      const s = stateAfter(sys, from, (i / 200) * 3 * period(sys));
      near((s.kinetic + s.potential) / e0, 1, 1e-12);
      near(s.a, -(sys.k / sys.m) * s.x); near(s.force, -sys.k * s.x);
    }
  }
});

test("SP-03 and SP-04 period ignores amplitude and scales with sqrt(m/k)", () => {
  const small = zeroCrossings(sys, { x: 0.02, v: 0 }, 0, 5);
  const big = zeroCrossings(sys, { x: 0.2, v: 0 }, 0, 5);
  small.forEach((t, i) => near(t, big[i], 1e-12));
  near(period({ m: 1.6, k: 12 }) / period(sys), 2);
});

test("SP-05 retune keeps position and amplitude", () => {
  const from = { x: 0.1, v: 0.4 };
  const to = { m: 0.4, k: 40 };
  const next = retune(sys, to, from);
  near(next.x, from.x); near(amplitude(to, next), amplitude(sys, from)); assert.ok(next.v > 0);
});

test("SP-06 a release beyond the amplitude limit is slowed, not moved", () => {
  const { v, limited } = limitReleaseVelocity(sys, 0.1, 99);
  assert.equal(limited, true);
  near(amplitude(sys, { x: 0.1, v }), AMPLITUDE_MAX);
  assert.deepEqual(limitReleaseVelocity(sys, 0.1, 0.2), { v: 0.2, limited: false });
});

test("SP-14 zero crossings match the closed form and are empty at rest", () => {
  for (const from of [{ x: 0.16, v: 0 }, { x: -0.06, v: 0 }, { x: 0.05, v: 0.5 }, { x: 0, v: 0.3 }]) {
    const times = zeroCrossings(sys, from, 0, 4);
    assert.ok(times.length >= 6);
    for (const t of times) near(stateAfter(sys, from, t).x, 0, 1e-9);
    times.slice(1).forEach((t, i) => near(t - times[i], period(sys) / 2, 1e-9));
  }
  assert.deepEqual(zeroCrossings(sys, { x: 0, v: 0 }, 0, 4), []);
  assert.equal(phaseConstant(sys, { x: 0, v: 0 }), null);
  near(phaseConstant(sys, { x: -0.1, v: 0 }), Math.PI);
});
