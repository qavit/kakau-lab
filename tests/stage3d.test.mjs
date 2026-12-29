import assert from "node:assert/strict";
import test from "node:test";
import {
  FOV, NO_ADJUST, RAD, ZOOM, arrowDims, cameraPose, compose, halfHeight, isSurface, keyAction, layoutLabels, offsetDir, orbitBy,
  panBy, rightDir, sampleVelocity, upDir, zoomBy,
} from "../components/stage3d/math.ts";

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const nearVec = (a, b) => a.forEach((x, i) => near(x, b[i]));
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const view = (azimuth, elevation, span = 1) => ({ azimuth: azimuth * RAD, elevation: elevation * RAD, span, target: [0, 0, 0] });

test("top view looks down with x right and y up; side view has z up", () => {
  nearVec(offsetDir(-90 * RAD, 90 * RAD), [0, 0, 1]);
  nearVec(upDir(-90 * RAD, 90 * RAD), [0, 1, 0]);
  nearVec(rightDir(-90 * RAD), [1, 0, 0]);
  nearVec(offsetDir(-90 * RAD, 0), [0, -1, 0]);
  nearVec(upDir(-90 * RAD, 0), [0, 0, 1]);
});

test("the camera basis stays orthonormal, including straight down", () => {
  for (const az of [-3, -1, 0, 1.2, 3]) for (const el of [-Math.PI / 2, -0.4, 0, 0.9, Math.PI / 2]) {
    const basis = [offsetDir(az, el), upDir(az, el), rightDir(az)];
    basis.forEach((a, i) => basis.forEach((b, j) => near(dot(a, b), i === j ? 1 : 0)));
  }
});

test("both projections frame the same height at the target, and narrow stages still fit the span", () => {
  const pose = cameraPose(view(-90, 0, 2), 1.5);
  near(pose.halfHeight, 2);
  near(pose.distance * Math.tan((FOV * RAD) / 2), 2);
  near(Math.hypot(...pose.position), pose.distance);
  near(halfHeight(2, 0.5), 4);
});

test("orbit clamps elevation at the poles; zoom is limited; reset is the preset", () => {
  const base = view(0, 30);
  near(compose(base, orbitBy(base, NO_ADJUST, 0, 10)).elevation, Math.PI / 2);
  near(compose(base, orbitBy(base, NO_ADJUST, 0, -10)).elevation, -Math.PI / 2);
  near(zoomBy(NO_ADJUST, 1e6).zoom, ZOOM.max);
  near(zoomBy(NO_ADJUST, 1e-6).zoom, ZOOM.min);
  near(compose(base, zoomBy(NO_ADJUST, 2)).span, 0.5);
  assert.deepEqual(compose(base, NO_ADJUST), base);
});

test("an adjustment rides along with a moving (follow) base", () => {
  const a = orbitBy(view(0, 0), NO_ADJUST, 0.3, 0);
  near(compose(view(40, 0), a).azimuth, 40 * RAD + 0.3);
});

test("pan moves the scene with the pointer in screen directions", () => {
  const base = view(-90, 90);
  const a = panBy(base, NO_ADJUST, 100, 0, 400, 400);
  nearVec(a.pan, [-0.5, 0, 0]); // target goes left, scene appears to move right
  nearVec(panBy(base, NO_ADJUST, 0, 100, 400, 400).pan, [0, 0.5, 0]);
});

test("keyboard mapping", () => {
  near(keyAction("ArrowLeft").azimuth, -7.5 * RAD);
  near(keyAction("ArrowUp").elevation, 7.5 * RAD);
  assert.deepEqual(keyAction("ArrowRight", true), { type: "pan", dx: 30, dy: 0 });
  assert.equal(keyAction("+").factor, ZOOM.step);
  assert.equal(keyAction("-").factor, 1 / ZOOM.step);
  assert.deepEqual(keyAction("0"), { type: "reset" });
  for (const key of ["a", "Enter", " ", "Escape", "toString"]) assert.equal(keyAction(key), null);
});

test("arrows hide near zero and shrink as a whole", () => {
  const size = { radius: 0.02, headLength: 0.16, headRadius: 0.06, min: 0.02 };
  assert.equal(arrowDims(0, size), null);
  assert.equal(arrowDims(0.02, size), null);
  assert.equal(arrowDims(NaN, size), null);
  const long = arrowDims(1, size);
  near(long.headLength, 0.16); near(long.shaft + long.headLength, 1);
  const short = arrowDims(0.1, size);
  near(short.shaft + short.headLength, 0.1);
  near(short.headRadius / short.headLength, 0.06 / 0.16);
  assert.ok(short.shaft > 0 && short.shaftRadius < size.radius);
});

test("pointer velocity uses recent samples and is zero after a pause", () => {
  const samples = [{ t: 0, world: [0, 0, 0] }, { t: 50, world: [0.1, 0, 0] }, { t: 100, world: [0.2, 0, 0] }];
  nearVec(sampleVelocity(samples, 110), [2, 0, 0]);
  nearVec(sampleVelocity(samples, 300), [0, 0, 0]);
  nearVec(sampleVelocity(samples.slice(0, 1), 0), [0, 0, 0]);
});

test("labels stay inside the stage, off each other and off the buttons", () => {
  const boxes = [{ x: 5, y: 5, w: 40, h: 20 }, { x: 100, y: 100, w: 40, h: 20, priority: 1 }, { x: 101, y: 101, w: 40, h: 20 }, { x: 390, y: 290, w: 40, h: 20 }];
  const toolbar = { left: 340, top: 250, width: 60, height: 50 };
  const out = layoutLabels(boxes, 400, 300, [toolbar]);
  assert.deepEqual(out[1], { x: 100, y: 100 });
  const rects = out.map((p, i) => ({ l: p.x - boxes[i].w / 2, t: p.y - boxes[i].h / 2, w: boxes[i].w, h: boxes[i].h }));
  const overlap = (a, b) => a.l < b.l + b.w && b.l < a.l + a.w && a.t < b.t + b.h && b.t < a.t + a.h;
  rects.forEach((r, i) => {
    assert.ok(r.l >= 0 && r.t >= 0 && r.l + r.w <= 400 && r.t + r.h <= 300);
    rects.slice(i + 1).forEach((s) => assert.ok(!overlap(r, s)));
    assert.ok(!overlap(r, { l: toolbar.left, t: toolbar.top, w: toolbar.width, h: toolbar.height }));
  });
});

test("a line or points inside a draggable is not a surface to pick; meshes and fat lines are", async () => {
  const THREE = await import("three");
  const { Line2 } = await import("three/examples/jsm/lines/Line2.js");
  const group = new THREE.Group();
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0)])));
  group.updateMatrixWorld();
  // a ray passing 0.8 world units from the line still "hits" it with three's default threshold
  const ray = new THREE.Raycaster(new THREE.Vector3(0.5, 0.8, 5), new THREE.Vector3(0, 0, -1));
  const hits = ray.intersectObject(group, true);
  assert.equal(hits.length, 1);
  assert.equal(hits.filter((h) => isSurface(h.object)).length, 0);
  assert.equal(isSurface(new THREE.LineSegments()), false);
  assert.equal(isSurface(new THREE.Points()), false);
  assert.equal(isSurface(new THREE.Mesh()), true);
  assert.equal(isSurface(new Line2()), true);
});
