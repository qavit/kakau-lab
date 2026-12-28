import assert from "node:assert/strict";
import test from "node:test";
import { amplitude, stateAfter } from "../lib/science/springOscillator.ts";
import {
  HISTORY, advance, amplitudeNow, clearTrace, createExperiment, drag, flickVelocity, grab, positionAt, read, release,
  setPlaying, setRate, setSystem, stepForward, tick, addOscillator, applyInitial, removeOscillator, restartAll, stateAt, jumpTimes,
} from "../models/spring-oscillator.ts";

const near = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const only = (e) => e.oscillators[0];

test("opens paused with two displaced oscillators", () => {
  const e = createExperiment();
  assert.equal(e.playing, false);
  assert.deepEqual(read(only(e), 0), { x: 0.16, v: 0 });
  assert.equal(tick(e, 0.05), e);
});

test("time: rate scales the advance, a long frame is capped, step pauses", () => {
  const e = setRate(createExperiment(true), 0.25);
  near(tick(e, 0.04).t, 0.01);
  near(tick(e, 5).t, 0.025);
  const stepped = stepForward(createExperiment(true));
  near(stepped.t, 0.1); assert.equal(stepped.playing, false);
  assert.equal(setRate(e, 3), e);
});

test("a held block follows the hand and reports no velocity", () => {
  let e = grab(createExperiment(true), 0, 0.5);
  assert.deepEqual(read(only(e), e.t), { x: 0.2, v: null });
  e = drag(advance(e, 0.5), 0, -0.1);
  assert.deepEqual(read(only(e), e.t), { x: -0.1, v: null });
  assert.equal(amplitudeNow(only(e), e.t), null);
});

test("release starts a new closed-form segment; paused release is from rest", () => {
  const playing = release(grab(createExperiment(true), 0, 0.05), 0, 0.3);
  assert.deepEqual(only(playing).start, { x: 0.05, v: 0.3 });
  const later = advance(playing, 0.7);
  near(read(only(later), later.t).x, stateAfter(only(later), { x: 0.05, v: 0.3 }, 0.7).x);
  const paused = release(grab(createExperiment(false), 0, 0.05), 0, 0.3);
  assert.deepEqual(only(paused).start, { x: 0.05, v: 0 });
});

test("SP-09 repositioning while paused draws no connecting line", () => {
  let e = advance(createExperiment(true), 1);
  const before = positionAt(only(e), e.t);
  e = drag(drag(grab(setPlaying(e, false), 0, 0.1), 0, -0.1), 0, -0.12);
  e = release(e, 0, 0);
  const held = only(e).pieces.find((p) => p.kind === "held");
  assert.equal(held.points.length, 1);
  near(positionAt(only(e), e.t - 1e-6), before, 1e-5);
  near(positionAt(only(e), e.t), -0.12);
});

test("SP-20 retuning keeps the amplitude of both the motion and the starting condition", () => {
  let e = setSystem(createExperiment(true), 0, { m: 0.1, k: 40 });
  e = release(grab(e, 0, 0), 0, 4);
  near(amplitude(only(e), only(e).start), 0.2, 1e-9);
  e = setSystem(advance(e, 0.3), 0, { m: 1, k: 2 });
  near(amplitude(only(e), only(e).start), 0.2, 1e-9);
  near(amplitudeNow(only(e), e.t), 0.2, 1e-9);
});

test("system changes are clamped to the range and ignore invalid numbers", () => {
  const e = setSystem(createExperiment(), 0, { m: 99, k: Number.NaN });
  assert.equal(only(e).m, 1); assert.equal(only(e).k, 12);
});

test("history is bounded and clearing it keeps the present state", () => {
  let e = createExperiment(true);
  for (let i = 0; i < 40; i += 1) e = release(grab(advance(e, 0.5), 0, 0.1), 0, 0);
  assert.ok(only(e).pieces[0].t0 > e.t - HISTORY - 1);
  const x = read(only(e), e.t).x;
  const cleared = clearTrace(advance(e, 0.2));
  assert.equal(only(cleared).pieces.length, 1);
  assert.equal(positionAt(only(cleared), cleared.t - 1), null);
  assert.notEqual(x, null);
});

test("SP-07 and SP-08 flick velocity is the hand speed divided by the playback rate", () => {
  const samples = [0, 20, 40, 60].map((wall) => ({ wall, x: wall * 0.0005 }));
  near(flickVelocity(samples, 70, 1), 0.5, 1e-9);
  near(flickVelocity(samples, 70, 0.25), 2, 1e-9);
  assert.equal(flickVelocity(samples, 500, 1), 0);
  assert.equal(flickVelocity(samples.slice(0, 1), 10, 1), 0);
});

test("one to three oscillators; a new one rests at 0.08 m and takes the free identity", () => {
  let e = addOscillator(advance(createExperiment(true), 1));
  assert.deepEqual(e.oscillators.map((o) => o.id), [0, 1, 2]);
  assert.equal(addOscillator(e), e);
  assert.equal(stateAt(e.oscillators[2], 0.5), null);
  assert.deepEqual(e.oscillators[2].start, { x: 0.08, v: 0 });
  e = addOscillator(removeOscillator(e, 1));
  assert.deepEqual(e.oscillators.map((o) => o.id), [0, 1, 2]);
  const one = removeOscillator(removeOscillator(e, 0), 1);
  assert.equal(removeOscillator(one, 2), one);
});

test("restart puts every oscillator, held or not, back on its starting condition at one instant", () => {
  let e = advance(createExperiment(true), 0.4);
  e = restartAll(grab(e, 1, 0.1));
  for (const o of e.oscillators) assert.equal(o.pieces.at(-1).t0, e.t);
  near(read(e.oscillators[0], e.t).x, 0.16);
  near(read(e.oscillators[1], e.t).x, -0.06);
});

test("typed initial conditions are applied or refused, never adjusted", () => {
  const e = createExperiment();
  assert.equal(applyInitial(e, 0, 0.19, 1), e);
  assert.equal(applyInitial(e, 0, Number.NaN, 0), e);
  const next = applyInitial(e, 0, 0.1, 0.5);
  assert.deepEqual(only(next).start, { x: 0.1, v: 0.5 });
});

test("SP-09 a move while time stands still is a jump; a release or retune is not", () => {
  let e = advance(createExperiment(true), 1);
  e = release(grab(e, 0, read(only(e), e.t).x), 0, 0.2);
  e = setSystem(advance(e, 0.3), 0, { k: 20 });
  assert.deepEqual(jumpTimes(only(e)), []);
  e = advance(e, 0.3);
  e = release(drag(grab(setPlaying(e, false), 0, read(only(e), e.t).x), 0, 0.12), 0, 0);
  assert.deepEqual(jumpTimes(only(e)), [e.t]);
});
