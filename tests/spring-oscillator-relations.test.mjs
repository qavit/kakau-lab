import assert from "node:assert/strict";
import test from "node:test";
import {
  ACCEL, ENERGY, ENERGY_BOX, FORCE, FORCE_BOX, VMAX, independent, omegaBox, productRange, productSolve, productValue,
  systemRange, systemSolve, systemValue,
} from "../models/spring-relations.ts";
import { conceptState, initialConcept, isConcept, place, seek, setPhase, setSystem } from "../models/spring-concept.ts";
import { stateAfter } from "../lib/science/springOscillator.ts";
import { createExperiment, applyInitial, setSystem as retune } from "../models/spring-oscillator.ts";
import { decodeSpringShare, encodeSpringShare } from "../models/spring-oscillator-serialization.ts";

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
const inside = (x, [lo, hi]) => x >= lo - 1e-9 && x <= hi + 1e-9;
const RELATIONS = [["F", FORCE, FORCE_BOX], ["a", ACCEL, omegaBox(0.4, FORCE_BOX.w)], ["vmax", VMAX, omegaBox(0.4, ENERGY_BOX.w)], ["E", ENERGY, ENERGY_BOX]];

test("every solvable request keeps the held quantity, reaches the target and stays inside the limits", () => {
  let solved = 0;
  for (const [name, rel, box] of RELATIONS) {
    const mid = (box.u[0] + box.u[1]) / 3;
    for (const w of [box.w[0], box.w[0] / 3, 0, box.w[1] / 2, box.w[1]]) {
      const at = { u: mid, w };
      const read = { u: (p) => p.u, w: (p) => p.w, y: (p) => productValue(rel, p) };
      for (const held of ["u", "w", "y"]) for (const changed of ["u", "w", "y"]) {
        const range = productRange(rel, box, at, held, changed);
        if (!range) { assert.equal(productSolve(rel, box, at, held, changed, 1), null); continue; }
        for (const target of [range[0], (range[0] + range[1]) / 2, range[1], range[1] + 100, range[0] - 100]) {
          const next = productSolve(rel, box, at, held, changed, target);
          near(read[held](next), read[held](at));
          near(read[changed](next), Math.min(range[1], Math.max(range[0], target)));
          assert.ok(inside(next.u, box.u) && inside(next.w, box.w), `${name} ${held}→${changed} out of limits`);
          solved += 1;
        }
      }
    }
  }
  assert.ok(solved > 400);
});

test("zero and impossible cases are refused rather than guessed", () => {
  const rest = { u: 12, w: 0 };
  assert.equal(productRange(FORCE, FORCE_BOX, rest, "y", "w"), null); // F = 0 held: x must stay 0
  assert.equal(productRange(FORCE, FORCE_BOX, rest, "w", "y"), null); // x = 0 held: F cannot be set
  assert.deepEqual(productRange(FORCE, FORCE_BOX, rest, "y", "u"), [2, 40]); // any k still gives F = 0
  assert.equal(productSolve(FORCE, FORCE_BOX, { u: 12, w: 0.1 }, "w", "y", 5).u, 2); // same sign as x is impossible: clamped
  assert.equal(productSolve(ENERGY, ENERGY_BOX, { u: 12, w: 0.1 }, "u", "y", -1).w, 0);
});

test("the m, k pair: a held quantity stays, ω T f are not independent", () => {
  assert.equal(independent("w", "T"), false);
  assert.equal(systemRange({ m: 0.4, k: 12 }, "T", "f"), null);
  for (const held of ["m", "k", "w", "T", "f"]) for (const changed of ["m", "k", "w", "T", "f"]) {
    for (const at of [{ m: 0.4, k: 12 }, { m: 0.1, k: 40 }, { m: 1, k: 2 }]) {
      const range = systemRange(at, held, changed);
      if (!range) continue;
      for (const target of [range[0], (range[0] + range[1]) / 2, range[1], range[1] * 9]) {
        const next = systemSolve(at, held, changed, target);
        near(systemValue(held, next), systemValue(held, at), 1e-9);
        near(systemValue(changed, next), Math.min(range[1], Math.max(range[0], target)), 1e-9);
        assert.ok(inside(next.m, [0.1, 1]) && inside(next.k, [2, 40]));
      }
    }
  }
});

