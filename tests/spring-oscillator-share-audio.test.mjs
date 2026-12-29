import assert from "node:assert/strict";
import test from "node:test";
import { amplitude } from "../lib/science/springOscillator.ts";
import { createMetronome } from "../models/spring-metronome.ts";
import {
  advance, createExperiment, experimentFrom, grab, release, removeOscillator, restartAll, setPlaying, setSystem,
} from "../models/spring-oscillator.ts";
import { decodeSpringShare, encodeSpringShare } from "../models/spring-oscillator-serialization.ts";

const base = { layers: ["velocity"], scales: { v: 1, a: 5 } };
const raw = (data) => Buffer.from(JSON.stringify(data)).toString("base64url");

test("SP-16 share round trip, and bad input is refused whole", () => {
  const share = { ...base, osc: [{ m: 0.4, k: 12, x0: 0.1, v0: 0.2 }] };
  assert.deepEqual(decodeSpringShare(encodeSpringShare(share)), share);
  const good = { v: 1, model: "shm-horizontal-2", ...share };
  for (const bad of [
    "", "%%%", raw(null), raw({ ...good, v: 2 }), raw({ ...good, osc: [] }),
    raw({ ...good, osc: Array(4).fill(share.osc[0]) }), raw({ ...good, osc: [{ m: 9, k: 12, x0: 0, v0: 0 }] }),
    raw({ ...good, osc: [{ m: 0.4, k: 12, x0: 0.19, v0: 3 }] }), raw({ ...good, layers: ["x"] }),
    raw({ ...good, scales: { v: 3, a: 5 } }),
  ]) assert.equal(decodeSpringShare(bad), null, bad);
});

test("SP-20 a limit-amplitude start survives retuning, restart and sharing", () => {
  let e = setSystem(createExperiment(true), 0, { m: 0.1, k: 40 });
  e = release(grab(e, 0, 0), 0, 4);
  e = restartAll(setSystem(e, 0, { m: 1, k: 2 }));
  const o = e.oscillators[0];
  assert.ok(Math.abs(amplitude(o, o.start) - 0.2) < 1e-9);
  const decoded = decodeSpringShare(encodeSpringShare({ ...base, osc: [{ m: o.m, k: o.k, x0: o.start.x, v0: o.start.v }] }));
  assert.ok(decoded);
  assert.equal(experimentFrom(decoded.osc).oscillators[0].k, 2);
});

function fakeAudio() {
  const tones = [];
  const context = {
    currentTime: 0,
    destination: {},
    createOscillator() {
      const tone = { frequency: { value: 0 }, when: null, cancelled: false, connect() {}, disconnect() {},
        start(w) { this.when = w; }, stop(w) { if (w === undefined) this.cancelled = true; } };
      tones.push(tone);
      return tone;
    },
    createGain: () => ({ gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }),
  };
  return { context, tones, pending: () => tones.filter((t) => !t.cancelled && t.when + 0.04 > context.currentTime) };
}

function run(metronome, audio, e, seconds) {
  for (let i = 0; i < Math.round(seconds / 0.02); i += 1) {
    metronome.sync(e);
    e = advance(e, 0.02 * e.rate);
    audio.context.currentTime += 0.02;
  }
  return e;
}

test("SP-15 one tick per passage, none left after pause or removal", () => {
  const audio = fakeAudio();
  const metronome = createMetronome(audio.context);
  let e = run(metronome, audio, setPlaying(createExperiment(), true), 3);
  const first = audio.tones.filter((t) => t.frequency.value === 440 && !t.cancelled).map((t) => t.when);
  const half = Math.PI * Math.sqrt(0.4 / 12);
  first.forEach((when, i) => assert.ok(Math.abs(when - (half / 2 + i * half)) < 1e-6, `${when}`));
  assert.ok(first.length >= 5);
  // stop just short of a crossing so that tones are waiting, then remove and pause
  e = run(metronome, audio, e, half / 2 + 6 * half - 3 - 0.05);
  assert.ok(audio.pending().length > 0);
  metronome.sync(removeOscillator(e, 0));
  assert.equal(audio.pending().filter((t) => t.frequency.value === 440).length, 0);
  metronome.sync(setPlaying(e, false));
  assert.equal(audio.pending().length, 0);
});
