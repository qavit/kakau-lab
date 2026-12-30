import assert from "node:assert/strict";
import test from "node:test";
import { UCM_LIMITS, ucmKinematics } from "../lib/science/circularMotion.ts";
import * as m from "../models/circular-motion.ts";
import { decodeUcmShare, encodeUcmShare } from "../models/circular-motion-serialization.ts";
import * as learn from "../models/circular-motion-learning.ts";

const near = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);
const acc = (s) => ucmKinematics(m.setupOf(s), 0).centripetal;

test("doubling R: fixed ω doubles v and a; fixed speed keeps v, halves ω and a", () => {
  const base = { ...m.initialUcmState(), radius: 1, omega: 3 };
  const fw = m.setRadius({ ...base, driveMode: "fixed-omega" }, 2);
  near(fw.omega, 3); near(m.speedOf(fw), 6); near(acc(fw), 2 * acc(base));
  const fs = m.setRadius({ ...base, driveMode: "fixed-speed" }, 2);
  near(m.speedOf(fs), m.speedOf(base)); near(fs.omega, 1.5); near(acc(fs), acc(base) / 2);
});

test("fixed speed keeps the sense of rotation and never pushes |ω| past its limit", () => {
  const cw = { ...m.initialUcmState(), radius: 2, omega: -3, driveMode: "fixed-speed" };
  const smaller = m.setRadius(cw, 1);
  assert.ok(smaller.omega < 0); near(smaller.omega, -6);
  const tight = m.setRadius(smaller, 0.5);
  assert.ok(Math.abs(tight.omega) <= UCM_LIMITS.omega.max + 1e-12);
  assert.ok(tight.radius >= m.minRadius(smaller) - 1e-12);
  near(m.speedOf(tight), m.speedOf(smaller));
});

test("inputs: non-finite values are ignored, ranges clamp, mode switch keeps the motion", () => {
  const s = m.initialUcmState();
  assert.deepEqual(m.setRadius(s, Number.NaN), s);
  assert.deepEqual(m.setOmega(s, Infinity), s);
  assert.equal(m.setOmega(s, 99).omega, UCM_LIMITS.omega.max);
  assert.equal(m.setRadius(s, -3).radius, UCM_LIMITS.radius.min);
  const switched = m.setDriveMode(s, "fixed-speed");
  assert.equal(switched.omega, s.omega); assert.equal(switched.radius, s.radius);
  const faster = m.setSpeed({ ...s, radius: 1 }, 100);
  assert.ok(faster.omega <= UCM_LIMITS.omega.max);
  assert.equal(m.reverseDirection(s).omega, -s.omega);
});

test("clock: advances by rate, pauses at the end, reset returns to t = 0 paused and keeps the setup", () => {
  let s = { ...m.initialUcmState(), playing: true, rate: 2, radius: 3 };
  s = m.advanceClock(s, 1); near(s.time, 2);
  s = m.advanceClock({ ...s, time: m.UCM_TIME_MAX - 0.5 }, 1);
  assert.equal(s.time, m.UCM_TIME_MAX); assert.equal(s.playing, false);
  const r = m.resetExperiment({ ...s, playing: true });
  assert.equal(r.time, 0); assert.equal(r.playing, false); assert.equal(r.radius, 3);
  assert.equal(m.advanceClock({ ...m.initialUcmState(), time: 1 }, 5).time, 1, "paused clock does not move");
  assert.equal(m.setCompare(m.initialUcmState(), { dt: 0 }).dt, m.UCM_DT.min);
});

test("share v1: round trip is exact and opens paused at t = 0; time and rate are not carried", () => {
  const s = { ...m.initialUcmState(), radius: 3.2, omega: -2.5, theta0: 1.1, driveMode: "fixed-speed", time: 7, playing: true, rate: 2, t1: 4, dt: 0.2 };
  const layers = { position: true, velocity: true, acceleration: false, angle: true, trail: false };
  const encoded = encodeUcmShare(s, layers);
  assert.doesNotMatch(encoded, /"time"|playing|rate|prediction|explanation/);
  const back = decodeUcmShare(encoded);
  assert.equal(back.error, null);
  assert.deepEqual([back.state.radius, back.state.omega, back.state.theta0, back.state.driveMode, back.state.t1, back.state.dt], [3.2, -2.5, 1.1, "fixed-speed", 4, 0.2]);
  assert.deepEqual([back.state.time, back.state.playing], [0, false]);
  assert.deepEqual(back.layers, layers);
});