test("concept motion agrees with the closed form, and retuning keeps x and A", () => {
  const released = place(initialConcept, 0.1);
  for (const t of [0, 0.3, 1.7, 9]) {
    const got = conceptState(seek(released, t));
    const ref = stateAfter(released, { x: 0.1, v: 0 }, t);
    near(got.x, ref.x, 1e-9); near(got.v, ref.v, 1e-9); near(got.K + got.U, got.E, 1e-12);
  }
  const before = conceptState(initialConcept);
  const tuned = setSystem(initialConcept, { k: 40 });
  const after = conceptState(tuned);
  near(after.x, before.x); assert.equal(tuned.A, initialConcept.A);
  near(after.v / before.v, after.w / before.w);
  const shifted = setPhase(initialConcept, Math.PI / 2);
  near(conceptState(shifted).t, before.t);
  assert.equal(place(initialConcept, -0.5).A, 0.2);
  assert.equal(isConcept({ ...initialConcept, A: 9 }), false);
});

test("changes made while time stands still replace the piece instead of piling up", () => {
  let e = createExperiment();
  for (let i = 0; i < 50; i += 1) e = applyInitial(e, 0, i / 1000, 0);
  for (let i = 0; i < 50; i += 1) e = retune(e, 0, { k: 10 + i / 10 }, true);
  assert.ok(e.oscillators[0].pieces.length <= 1);
  assert.equal(e.oscillators[0].k, 14.9);
});

test("share links keep the view; links without one still open, a bad one is refused", () => {
  const base = { osc: [{ m: 0.4, k: 12, x0: 0.1, v0: 0 }], layers: [], scales: { v: 1, a: 5 } };
  assert.equal(decodeSpringShare(encodeSpringShare(base)).view, undefined);
  const view = { mode: "concepts", tab: "energy", concept: initialConcept };
  assert.deepEqual(decodeSpringShare(encodeSpringShare({ ...base, view })).view, view);
  assert.equal(decodeSpringShare(encodeSpringShare({ ...base, view: { ...view, tab: "nope" } })), null);
});

test("a share with the view, three oscillators and every layer stays under the decoder's length limit", async () => {
  const { encodeSpringShare, decodeSpringShare, LAYERS } = await import("../models/spring-oscillator-serialization.ts");
  const long = { m: 0.123456789, k: 12.3456789, x0: -0.123456789, v0: -0.123456789 };
  const view = { mode: "concepts", tab: "displacement", concept: { m: 0.123456789, k: 12.3456789, A: 0.123456789, theta: 65.43210987654321, phi: -3.141592653589793 } };
  const code = encodeSpringShare({ osc: [long, long, long], layers: [...LAYERS], scales: { v: 1, a: 5 }, view });
  assert.ok(code.length < 2000, `${code.length}`);
  assert.deepEqual(decodeSpringShare(code).view, view);
});

test("retuning a concept keeps x, A and the instant, and the state can still be shared", async () => {
  const { initialConcept, conceptState, seek, setSystem, isConcept } = await import("../models/spring-concept.ts");
  for (const t of [0, 0.19, 5.3, 10, 12]) {
    for (const change of [{ k: 2 }, { k: 40 }, { m: 0.1 }, { m: 1 }]) {
      const before = seek(initialConcept, t);
      const after = setSystem(before, change);
      const [a, b] = [conceptState(before), conceptState(after)];
      assert.ok(Math.abs(a.x - b.x) < 1e-12 && Math.abs(a.t - b.t) < 1e-9, `${t} ${JSON.stringify(change)}`);
      assert.equal(after.A, before.A);
      assert.equal(Math.sign(a.v), Math.sign(b.v));
      assert.ok(isConcept(after));
    }
  }
});
