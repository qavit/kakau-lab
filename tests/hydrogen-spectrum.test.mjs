import assert from "node:assert/strict";
import test from "node:test";

import * as s from "../lib/science/hydrogenSpectrum.ts";
import { RYDBERG_ENERGY_EV } from "../lib/science/hydrogen.ts";
import * as m from "../models/hydrogen-spectrum.ts";
import { decodeSpectrumShare, encodeSpectrumShare, isOtherVersion } from "../models/hydrogen-spectrum-serialization.ts";

const near = (actual, expected, tolerance, message = "") =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected} ± ${tolerance}, got ${actual}`);

/**
 * Observed wavelengths in nm: NIST Handbook of Basic Atomic Spectroscopic Data, hydrogen strong lines.
 * Vacuum below 200 nm; air above, the longer infrared lines included. Two values bound a resolved doublet.
 */
const OBSERVED = [
  [2, 1, 121.566824, 121.567364], [3, 1, 102.57222], [4, 1, 97.25367], [5, 1, 94.9743], [6, 1, 93.78034],
  [3, 2, 656.2711, 656.28518], [4, 2, 486.12786, 486.13615], [5, 2, 434.0462], [6, 2, 410.174], [7, 2, 397.0072], [8, 2, 388.9049],
  [4, 3, 1875.101], [5, 3, 1281.807], [6, 3, 1093.81], [7, 3, 1004.94], [8, 3, 954.597],
];

test("line positions agree with NIST to 12 ppm", () => {
  for (const [upper, lower, low, high = low] of OBSERVED) {
    const { wavelength } = s.spectralLine(upper, lower);
    const calculated = lower === 1 ? wavelength : s.airWavelength(wavelength);
    const miss = Math.max(low - calculated, calculated - high, 0);
    assert.ok(miss / low < 12e-6, `${upper}→${lower}: ${calculated} vs ${low}, ${(miss / low) * 1e6} ppm`);
  }
});

test("the reduced mass is what makes that agreement possible", () => {
  near(s.RYDBERG_HYDROGEN_PER_M, 10967758.34, 0.02, "R_H");
  near(s.BINDING_ENERGY_EV, 13.598287, 2e-6, "binding energy");
  near(s.spectralLine(3, 2).wavelength, 656.4696, 1e-3, "Hα in vacuum");
  near((1 - s.BINDING_ENERGY_EV / RYDBERG_ENERGY_EV) * 1e6, 544.3, 0.5, "ppm below the infinitely heavy nucleus");
});

test("photon energy, frequency and wavelength describe one photon", () => {
  for (const lower of [1, 2, 3, 4, 5]) for (const line of m.seriesLines(lower)) {
    near(line.photonEnergy, s.energyOf(line.upper) - s.energyOf(lower), 1e-13, "difference of the two levels");
    near((line.frequency * line.wavelength * 1e-9) / 299792458, 1, 1e-8, "c = fλ");
  }
});

test("Ritz: a two-step cascade carries the energy of the direct jump", () => {
  near(s.spectralLine(3, 2).photonEnergy + s.spectralLine(2, 1).photonEnergy, s.spectralLine(3, 1).photonEnergy, 1e-12);
});

test("every series closes in on its limit with ever smaller gaps", () => {
  for (const { lower } of m.SERIES) {
    const limit = s.photonConvert(s.seriesLimitEnergy(lower));
    const waves = m.seriesLines(lower).map((line) => line.wavelength);
    const gaps = waves.slice(1).map((w, i) => waves[i] - w);
    assert.ok(waves.every((w) => w > limit));
    assert.ok(gaps.every((gap, i) => gap > 0 && (i === 0 || gap < gaps[i - 1])));
    near((waves.at(-1) / limit - 1) * (m.MAX_UPPER / lower) ** 2, 1, 0.01, "distance to the limit falls as 1/n²");
  }
  near(s.photonConvert(s.seriesLimitEnergy(2)), 364.7051, 1e-3, "Balmer limit");
});

test("invalid quantum numbers are refused", () => {
  assert.throws(() => s.spectralLine(2, 2), RangeError);
  assert.throws(() => s.spectralLine(2.5, 1), RangeError);
  assert.throws(() => s.energyOf(0), RangeError);
});

test("air wavelengths are given only where the convention applies", () => {
  assert.equal(s.airWavelength(121.57), null);
  assert.equal(s.airWavelength(4052), null);
});

test("window positions invert on both axes and the high-energy end stays left", () => {
  for (const axis of ["wavelength", "energy"]) {
    const w = m.seriesWindow(2);
    near(m.toFraction(w.max, w, axis), 0, 1e-12);
    near(m.toFraction(w.min, w, axis), 1, 1e-12);
    for (const at of [0.1, 0.5, 0.9]) near(m.toFraction(m.fromFraction(at, w, axis), w, axis), at, 1e-12);
  }
});

test("zooming keeps the anchor still and stays inside the series", () => {
  for (const axis of ["wavelength", "energy"]) {
    const start = { ...m.initialSpectrumState(), axis };
    const anchor = s.spectralLine(5, 2).photonEnergy;
    const next = m.zoomAt(start, 2, anchor);
    near(m.toFraction(anchor, next.window, axis), m.toFraction(anchor, start.window, axis), 1e-9, axis);
    const back = m.zoomAt(next, 0.01, anchor);
    near(back.window.min, start.window.min, 1e-12);
    near(back.window.max, start.window.max, 1e-12);
    const closest = m.zoomAt(start, 1e9, anchor);
    near(closest.window.max - closest.window.min, m.minimumSpan(), 1e-12);
  }
});

test("panning against an end stops there without changing the zoom", () => {
  const zoomed = m.zoomAt(m.initialSpectrumState(), 4, s.seriesLimitEnergy(2));
  let pushed = zoomed;
  for (let i = 0; i < 12; i += 1) pushed = m.pan(pushed, -50);
  near(m.pan(pushed, -1).window.max, pushed.window.max, 1e-9);
  near(m.magnification(pushed) / m.magnification(zoomed), 1, 0.05, "zoom");
});

test("no zoom or pan fills the view with the empty continuum", () => {
  for (const axis of ["wavelength", "energy"]) for (const { lower } of m.SERIES) {
    const start = { ...m.selectSeries(m.initialSpectrumState(), lower), axis };
    const beyond = (state) => (state.window.max - s.seriesLimitEnergy(lower)) / (state.window.max - state.window.min);
    for (const factor of [3, 30, 1e9]) assert.ok(beyond(m.pan(m.zoomAt(start, factor, start.window.max), -9)) <= Math.max(0.1401, beyond(start) + 1e-9));
  }
});

test("a selected line is always in view, whichever way it was selected", () => {
  for (const axis of ["wavelength", "energy"]) for (const { lower } of m.SERIES) {
    let state = m.zoomToLimit({ ...m.selectSeries(m.initialSpectrumState(), lower), axis }, 20);
    for (const upper of [60, 21, 9, lower + 1, 40, 12]) {
      state = m.selectUpper(state, upper);
      const at = m.toFraction(s.spectralLine(state.upper, lower).photonEnergy, state.window, axis);
      assert.ok(at >= 0 && at <= 1, `${upper}→${lower} at ${at}`);
    }
  }
});

test("pointing picks a line in view and leaves the window alone", () => {
  for (const axis of ["wavelength", "energy"]) {
    const start = { ...m.selectSeries(m.initialSpectrumState(), 2), axis };
    const zoomed = m.zoomAt(start, 6, s.spectralLine(5, 2).photonEnergy);
    for (const at of [0, 0.25, 0.5, 0.75, 1]) {
      const next = m.pointAt(zoomed, m.fromFraction(at, zoomed.window, axis));
      const { photonEnergy } = s.spectralLine(next.upper, 2);
      assert.ok(photonEnergy >= zoomed.window.min && photonEnergy <= zoomed.window.max);
      assert.deepEqual(next.window, zoomed.window);
    }
  }
  // Between Hα and Hβ nothing is in view, so the view goes to the nearest line instead.
  const empty = m.zoomAt(m.initialSpectrumState(), 40, 2.1);
  const found = m.pointAt(empty, 2.1);
  const { photonEnergy } = s.spectralLine(found.upper, 2);
  assert.ok(photonEnergy >= found.window.min && photonEnergy <= found.window.max);
});

test("changing series keeps the upper level when it can", () => {
  const state = m.selectUpper(m.initialSpectrumState(), 5);
  assert.deepEqual([m.selectSeries(state, 1).upper, m.selectSeries(state, 5).upper], [5, 6]);
  assert.equal(m.selectUpper(state, 999).upper, m.MAX_UPPER);
  assert.equal(m.selectUpper(state, 1).upper, 3);
});

test("the nearest line is found from any point, and zooming separates crowded lines", () => {
  const state = m.initialSpectrumState();
  for (const upper of [3, 7, 25, 60]) assert.equal(m.nearestUpper(s.spectralLine(upper, 2).photonEnergy, state), upper);
  const crowded = m.crowdedFrom(state, 800, 3);
  assert.ok(crowded > 8 && crowded < 25, String(crowded));
  assert.ok(m.crowdedFrom(m.zoomToLimit(state, crowded), 800, 3) > crowded);
  assert.ok(m.crowdedFrom(m.zoomAt(state, 1e9, s.seriesLimitEnergy(2)), 800, 3) >= 50);
});

test("only the first lines carry a conventional name", () => {
  assert.deepEqual([[3, 2], [2, 1], [4, 3], [12, 2]].map(([upper, lower]) => m.lineName({ upper, lower })), ["Hα", "Lyα", "Paα", null]);
});

test("a shared link brings back the same view", () => {
  for (const { lower } of m.SERIES) for (const axis of ["wavelength", "energy"]) for (const process of ["emission", "absorption"]) {
    const start = { ...m.selectSeries(m.initialSpectrumState(), lower), axis, process };
    for (const state of [start, m.zoomToLimit(start, 14), m.selectUpper(m.zoomAt(start, 1e9, s.seriesLimitEnergy(lower)), 60), m.zoomAt(start, 5, start.window.min)]) {
      const back = decodeSpectrumShare(encodeSpectrumShare(state));
      assert.ok(back, JSON.stringify(state));
      assert.deepEqual({ ...back, window: 0 }, { ...state, window: 0 });
      near(back.window.min, state.window.min, 2e-6);
      near(back.window.max, state.window.max, 2e-6);
    }
  }
});

test("a damaged or impossible link is refused whole", () => {
  const good = { v: 1, lower: 2, upper: 3, process: "emission", axis: "wavelength", window: null };
  const encode = (data) => btoa(JSON.stringify(data));
  assert.ok(decodeSpectrumShare(encode(good)));
  for (const change of [
    { v: 2 }, { lower: 0 }, { lower: 6, upper: 7 }, { upper: 2 }, { upper: 61 }, { upper: 3.5 }, { process: "glow" }, { axis: "x" },
    { window: [3, 2] }, { window: [0, 99] }, { window: [3, 3.001] }, { window: [2] }, { window: ["2", "3"] }, { window: undefined },
  ]) assert.equal(decodeSpectrumShare(encode({ ...good, ...change })), null, JSON.stringify(change));
  for (const text of ["", "%%%", "bnVsbA", "A".repeat(500)]) assert.equal(decodeSpectrumShare(text), null);
});

test("a link says which model made it; older links open, other versions are recognised and refused", () => {
  const encode = (data) => btoa(JSON.stringify(data));
  const good = { v: 1, lower: 2, upper: 3, process: "emission", axis: "wavelength", window: null };
  assert.equal(JSON.parse(atob(encodeSpectrumShare(m.initialSpectrumState()))).model, s.SPECTRUM_MODEL_VERSION);
  assert.ok(decodeSpectrumShare(encode(good)), "a link from before the model version was recorded");
  for (const change of [{ v: 2 }, { model: "hydrogen-fine-2" }]) {
    assert.equal(decodeSpectrumShare(encode({ ...good, ...change })), null);
    assert.equal(isOtherVersion(encode({ ...good, ...change })), true);
  }
  for (const text of ["", "%%%", encode(good), encode({ ...good, lower: 9 }), encode(null)]) assert.equal(isOtherVersion(text), false, text);
});

test("the whole series draws five lines one by one, and zooming makes room for more", () => {
  for (const { lower } of m.SERIES) {
    const whole = { ...m.initialSpectrumState(), lower, upper: lower + 1, window: m.seriesWindow(lower) };
    assert.equal(m.listedUpTo(whole, 900, 2.5) - lower, m.SHOWN_LINES);
    assert.ok(m.listedUpTo(m.zoomStep(whole, 2), 900, 2.5) - lower > m.SHOWN_LINES);
    assert.ok(m.listedUpTo(m.zoomToLimit(whole, lower + 6), 900, 2.5) > lower + 6);
  }
});

test("a zoom step keeps the selected line where it is, on either axis", () => {
  for (const axis of ["wavelength", "energy"]) {
    const start = { ...m.selectUpper(m.initialSpectrumState(), 5), axis };
    const energy = s.spectralLine(5, 2).photonEnergy;
    const zoomed = m.zoomStep(start, 2);
    near(m.toFraction(energy, zoomed.window, axis), m.toFraction(energy, start.window, axis), 1e-6);
    assert.deepEqual(m.showWholeSeries(zoomed).window, m.seriesWindow(2));
  }
});

test("registered as an unlisted prototype, on both addresses and never indexed", async () => {
  const { labRegistry } = await import("../lib/labs/registry.ts");
  const { readFile } = await import("node:fs/promises");
  const lab = labRegistry.find(({ id }) => id === "hydrogen-spectrum");
  assert.deepEqual([lab.number, lab.maturity, lab.visibility, lab.implementation.route], ["18", "prototype", "unlisted", "/chemistry/hydrogen-spectrum"]);
  assert.equal(labRegistry.find(({ id }) => id === "hydrogen-atom").implementation.route, "/hydrogen", "the older page keeps its own entry");
  for (const file of ["../app/chemistry/hydrogen-spectrum/page.tsx", "../app/en/chemistry/hydrogen-spectrum/page.tsx"]) {
    assert.match(await readFile(new URL(file, import.meta.url), "utf8"), /robots: \{ index: false, follow: false \}/);
  }
});
