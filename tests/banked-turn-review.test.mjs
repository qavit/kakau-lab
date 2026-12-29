// Regression tests for the findings of the review of the first banked-turn build.
import assert from "node:assert/strict";
import test from "node:test";
import { designSubstitution, frictionDirection, isZeroForce, kN, situation } from "../components/banked-turn/text.ts";
import { DEFAULT_SETUP, designed, evaluate, initialSetups, relationRange, relationSolve, triple, withSetup } from "../models/banked-turn.ts";
import { HALF_WIDTH, drawnRadius, fitSpan, overviewSpan } from "../models/banked-turn-geometry.ts";

const zh = (a) => a;
const en = (_, b) => b;

test("with v₀ held, the bank angle and the radius both have a range", () => {
  const at = triple("design", DEFAULT_SETUP);
  const theta = relationRange("design", at, "y", "w");
  assert.ok(theta, "θ slider must not be disabled");
  assert.ok(Math.abs(theta[0] - 5.54) < 0.05 && theta[1] === 45, `${theta}`);
  const r = relationRange("design", at, "y", "u");
  assert.ok(r[0] < r[1] && r[0] >= 20 && r[1] <= 300, `${r}`);
  for (const target of theta) {
    const next = { ...DEFAULT_SETUP, ...relationSolve("design", DEFAULT_SETUP, "y", "w", target) };
    assert.ok(Math.abs(triple("design", next).y - at.y) < 1e-9);
  }
});

test("the whole road fits every overview camera at every radius, wide or narrow stage", () => {
  for (const r of [20, 80, 300]) for (const aspect of [0.6, 1, 1.6]) for (const view of ["oblique", "top", "side"]) {
    const span = overviewSpan(view, r, aspect, 4.2);
    const halfHeight = span / Math.min(1, aspect);
    assert.ok(halfHeight * aspect >= drawnRadius(r) + HALF_WIDTH, `${view} r=${r} a=${aspect} width`);
    if (view === "top") assert.ok(halfHeight >= drawnRadius(r) + HALF_WIDTH, `${view} r=${r} a=${aspect} height`);
  }
  assert.equal(fitSpan(4, 2, 2), 2);
  assert.equal(fitSpan(2, 4, 0.5), 2);
});

test("a shared design-speed link opens at the design speed", () => {
  const setups = initialSetups({ mode: "concepts", tab: "design", setup: { ...DEFAULT_SETUP, v: 30 } });
  assert.equal(evaluate(setups.concepts).kind, "design");
  assert.equal(initialSetups({ mode: "explore", tab: "design", setup: { ...DEFAULT_SETUP, v: 30 } }).explore.v, 30);
  assert.equal(initialSetups(null).concepts, DEFAULT_SETUP);
});

test("an icy road can be driven at its design speed with the stepped speed control", () => {
  const icy = withSetup({ ...DEFAULT_SETUP, mu: 0 }, { v: 16.9 });
  assert.equal(evaluate(icy).kind, "design");
  assert.equal(evaluate(withSetup(icy, { v: 17 })).kind, "slides-out");
  assert.equal(evaluate(withSetup(icy, { v: 16.8 })).kind, "slides-down");
  // a change that also moves the road is not snapped, so a lock is never broken
  assert.equal(withSetup(icy, { r: 80, v: 16.9 }).v, 16.9);
});

test("a force that decides the verdict is never printed as zero", () => {
  const state = evaluate({ ...DEFAULT_SETUP, mu: 0, v: 16.9 });
  assert.equal(state.feasible, false);
  assert.equal(kN(state.friction), "<0.01 kN");
  assert.notEqual(frictionDirection(state, 20, en), "zero");
  const exact = evaluate(designed({ ...DEFAULT_SETUP, mu: 0 }));
  assert.equal(kN(exact.friction), "0.00 kN");
  assert.ok(isZeroForce(exact.friction, exact.weight));
});

test("a parked car that slides is not called a failed circle", () => {
  const state = evaluate({ ...DEFAULT_SETUP, v: 0, theta: 30, mu: 0.1 });
  assert.equal(state.kind, "slides-down");
  assert.match(situation(state, 30, en), /parked car .* inside/);
  assert.doesNotMatch(situation(state, 30, en), /circle cannot be maintained/);
  assert.match(situation(state, 30, zh), /停著的車.*內側/);
});

test("a flat road has no slope in the wording", () => {
  const state = evaluate({ ...DEFAULT_SETUP, theta: 0, v: 40 });
  assert.equal(state.feasible, false);
  for (const tr of [zh, en]) assert.doesNotMatch(situation(state, 0, tr), /slope|沿坡/);
  assert.match(situation(state, 0, en), /slide outwards/);
  assert.equal(frictionDirection(state, 0, en), "to the centre");
});

test("the design-speed substitution is true as printed", () => {
  const v0 = evaluate(designed({ ...DEFAULT_SETUP, r: 300, theta: 45 })).designSpeed;
  assert.equal(designSubstitution(v0, 300, 45), "= √(300 × 9.80665 × tan 45.0°)");
  assert.equal(v0.toFixed(2), Math.sqrt(300 * 9.80665 * Math.tan(Math.PI / 4)).toFixed(2));
  // an unrounded locked angle: the printed inputs no longer give the printed result
  assert.match(designSubstitution(16.9, 80, 25), /^≈/);
});