test("share v1 fails closed to the default setup, with a reason", () => {
  const good = JSON.parse(encodeUcmShare(m.initialUcmState(), m.DEFAULT_LAYERS));
  const bad = (patch) => decodeUcmShare(JSON.stringify({ ...good, ...patch }));
  assert.equal(decodeUcmShare(undefined).error, null);
  assert.equal(decodeUcmShare("not json").error, "unreadable");
  assert.equal(decodeUcmShare(["a", "b"]).error, "unreadable");
  assert.equal(decodeUcmShare("x".repeat(1001)).error, "unreadable");
  assert.equal(bad({ v: 2 }).error, "format-version");
  assert.equal(bad({ model: "ucm-analytic-0" }).error, "model-version");
  assert.equal(bad({ setup: { ...good.setup, radius: 0 } }).error, "unreadable");
  assert.equal(bad({ setup: { ...good.setup, omega: 99 } }).error, "unreadable");
  assert.equal(bad({ setup: { ...good.setup, radius: "2" } }).error, "unreadable");
  assert.equal(bad({ drive: "fixed-radius" }).error, "unreadable");
  assert.equal(bad({ layers: { ...good.layers, trail: "yes" } }).error, "unreadable");
  assert.equal(bad({ mode: "guided" }).error, "unreadable");
  const failed = bad({ v: 2 });
  assert.deepEqual([failed.state.radius, failed.state.time, failed.state.playing], [2, 0, false]);
});

test("learning: acceleration and comparison are withheld until the prediction is committed; share is off in a task", () => {
  let s = learn.newSession();
  assert.deepEqual(learn.evidencePolicy(s), { showAcceleration: false, allowComparison: false, allowShare: false });
  s = learn.commitPrediction(s, "away-from-centre");
  assert.equal(s.phase, "observe");
  assert.deepEqual(learn.evidencePolicy(s), { showAcceleration: false, allowComparison: true, allowShare: false });
  assert.equal(learn.canLeaveObserve(s), false);
  assert.equal(learn.toExplain(s).phase, "observe", "cannot skip observation");
  s = learn.observeCompare(s, 1); s = learn.observeCompare(s, 0.05); s = learn.observeCompare(s, 0.5);
  assert.equal(s.smallestDt, 0.05);
  s = learn.toExplain(s); assert.equal(s.phase, "explain");
  assert.equal(learn.chooseExplanation(s, "speed-changes").phase, "explain");
  assert.equal(learn.chooseExplanation(s, "no-acceleration").phase, "explain");
  const done = learn.chooseExplanation(s, "direction-changes");
  assert.equal(done.phase, "complete");
  assert.equal(learn.evidencePolicy(done).showAcceleration, true);
  assert.equal(learn.predictionWasCorrect(done), false);
  assert.equal(learn.backToPredict(done).attempts, 1);
  assert.equal(learn.backToPredict(done).prediction, null);
  assert.deepEqual(learn.evidencePolicy(null), { showAcceleration: true, allowComparison: true, allowShare: true });
});

test("learning state never inherits free-exploration leftovers and carries no learner data", () => {
  const a = learn.activityState();
  assert.equal(a.time, 0); assert.equal(a.playing, false); assert.equal(a.driveMode, "fixed-omega");
  const encoded = encodeUcmShare(a, m.DEFAULT_LAYERS);
  assert.doesNotMatch(encoded, /prediction|explanation|session/);
});

test("velocity view widens to hold the tangent a·Δt, then stops growing and the tangent is clipped and flagged", () => {
  const v = 4; const w = 2; // ωΔt = 0.5 rad → tip ≈ 1.12 v: fits in the base view
  const tip = (dt) => v * Math.sqrt(1 + (w * dt) ** 2);
  const small = m.velocityViewExtent(v, tip(0.25));
  assert.equal(small.grown, false); near(small.extent, v * 1.5);
  const mid = m.velocityViewExtent(v, tip(1.2)); // tip = 2.6 v: needs a wider view
  assert.equal(mid.grown, true); assert.ok(mid.extent >= tip(1.2) * 1.12 - 1e-12);
  const big = m.velocityViewExtent(v, tip(4)); // tip = 8.06 v: capped
  near(big.extent, v * 1.5 * 2.4); assert.ok(big.extent < tip(4));
  // Same on a unit-less speed of 0 (view still defined).
  assert.ok(m.velocityViewExtent(0, 0).extent > 0);
});

test("clipSegment keeps a visible tip untouched and cuts a segment that leaves the box at the box edge", () => {
  const inside = m.clipSegment([10, 10], [90, 40], 0, 100);
  assert.equal(inside.clipped, false); assert.deepEqual(inside.to, [90, 40]);
  const out = m.clipSegment([50, 50], [250, 50], 0, 100);
  assert.equal(out.clipped, true); near(out.to[0], 100); near(out.to[1], 50);
  assert.equal(m.clipSegment([150, 150], [250, 250], 0, 100), null);
  const diag = m.clipSegment([20, 80], [-60, 160], 0, 100);
  assert.equal(diag.clipped, true); near(diag.to[0], 0); near(diag.to[1], 100);
});

test("niceLength picks 1/2/5 × 10ⁿ not above the target", () => {
  for (const [t, e] of [[0.9, 0.5], [1, 1], [1.9, 1], [2, 2], [4.99, 2], [5, 5], [9.9, 5], [13, 10], [0.034, 0.02]]) near(m.niceLength(t), e, 1e-12);
});
