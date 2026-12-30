import assert from "node:assert/strict";
import test from "node:test";
import { cycles, initialClock, interval, seek, setEnd, setFollow, setStart } from "../models/circular-motion-clock.ts";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test("Δθ keeps its sign and may exceed a turn; path never goes negative (ω = −3 rad/s, R = 2 m, 4 s)", () => {
  const i = interval(-3, 2, 1, 5);
  near(i.dtheta, -12);
  near(i.path, 24);
  near(i.omega, -3);
});

test("rest and empty interval: no displacement, and no ratio without a duration", () => {
  near(interval(0, 2, 0, 3).omega, 0);
  near(interval(0, 2, 0, 3).path, 0);
  assert.equal(interval(2, 1, 4, 4).omega, null);
});

test("the interval follows the cursor until its end is set by hand", () => {
  let c = seek(initialClock, 5);
  assert.deepEqual([c.t1, c.t2], [0, 5]);
  c = seek(setStart(c, 2), 1);
  assert.deepEqual([c.t1, c.t2], [1, 1]);
  c = setEnd(seek(c, 6), 3);
  assert.deepEqual([c.t, c.t1, c.t2, c.follow], [6, 1, 3, false]);
  assert.equal(seek(c, 9).t2, 3);
  assert.equal(setFollow(c, true).t2, 6);
  assert.equal(seek(c, 99).t, 12);
});

test("cycles in a duration: N = Δt / T, and none at rest", () => {
  near(cycles(4, 10), 2.5);
  assert.equal(cycles(null, 10), 0);
});
