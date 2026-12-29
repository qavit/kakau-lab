import assert from "node:assert/strict";
import test from "node:test";
import { advance, createDisk, dropPuck, holdPuck, placePuck, removePuck, restart, restore, setPuck, setTarget, setupOf, MAX_PUCKS, placedRadius, remember, rewind, cappedScale, ARROW_CAP } from "../models/rotating-disk.ts";
import { kinematics, overLimit } from "../lib/science/rotatingDisk.ts";
import { decodeDiskShare, encodeDiskShare } from "../models/rotating-disk-serialization.ts";
import { centripetalRange, criticalRange, solveCentripetal, solveCritical, criticalW } from "../models/rotating-disk-relations.ts";

const run = (s, seconds, chunk) => { let n = Math.round(seconds * 1000); while (n > 0) { s = advance(s, Math.min(chunk, n)); n -= chunk; } return s; };

test("results do not depend on how frames slice the steps", () => {
  const a = run(setTarget(createDisk(), 6), 6, 16);
  const b = run(setTarget(createDisk(), 6), 6, 50);
  assert.deepEqual(a.pucks, b.pucks);
  assert.equal(a.theta, b.theta);
});

test("outer puck leaves before the inner one; mass does not matter; trails are on the disk", () => {
  let s = setTarget(createDisk(), 4.5);
  s = run(s, 8, 20);
  assert.equal(s.pucks[0].state, "stuck");
  assert.equal(s.pucks[1].state, "gone");
  assert.ok(s.pucks[1].trail.length > 2);
  const heavy = run(setPuck(setTarget(createDisk(), 4.5), 2, { m: 0.5 }), 8, 20);
  assert.deepEqual(heavy.pucks[1].trail, s.pucks[1].trail);
});

test("place, hold, drop, remove, restore", () => {
  let s = createDisk();
  s = placePuck(s, 0.15, 0.25, 1);
  assert.equal(s.pucks.length, 4);
  for (let i = 0; i < 9; i += 1) s = placePuck(s, 0.4, 0.1, i);
  assert.equal(s.pucks.length, MAX_PUCKS);
  s = holdPuck(s, 1, 0.9, 0);
  assert.equal(advance(s, 100).pucks[0].x, 0.9);
  assert.equal(dropPuck(s, 1).pucks.some((p) => p.id === 1), false);
  s = dropPuck(holdPuck(s, 2, 0, 0.2), 2);
  assert.ok(Math.abs(s.pucks.find((p) => p.id === 2).r - 0.2) < 1e-12);
  assert.equal(removePuck(s, 2).pucks.some((p) => p.id === 2), false);
  const back = restore(run(setTarget(s, 8), 8, 20));
  assert.equal(restart(setTarget(s, 8)).target, 8);
  assert.equal(back.omega, 0);
  assert.equal(back.target, 0);
  assert.ok(back.pucks.every((p) => p.state === "stuck" && p.trail.length === 0));
});

test("share round trip and fail-closed decoding", () => {
  const share = { setup: setupOf(setTarget(createDisk(), -3)), layers: ["friction", "trail"], mode: "explore", tab: "speed", frame: "disk" };
  assert.deepEqual(decodeDiskShare(encodeDiskShare(share)), share);
  const bad = (change) => encodeDiskShare({ ...share, ...change });
  for (const text of ["", "%%%", "e30", bad({ setup: { ...share.setup, omega: 9 } }), bad({ setup: { ...share.setup, pucks: Array(7).fill(share.setup.pucks[0]) } }), bad({ setup: { ...share.setup, pucks: [{ mu: 2, m: 0.2, r: 0.1, phi: 0 }] } }), bad({ layers: ["x"] }), bad({ frame: "moon" })]) {
    assert.equal(decodeDiskShare(text), null, text.slice(0, 20));
  }
  const wrongVersion = Buffer.from(JSON.stringify({ v: 2, model: "disk-kinetic-1", ...share })).toString("base64url");
  assert.equal(decodeDiskShare(wrongVersion), null);
});

test("equations: one held quantity never moves; requests stop at the limit; the relation holds", () => {
  const now = { w: 4, r: 0.2, a: 3.2 };
  for (const held of ["w", "r", "a"]) {
    for (const id of ["w", "r", "a"].filter((x) => x !== held)) {
      assert.ok(centripetalRange(now, held, id), `${held}/${id}`);
      for (const target of [-5, 0.1, 2, 100]) {
        const next = solveCentripetal(now, held, id, target);
        if (!next) continue;
        assert.equal(next[held], now[held], `${held} moved`);
        assert.ok(Math.abs(next.a - next.w ** 2 * next.r) < 1e-9);
        assert.ok(next.r >= 0.02 - 1e-9 && next.r <= 0.5 + 1e-9 && next.w <= 8 + 1e-9);
      }
    }
  }
  const c = { mu: 0.4, r: 0.3, w: criticalW(0.4, 0.3) };
  for (const held of ["w", "r", "mu"]) {
    for (const id of ["w", "r", "mu"].filter((x) => x !== held)) {
      assert.ok(criticalRange(c, held, id), `${held}/${id}`);
      for (const target of [0, 0.3, 50]) {
        const next = solveCritical(c, held, id, target);
        assert.equal(next[held], c[held]);
        assert.ok(Math.abs(next.w - criticalW(next.mu, next.r)) < 1e-9);
        assert.ok(next.mu >= 0.05 - 1e-9 && next.mu <= 1 + 1e-9);
      }
    }
  }
});

test("a demand beyond static friction shows no friction force while the clock is stopped", () => {
  let s = { ...createDisk(), omega: 8, target: 8 };
  s = setPuck(s, 2, { r: 0.45 });
  const puck = s.pucks[1];
  assert.equal(overLimit(puck, s), true);
  assert.equal(kinematics(puck, s, s.kappa).friction, null);
  assert.equal(overLimit(s.pucks[0], { theta: 0, omega: 1, alpha: 0 }), false);
  assert.notEqual(kinematics(s.pucks[0], { theta: 0, omega: 1, alpha: 0 }, s.kappa).friction, null);
  assert.equal(advance(s, 1).pucks[1].state, "slide");
});

test("placed radius: where it rests, or where it was put once it is off that spot", () => {
  const p = createDisk().pucks[0];
  assert.equal(placedRadius({ ...p, r: 0.3 }), 0.3);
  assert.equal(placedRadius({ ...p, state: "slide", x: 0.4 }), 0.18);
});

test("stepping back survives hand edits and never returns a held puck", () => {
  const past = [];
  let s = setTarget(createDisk(), 2);
  remember(past, s);
  s = advance(s, 100);
  s = setPuck(s, 1, { mu: 0.9 }); // an edit keeps the history
  remember(past, holdPuck(s, 1, 0.1, 0));
  assert.equal(past.length, 1);
  const back = rewind(past, s, 50);
  assert.equal(back.steps, 0);
  assert.equal(back.pucks[0].mu, 0.4);
});

test("no arrow is drawn longer than the cap", () => {
  for (const [size, scale] of [[32, 0.025], [4, 0.12], [3.9, 0.2], [0.1, 0.2]]) assert.ok(size * cappedScale(size, scale) <= ARROW_CAP + 1e-12);
  assert.equal(cappedScale(0.1, 0.2), 0.2);
});
