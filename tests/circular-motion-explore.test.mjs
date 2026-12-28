import assert from "node:assert/strict";
import test from "node:test";
import { applyLock, makeBody, moveTo, setOmega, setRadius, step } from "../models/circular-motion-explore.ts";

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const run = (body, seconds, dt = 1 / 60) => { for (let t = 0; t < seconds - 1e-12; t += dt) body = step(body, Math.min(dt, seconds - t)); return body; };

test("path = R × angle turned; one lap takes 2π/|ω| (R = 2 m, ω = −2 rad/s, 7 s)", () => {
  const b = run(makeBody(2, -2), 7);
  near(b.theta, -14);
  near(b.turned, 14);
  near(b.path, 28);
  near(b.lap.last, Math.PI, 1e-9);
});

test("dragging moves the short way and counts the arc; it voids the lap stopwatch", () => {
  const b = moveTo(run(makeBody(2, 1), 7), 7 - Math.PI / 2 - 4 * Math.PI);
  near(b.theta, 7 - Math.PI / 2);
  near(b.path, 14 + Math.PI);
  assert.equal(b.lap.last, null);
});

test("same ω: the body on twice the radius is twice as fast", () => {
  const [a, b] = setOmega([makeBody(1, 0.5), makeBody(2, 2.5)], 0, 2, "omega").map((x) => run(x, 3));
  near(b.theta, a.theta);
  near(b.path, 2 * a.path);
});

test("same v: the body on twice the radius turns half as fast; changing a radius keeps v equal", () => {
  let bodies = applyLock([makeBody(1, 2), makeBody(2, 0.5)], "speed");
  near(bodies[1].omega, 1);
  bodies = setRadius(bodies, 1, 3, "speed");
  near(Math.abs(bodies[0].omega) * bodies[0].radius, 2);
  near(Math.abs(bodies[1].omega) * bodies[1].radius, 2);
});

test("same v never asks the tighter circle to exceed the ω limit", () => {
  const bodies = setOmega([makeBody(1, 1), makeBody(3, 1)], 1, 2.5, "speed");
  near(bodies[0].omega, 2.5);
  near(bodies[1].omega, 2.5 / 3);
});

test("one body: a radius change keeps ω, or keeps v when asked", () => {
  near(setRadius([makeBody(1, 2)], 0, 2, "free")[0].omega, 2);
  near(setRadius([makeBody(1, 2)], 0, 2, "free", true)[0].omega, 1);
});

test("a radius change that keeps ω keeps the lap stopwatch; one that changes ω restarts it", () => {
  const running = step(makeBody(2, 1), 1);
  assert.equal(setRadius([running], 0, 3, "free")[0].lap.angle, 1);
  assert.equal(setRadius([running], 0, 3, "free", true)[0].lap.angle, 0);
  assert.equal(setOmega([running], 0, 2, "free")[0].lap.angle, 0);
});
