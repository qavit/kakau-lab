import assert from "node:assert/strict";
import test from "node:test";

import { ANGLE, LENGTH, MASS, criticalOmega, solveConical, validateSetup } from "../lib/science/conicalPendulum.ts";
import { DEFAULT_SETUP, createExperiment, rewind, setAngle, setPlaying, step, tick, withSetup, STEPS_PER_PERIOD } from "../models/conical-pendulum.ts";
import { DEFAULT_HELD, RELATIONS, rangeOf, solveFor, valueOf } from "../models/conical-relations.ts";
import { DEFAULT_LAYERS, decodeConicalShare, encodeConicalShare } from "../models/conical-serialization.ts";

const DEG = Math.PI / 180;
const near = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

/** Deterministic pseudo-random numbers, so that a failure can be repeated. */
let seed = 20261229;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const between = (lo, hi) => lo + (hi - lo) * random();
function anySetup() {
  const length = between(LENGTH.min, LENGTH.max), mass = between(MASS.min, MASS.max);
  const pick = random();
  if (pick < 0.1) return { length, mass, drive: { kind: "angle", theta: 0 } };
  if (pick < 0.25) return { length, mass, drive: { kind: "omega", omega: between(0, criticalOmega(length)) } };
  if (pick < 0.55) return { length, mass, drive: { kind: "omega", omega: between(criticalOmega(length), Math.sqrt(9.80665 / (length * Math.cos(ANGLE.max)))) } };
  return { length, mass, drive: { kind: "angle", theta: between(0, ANGLE.max) } };
}

test("every lock solver keeps the held quantity, reaches the asked value and stays valid, over its whole range", () => {
  let solved = 0;
  for (let i = 0; i < 4000; i += 1) {
    const setup = anySetup();
    for (const vars of Object.values(RELATIONS)) for (const held of vars) for (const target of vars) {
      if (held === target) continue;
      const range = rangeOf(setup, held, target);
      if (!range) { assert.equal(solveFor(setup, held, target, 1), setup); continue; }
      assert.ok(range[1] >= range[0] - 1e-12, `${held}/${target}`);
      for (const value of [range[0], between(...range), range[1]]) {
        const next = solveFor(setup, held, target, value);
        const where = JSON.stringify({ setup, held, target, value, next });
        assert.equal(validateSetup(next), null, where);
        const before = valueOf(setup, held), after = valueOf(next, held);
        const hangs = solveConical(next).kind === "hanging";
        // Held quantities never move. ω and T are undefined or unchanged when the result is hanging.
        if (before !== null && !(hangs && (held === "T" || (held === "w" && after === null)))) near(after, before, 1e-6);
        const got = valueOf(next, target);
        if (got !== null && !(hangs && (target === "w" || target === "T"))) assert.ok(Math.abs(got - value) < 1e-6 * Math.max(1, Math.abs(value)), `${got} != ${value} ${where}`);
        solved += 1;
      }
    }
  }
  assert.ok(solved > 30000);
});

test("degrees of freedom: each relation holds exactly one of its three quantities", () => {
  for (const [relation, vars] of Object.entries(RELATIONS)) {
    assert.equal(vars.length, 3);
    assert.ok(vars.includes(DEFAULT_HELD[relation]));
    for (const held of vars) assert.equal(rangeOf(DEFAULT_SETUP, held, held), null);
  }
});

test("setting ω below the critical value hangs honestly and keeps the value", () => {
  const next = solveFor(DEFAULT_SETUP, "L", "w", 1.5);
  assert.deepEqual(next.drive, { kind: "omega", omega: 1.5 });
  assert.equal(solveConical(next).kind, "hanging");
  // A shorter string with that ω still hangs, and still has that ω.
  const shorter = solveFor(next, "w", "L", 0.6);
  assert.equal(solveConical(shorter).kind, "hanging");
  assert.equal(shorter.drive.omega, 1.5);
});

test("time: closed-form phase, the same for any frame rate; hanging never plays", () => {
  const start = setPlaying(createExperiment(), true);
  const run = (fps) => { let e = { ...start, rate: 1 }; for (let i = 0; i < 2 * fps; i += 1) e = tick(e, 1 / fps); return e; };
  near(run(30).phase, run(144).phase, 1e-9);
  near(run(60).time, 2);
  near(tick(start, 100).time, 0.05); // one stalled frame: dt capped, then × rate
  let e = createExperiment();
  for (let i = 0; i < STEPS_PER_PERIOD; i += 1) e = step(e, 1);
  near(Math.min(e.phase, 2 * Math.PI - e.phase), 0, 1e-9);
  near(e.time, solveConical(e.setup).period);
  near(step(step(createExperiment(), 1), -1).time, 0);
  const hanging = withSetup(start, { length: 1, mass: 0.5, drive: { kind: "omega", omega: 1 } });
  assert.equal(hanging.playing, false);
  assert.equal(setPlaying(hanging, true).playing, false);
  assert.equal(step(hanging, 1).time, hanging.time);
  assert.deepEqual(rewind(run(60)).phase, 0);
});

test("dragging clamps the angle and refused setups change nothing", () => {
  assert.equal(setAngle(createExperiment(), 2).setup.drive.theta, ANGLE.max);
  assert.equal(setAngle(createExperiment(), -1).setup.drive.theta, 0);
  const e = createExperiment();
  assert.equal(withSetup(e, { ...e.setup, mass: NaN }), e);
});

test("share round trip and fail-closed decoding", () => {
  for (const drive of [{ kind: "angle", theta: 40 * DEG }, { kind: "omega", omega: 1.25 }]) {
    const share = { setup: { length: 1.2, mass: 0.8, drive }, layers: DEFAULT_LAYERS, mode: "concepts", concept: "forces" };
    assert.deepEqual(decodeConicalShare(encodeConicalShare(share)), share);
  }
  const good = { v: 1, model: "conical-analytic-1", setup: { length: 1, mass: 1, drive: { kind: "angle", theta: 0.5 } }, layers: [], mode: "explore", concept: "geometry" };
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  assert.ok(decodeConicalShare(enc(good)));
  for (const bad of [
    { ...good, v: 2 }, { ...good, model: "conical-analytic-0" }, { ...good, setup: null }, { ...good, mode: "quiz" }, { ...good, layers: ["nope"] },
    { ...good, setup: { ...good.setup, length: 9 } }, { ...good, setup: { ...good.setup, drive: { kind: "torque", value: 1 } } },
    { ...good, setup: { ...good.setup, mass: "1" } },
  ]) assert.equal(decodeConicalShare(enc(bad)), null);
  for (const text of ["", "!!!", "abc", "A".repeat(1001)]) assert.equal(decodeConicalShare(text), null);
});
