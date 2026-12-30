import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

import { angularDensityBound, realHarmonic, realHarmonicExpansion, sphericalHarmonic } from "../lib/science/orbitals/angular.ts";
import { containmentLevel } from "../lib/science/orbitals/containment.ts";
import { createWavefunction } from "../lib/science/orbitals/orbital.ts";
import {
  createRadialTable, cumulativeProbability, hydrogenicEnergy, meanRadius, mostProbableRadius, radialDistribution, radialNodes, radialQuantile, radialWavefunction,
} from "../lib/science/orbitals/radial.ts";
import { radialHistogram } from "../lib/science/orbitals/histogram.ts";
import { createRandom, sampleOrbital } from "../lib/science/orbitals/sampling.ts";
import { sliceOrbital } from "../lib/science/orbitals/slice.ts";
import { associatedLegendre, generalizedLaguerre } from "../lib/science/orbitals/specialFunctions.ts";
import { levelEnergy } from "../lib/science/hydrogen.ts";
import { enclosedVolume, extractIsosurface, sampleField } from "../lib/render/marchingTetrahedra.ts";
import {
  MAX_SAMPLES, ORBITAL_MODEL_VERSION, ORBITALS, SHELLS, addSamples, deriveOrbital, findOrbital, initialOrbitalState, regionRadius, reseed, slicePlaneOf, recommendedView,
} from "../models/orbitals.ts";
import { decodeOrbitalShare, encodeOrbitalShare } from "../models/orbitals-serialization.ts";
import { catalogLabs, labRegistry } from "../lib/labs/registry.ts";
import { computeOrbital, orbitalRequest } from "../components/orbitals/compute.ts";
import { scaleBar } from "../components/orbitals/scale.ts";

const reference = JSON.parse(await readFile(new URL("./fixtures/orbitals/orbital-reference-v1.json", import.meta.url), "utf8"));
const near = (actual, expected, tolerance, message = "") =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected} ± ${tolerance}, got ${actual}`);

/** ∫ f dΩ: midpoint in cosθ and φ. */
function overSphere(f, polar = 400, azimuthal = 48) {
  let sum = 0;
  for (let i = 0; i < polar; i += 1) {
    for (let j = 0; j < azimuthal; j += 1) sum += f((2 * (i + 0.5)) / polar - 1, (2 * Math.PI * (j + 0.5)) / azimuthal);
  }
  return (sum * 4 * Math.PI) / (polar * azimuthal);
}

test("illegal quantum numbers are rejected", () => {
  for (const [n, l] of [[0, 0], [1, 1], [2, -1], [1.5, 0], [NaN, 0]]) assert.throws(() => radialWavefunction(n, l, 1), RangeError);
  assert.throws(() => radialWavefunction(1, 0, 1, 0), RangeError);
  assert.throws(() => sphericalHarmonic(1, 2, 0, 0), RangeError);
  assert.throws(() => createWavefunction({ n: 3, l: 2, component: 3 }), RangeError);
  assert.throws(() => sampleOrbital({ n: 1, l: 0, component: 0 }, -1, 1), RangeError);
  assert.throws(() => containmentLevel({ n: 1, l: 0, component: 0 }, 1), RangeError);
});

test("special functions match their explicit low-order forms", () => {
  for (const x of [0, 0.7, 3.2]) {
    near(generalizedLaguerre(2, 1, x), 3 - 3 * x + (x * x) / 2, 1e-12);
    near(generalizedLaguerre(3, 0, x), 1 - 3 * x + (3 * x * x) / 2 - (x * x * x) / 6, 1e-12);
  }
  for (const x of [-0.9, 0, 0.4, 1]) {
    near(associatedLegendre(2, 0, x), (3 * x * x - 1) / 2, 1e-12);
    near(associatedLegendre(2, 1, x), 3 * x * Math.sqrt(1 - x * x), 1e-12);
    near(associatedLegendre(3, 1, x), 1.5 * (5 * x * x - 1) * Math.sqrt(1 - x * x), 1e-12);
  }
});

test("ψ agrees with the independent Python reference at every point, sign included", () => {
  assert.deepEqual(Object.keys(reference.states).sort(), ORBITALS.map(({ id }) => id).sort());
  for (const [id, state] of Object.entries(reference.states)) {
    const { n, l, component } = findOrbital(id);
    assert.deepEqual([n, l, component], [state.n, state.l, state.component], id);
    const psi = createWavefunction(findOrbital(id));
    for (const { point, value } of state.psi) near(psi(...point), value, reference.tolerances.psiAbsolute, `${id} at ${point}`);
  }
});

test("radial CDF, quantiles, nodes, ⟨r⟩ and energy agree with the reference", () => {
  const tolerance = reference.tolerances.radialAbsolute;
  for (const [id, { n, l, ...state }] of Object.entries(reference.states)) {
    const table = createRadialTable(n, l);
    near(table.integral, state.radialNormalization, 1e-9, `${id} ∫P dr`);
    for (const { radius, probability } of state.radialCdf) near(cumulativeProbability(table, radius), probability, 1e-5, `${id} F(${radius})`);
    for (const { probability, radius } of state.radialQuantiles) near(radialQuantile(table, probability), radius, 1e-4, `${id} r_${probability}`);
    const nodes = radialNodes(n, l);
    assert.equal(nodes.length, n - l - 1);
    nodes.forEach((node, i) => near(node, state.radialNodes[i], tolerance, `${id} node`));
    near(meanRadius(n, l), state.meanRadius, tolerance);
    near(hydrogenicEnergy(n), state.energyEv, tolerance);
  }
});

test("radial distributions integrate to one and give ⟨r⟩, for every n ≤ 7 and for Z = 2", () => {
  for (let n = 1; n <= 7; n += 1) {
    for (let l = 0; l < n; l += 1) {
      near(createRadialTable(n, l).integral, 1, 1e-8, `n=${n} l=${l}`);
      assert.equal(radialNodes(n, l).length, n - l - 1);
    }
  }
  near(createRadialTable(3, 1, 2).integral, 1, 1e-8);
  const { r, rMax } = createRadialTable(3, 0);
  const mean = r.reduce((sum, value) => sum + value * radialDistribution(3, 0, value), 0) * (rMax / (r.length - 1));
  near(mean, 13.5, 1e-6);
});

test("2s vanishes at 2a₀ and changes sign there; 1s peaks at a₀ in P(r) but at the nucleus in density", () => {
  near(radialNodes(2, 0)[0], 2, 1e-12);
  near(radialWavefunction(2, 0, 2), 0, 1e-15);
  assert.ok(radialWavefunction(2, 0, 1.9) > 0 && radialWavefunction(2, 0, 2.1) < 0);
  near(deriveOrbital("1s").mostProbableRadius, 1, 1e-9);
  assert.ok(radialWavefunction(1, 0, 0) > radialWavefunction(1, 0, 0.1));
});

test("energy depends on n only and matches the Bohr module", () => {
  assert.equal(deriveOrbital("2s").energyEv, deriveOrbital("2px").energyEv);
  assert.equal(deriveOrbital("3s").energyEv, deriveOrbital("3dxy").energyEv);
  for (const n of [1, 2, 3]) assert.equal(hydrogenicEnergy(n), levelEnergy(n));
  near(hydrogenicEnergy(2, 2), hydrogenicEnergy(1), 1e-12, "He⁺ n=2 equals H n=1");
});

test("complex and real harmonics are orthonormal up to l = 3", () => {
  const states = [];
  for (let l = 0; l <= 3; l += 1) for (let m = -l; m <= l; m += 1) states.push([l, m]);
  for (const [la, ma] of states) {
    for (const [lb, mb] of states) {
      const expected = la === lb && ma === mb ? 1 : 0;
      near(overSphere((c, p) => realHarmonic(la, ma, c, p) * realHarmonic(lb, mb, c, p), 200, 16), expected, 1e-3, `S ${la},${ma}|${lb},${mb}`);
      near(overSphere((c, p) => {
        const a = sphericalHarmonic(la, ma, c, p);
        const b = sphericalHarmonic(lb, mb, c, p);
        return a.re * b.re + a.im * b.im;
      }, 200, 16), expected, 1e-3, `Y ${la},${ma}|${lb},${mb}`);
    }
  }
});

test("real orbitals are the stated combinations of Y_l^±m, and p_x is not the m = +1 state", () => {
  for (const [id, { l, component, complexExpansion }] of Object.entries(reference.states)) {
    const expansion = realHarmonicExpansion(l, component);
    for (const { m, re, im } of complexExpansion) {
      const { coefficient } = expansion.find((term) => term.m === m);
      near(coefficient.re, re, 1e-12, `${id} m=${m} re`);
      near(coefficient.im, im, 1e-12, `${id} m=${m} im`);
    }
    for (const [cosTheta, phi] of [[0.3, 0.4], [-0.8, 2.9], [0.1, 5.5]]) {
      let re = 0;
      let im = 0;
      for (const { m, coefficient } of expansion) {
        const y = sphericalHarmonic(l, m, cosTheta, phi);
        re += coefficient.re * y.re - coefficient.im * y.im;
        im += coefficient.re * y.im + coefficient.im * y.re;
      }
      near(re, realHarmonic(l, component, cosTheta, phi), 1e-12, id);
      near(im, 0, 1e-12, id);
    }
  }
  // |Y₁¹|² is a ring around z, independent of φ; p_x² is not.
  const ring = (phi) => { const y = sphericalHarmonic(1, 1, 0, phi); return y.re ** 2 + y.im ** 2; };
  near(ring(0), ring(Math.PI / 2), 1e-15);
  assert.ok(realHarmonic(1, 1, 0, 0) ** 2 > 0.2 && realHarmonic(1, 1, 0, Math.PI / 2) ** 2 < 1e-30);
});

test("1s is spherical; p and d orbitals vanish on their nodal surfaces and have the right symmetry", () => {
  const psi = Object.fromEntries(ORBITALS.map((orbital) => [orbital.id, createWavefunction(orbital)]));
  near(psi["1s"](1, 2, 2), psi["1s"](0, 0, 3), 1e-15);
  near(psi["1s"](1, 2, 2), psi["1s"](-3, 0, 0), 1e-15);
  const [a, b, c] = [1.3, -2.1, 0.8];
  for (const [id, point] of [["2px", [0, b, c]], ["2py", [a, 0, c]], ["2pz", [a, b, 0]], ["3px", [0, b, c]], ["3py", [a, 0, c]], ["3pz", [a, b, 0]],
    ["3px", [6, 0, 0]], ["3py", [2, 4, 4]], ["3pz", [-4, 2, -4]], ["3dxy", [a, 0, c]], ["3dxy", [0, b, c]],
    ["3dxz", [a, b, 0]], ["3dyz", [a, 0, c]], ["3dx2-y2", [a, a, c]], ["3dx2-y2", [a, -a, c]]]) near(psi[id](...point), 0, 1e-16, id);
  near(psi["3dz2"](1, 1, 1), 0, 1e-16, "magic-angle cone");
  near(psi["2px"](a, b, c), -psi["2px"](-a, b, c), 1e-15, "p is odd");
  for (const id of ["3dz2", "3dxz", "3dyz", "3dx2-y2", "3dxy"]) near(psi[id](a, b, c), psi[id](-a, -b, -c), 1e-15, `${id} is even`);
  // Quarter turn about z, eighth turn about z, and a cyclic relabelling of the axes.
  near(psi["3dx2-y2"](a, b, c), -psi["3dx2-y2"](-b, a, c), 1e-15);
  near(psi["3dxy"](a, b, c), psi["3dx2-y2"]((a + b) * Math.SQRT1_2, (b - a) * Math.SQRT1_2, c), 1e-15);
  near(psi["3dxy"](a, b, c), psi["3dyz"](c, a, b), 1e-15);
  // Unsöld: a filled subshell is spherical.
  const shell = (x, y, z) => ["3dz2", "3dxz", "3dyz", "3dx2-y2", "3dxy"].reduce((sum, id) => sum + psi[id](x, y, z) ** 2, 0);
  near(shell(1, 2, 2), shell(3, 0, 0), 1e-15);
});

test("containment levels match the reference and 1s gives r₉₀ = 2.6612 a₀", () => {
  for (const [id, { containment }] of Object.entries(reference.states)) {
    for (const { probability, density } of containment) {
      const level = containmentLevel(findOrbital(id), probability);
      near(level.density / density, 1, reference.tolerances.containmentRelative, `${id} ${probability}`);
      assert.ok(level.probabilityError < 0.005, `${id} estimated error ${level.probabilityError}`);
    }
  }
  const { density } = containmentLevel(findOrbital("1s"), 0.9);
  near(-Math.log(density * Math.PI) / 2, 2.66116, 0.005);
});

test("seeded sampling is reproducible and seeds differ", () => {
  const orbital = findOrbital("3dz2");
  assert.deepEqual(sampleOrbital(orbital, 200, 7), sampleOrbital(orbital, 200, 7));
  assert.notDeepEqual(sampleOrbital(orbital, 200, 7).positions, sampleOrbital(orbital, 200, 8).positions);
  const random = createRandom(1);
  assert.ok(Array.from({ length: 1000 }, random).every((value) => value >= 0 && value < 1));
});

test("the point cloud follows |ψ|²: radius (Kolmogorov–Smirnov), direction (χ²), sign and containment", () => {
  const count = 20000;
  for (const orbital of ORBITALS) {
    const { n, l, component, id } = orbital;
    const { positions, signs, proposals } = sampleOrbital(orbital, count, 20261223);
    const table = createRadialTable(n, l);
    const psi = createWavefunction(orbital);
    const level = containmentLevel(orbital, 0.9);
    const radii = new Float64Array(count);
    // Equal-area direction bins: 8 in cosθ × 8 in φ.
    const observed = new Array(64).fill(0);
    let inside = 0;
    for (let i = 0; i < count; i += 1) {
      const [x, y, z] = positions.subarray(3 * i, 3 * i + 3);
      const r = Math.hypot(x, y, z);
      radii[i] = r;
      const phi = (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI);
      observed[Math.min(7, Math.floor(((z / r + 1) / 2) * 8)) * 8 + Math.min(7, Math.floor((phi / (2 * Math.PI)) * 8))] += 1;
      const value = psi(x, y, z);
      if (Math.abs(value) > 1e-9) assert.equal(Math.sign(value), signs[i], id);
      if (value * value >= level.density) inside += 1;
    }
    radii.sort();
    const ks = radii.reduce((worst, r, i) => Math.max(worst, Math.abs(cumulativeProbability(table, r) - (i + 0.5) / count)), 0);
    // 1.95/√N is the 0.1 % critical value; the seed is fixed, so this is deterministic.
    assert.ok(ks < 1.95 / Math.sqrt(count), `${id} KS ${ks}`);
    let chiSquare = 0;
    for (let bin = 0; bin < 64; bin += 1) {
      let expected = 0;
      for (let i = 0; i < 20; i += 1) {
        for (let j = 0; j < 20; j += 1) {
          const cosTheta = ((Math.floor(bin / 8) + (i + 0.5) / 20) / 8) * 2 - 1;
          expected += realHarmonic(l, component, cosTheta, (((bin % 8) + (j + 0.5) / 20) / 8) * 2 * Math.PI) ** 2;
        }
      }
      expected *= (count * 4 * Math.PI) / 64 / 400;
      chiSquare += (observed[bin] - expected) ** 2 / expected;
    }
    assert.ok(chiSquare < 103.4, `${id} χ²(63) = ${chiSquare}`); // 0.1 % critical value
    // Acceptance is exactly 1/(2l+1); 5σ of the geometric count.
    near(count / proposals, 1 / (2 * l + 1), 5 * Math.sqrt(1 / count), `${id} acceptance`);
    near(inside / count, 0.9, 5 * Math.sqrt(0.09 / count) + level.probabilityError, `${id} containment by sampling`);
  }
});

test("the angular bound used for rejection is never exceeded", () => {
  for (let l = 0; l <= 4; l += 1) {
    for (let component = -l; component <= l; component += 1) {
      for (let i = 0; i <= 40; i += 1) {
        for (let j = 0; j < 40; j += 1) assert.ok(realHarmonic(l, component, i / 20 - 1, (j * Math.PI) / 20) ** 2 <= angularDensityBound(l) * (1 + 1e-12));
      }
    }
  }
});

/** Boundary-edge count and Euler characteristic V − E + F. */
function topology({ positions, indices }) {
  const edges = new Map();
  for (let i = 0; i < indices.length; i += 3) {
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const [p, q] = [indices[i + a], indices[i + b]];
      const key = p < q ? `${p},${q}` : `${q},${p}`;
      edges.set(key, (edges.get(key) ?? 0) + (p < q ? 1 : -1));
    }
  }
  return {
    unmatched: [...edges.values()].filter((balance) => balance !== 0).length,
    euler: positions.length / 3 - edges.size + indices.length / 3,
  };
}

test("90 % surfaces are closed, consistently wound, and have the expected topology", () => {
  // χ sums 2 per sphere and 0 per torus, over the + and − surfaces.
  const expected = { "1s": [2], "2s": [2, 4], "2px": [2, 2], "3px": [4, 4], "3dz2": [4, 0], "3dxy": [4, 4], "3dx2-y2": [4, 4] };
  for (const [id, characteristics] of Object.entries(expected)) {
    const { lobes } = computeOrbital({ kind: "surface", orbital: findOrbital(id), probability: 0.9 });
    assert.deepEqual(lobes.map((lobe) => topology(lobe).euler), characteristics, id);
    for (const lobe of lobes) {
      assert.equal(topology(lobe).unmatched, 0, `${id} must be watertight`);
      assert.ok(enclosedVolume(lobe) > 0, `${id} faces outward`);
    }
  }
});

test("isosurfaces converge: the 1s sphere volume and vertex density approach the exact values", () => {
  const orbital = findOrbital("1s");
  const psi = createWavefunction(orbital);
  const exactRadius = 2.661160168917105; // Wolfram: 1 − e^(−2x)(1 + 2x + 2x²) = 0.9
  const amplitude = Math.exp(-exactRadius) / Math.sqrt(Math.PI);
  const errors = [12, 24, 48].map((cells) => {
    const mesh = extractIsosurface(sampleField(psi, 3, cells), amplitude);
    return Math.abs(enclosedVolume(mesh) / ((4 / 3) * Math.PI * exactRadius ** 3) - 1);
  });
  assert.ok(errors[1] < errors[0] / 2.5 && errors[2] < errors[1] / 2.5, `second-order convergence, got ${errors}`);
  assert.ok(errors[2] < 0.002, `${errors}`);
});

test("voxel integration over the marching grid reproduces the enclosed probability", () => {
  for (const id of ["2s", "2pz", "3dz2", "3dxy"]) {
    const orbital = findOrbital(id);
    const { density } = containmentLevel(orbital, 0.9);
    const halfSize = regionRadius(orbital, density) * 1.04;
    const cells = 72;
    const { values } = sampleField(createWavefunction(orbital), halfSize, cells);
    let sum = 0;
    for (const value of values) if (value * value >= density) sum += value * value;
    near(sum * ((2 * halfSize) / cells) ** 3, 0.9, 0.005, id);
  }
});

test("slices agree with ψ, orient axes correctly and flag nodal planes", () => {
  const slice = sliceOrbital(findOrbital("2pz"), "xz", 10, 21);
  near(slice.psi[10], createWavefunction(findOrbital("2pz"))(0, 0, 200 / 21), 1e-12, "row 0 is the top, +z");
  assert.ok(slice.psi[10] > 0 && slice.psi[20 * 21 + 10] < 0);
  assert.equal(slice.nodal, false);
  assert.equal(sliceOrbital(findOrbital("2pz"), "xy", 10, 20).nodal, true);
  assert.equal(sliceOrbital(findOrbital("2px"), "yz", 10, 20).nodal, true);
  for (const orbital of ORBITALS) assert.equal(sliceOrbital(orbital, orbital.plane, 10, 20).nodal, false, orbital.id);
});

test("the catalogue is exactly the 14 spatial orbitals with n ≤ 3, grouped by shell and subshell", () => {
  const expected = [1, 2, 3].flatMap((n) => Array.from({ length: n }, (_, l) => Array.from({ length: 2 * l + 1 }, (_, k) => `${n},${l},${k - l}`)).flat());
  assert.equal(expected.length, 14);
  assert.deepEqual(ORBITALS.map(({ n, l, component }) => `${n},${l},${component}`).sort(), expected.sort());
  assert.deepEqual(SHELLS.map(({ subshells }) => subshells.map(({ label, orbitals }) => [label, orbitals.length])),
    [[["1s", 1]], [["2s", 1], ["2p", 3]], [["3s", 1], ["3p", 3], ["3d", 5]]]);
  for (const { id, symbol } of ORBITALS) assert.ok(id.startsWith(symbol), id);
});

test("3p orbitals: normalized in space, one radial node at 6a₀ with a sign change, odd, rotations of each other", () => {
  const [px, py, pz] = ["3px", "3py", "3pz"].map((id) => createWavefunction(findOrbital(id)));
  // Direct integration over r, cosθ, φ: independent of the factorized normalization.
  for (const psi of [px, py, pz]) {
    let sum = 0;
    const [radii, polar, azimuthal, rMax] = [400, 40, 16, 60];
    for (let i = 0; i < radii; i += 1) {
      const r = ((i + 0.5) * rMax) / radii;
      for (let j = 0; j < polar; j += 1) {
        const c = (2 * (j + 0.5)) / polar - 1;
        const s = Math.sqrt(1 - c * c);
        for (let k = 0; k < azimuthal; k += 1) {
          const phi = (2 * Math.PI * (k + 0.5)) / azimuthal;
          sum += (r * psi(r * s * Math.cos(phi), r * s * Math.sin(phi), r * c)) ** 2;
        }
      }
    }
    near((sum * (rMax / radii) * (2 / polar) * 2 * Math.PI) / azimuthal, 1, 2e-3, "∫|ψ|² dV");
  }
  near(radialNodes(3, 1)[0], 6, 1e-12);
  assert.ok(pz(0, 0, 5.9) > 0 && pz(0, 0, 6.1) < 0, "positive inside the node on +z, negative outside");
  const [a, b, c] = [1.3, -2.1, 0.8];
  for (const psi of [px, py, pz]) near(psi(a, b, c), -psi(-a, -b, -c), 1e-15, "odd");
  near(px(a, b, c), py(c, a, b), 1e-15);
  near(px(a, b, c), pz(b, c, a), 1e-15);
  const shell = (x, y, z) => px(x, y, z) ** 2 + py(x, y, z) ** 2 + pz(x, y, z) ** 2;
  near(shell(1, 2, 2), shell(3, 0, 0), 1e-15, "Unsöld");
});

test("orbitals of one subshell share the radial distribution, in theory and in the samples", () => {
  const count = 20000;
  for (const subshell of SHELLS.flatMap(({ subshells }) => subshells).filter(({ l }) => l > 0)) {
    const derived = subshell.orbitals.map(({ id }) => deriveOrbital(id));
    const sorted = subshell.orbitals.map((orbital, i) => sampleOrbital(orbital, count, 100 + i).radii.sort());
    for (let i = 1; i < derived.length; i += 1) {
      for (const r of [0.5, 2, 6, 11]) assert.equal(derived[i].distribution(r), derived[0].distribution(r));
      // Two-sample Kolmogorov–Smirnov on independent seeds; 1.95·√(2/N) is the 0.1 % critical value.
      let [p, q, worst] = [0, 0, 0];
      while (p < count && q < count) {
        if (sorted[0][p] <= sorted[i][q]) p += 1; else q += 1;
        worst = Math.max(worst, Math.abs(p - q) / count);
      }
      assert.ok(worst < 1.95 * Math.sqrt(2 / count), `${subshell.orbitals[i].id} KS ${worst}`);
    }
  }
});

test("adding samples in steps equals taking them at once, and each step is itself a fair sample", () => {
  for (const id of ["1s", "3px", "3dz2"]) {
    const orbital = findOrbital(id);
    const { n, l } = orbital;
    const whole = sampleOrbital(orbital, 20000, 5);
    for (const count of [0, 1, 777, 10000]) {
      const part = sampleOrbital(orbital, count, 5);
      assert.deepEqual(part.positions, whole.positions.subarray(0, 3 * count), `${id} first ${count}`);
      assert.deepEqual(part.signs, whole.signs.subarray(0, count));
      assert.deepEqual(part.radii, whole.radii.subarray(0, count));
    }
    // The later increments, not only the first, follow P(r).
    const table = createRadialTable(n, l);
    for (let start = 0; start < 20000; start += 5000) {
      const radii = whole.radii.slice(start, start + 5000).sort();
      const ks = radii.reduce((worst, r, i) => Math.max(worst, Math.abs(cumulativeProbability(table, r) - (i + 0.5) / 5000)), 0);
      assert.ok(ks < 1.95 / Math.sqrt(5000), `${id} increment at ${start}: KS ${ks}`);
    }
    // No memory between successive draws: lag-1 correlation of distance, 4σ.
    const { radii } = whole;
    const mean = meanRadius(n, l);
    let [covariance, variance] = [0, 0];
    for (let i = 1; i < radii.length; i += 1) {
      covariance += (radii[i] - mean) * (radii[i - 1] - mean);
      variance += (radii[i] - mean) ** 2;
    }
    near(covariance / variance, 0, 4 / Math.sqrt(20000), `${id} lag-1 correlation`);
  }
});

test("the radial histogram is normalized, uses only the samples taken, and its error falls like 1/√N", () => {
  const { table, autoHalfSize } = deriveOrbital("3px");
  const total = 100000;
  const distances = { 100: [], 10000: [] };
  for (let seed = 1; seed <= 6; seed += 1) {
    const { radii } = sampleOrbital(findOrbital("3px"), total, seed);
    for (const count of [1, 100, 10000, total]) {
      const { density, width, outside, distance } = radialHistogram(radii, count, autoHalfSize, 40, table);
      near(density.reduce((sum, value) => sum + value * width, 0) + outside / count, 1, 1e-12, `N=${count}`);
      assert.ok(distance >= 0 && distance <= 1);
      if (count === total) {
        // Each bin within 5σ of its binomial expectation.
        for (let bin = 0; bin < 40; bin += 1) {
          const p = cumulativeProbability(table, (bin + 1) * width) - cumulativeProbability(table, bin * width);
          near(density[bin] * width, p, 5 * Math.sqrt((p * (1 - p)) / total) + 1e-9, `bin ${bin}`);
        }
      }
      distances[count]?.push(distance);
    }
  }
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const ratio = mean(distances[100]) / mean(distances[10000]);
  assert.ok(ratio > 7 && ratio < 13, `100× the samples should cut the distance about 10×, got ${ratio}`);
  assert.equal(radialHistogram(new Float32Array(5), 0, 10, 40, table).distance, null);
  assert.throws(() => radialHistogram(new Float32Array(5), 6, 10, 40, table), RangeError);
});

test("display choices never reach the computation, so they cannot change the sampled data", () => {
  const state = { ...initialOrbitalState(), orbitalId: "3px" };
  const request = orbitalRequest(state);
  for (const change of [{ signed: true }, { total: 5 }, { theory: false }, { plane: "yz" }, { scale: "log" }, { size: "fixed" }, { cutaway: true }, { rate: 10 }]) {
    assert.deepEqual(orbitalRequest({ ...state, ...change }), request, JSON.stringify(change));
  }
  const before = computeOrbital(request);
  computeOrbital(orbitalRequest({ ...state, view: "surface" }));
  const after = computeOrbital(orbitalRequest({ ...state, signed: true }));
  assert.deepEqual([after.positions, after.signs, after.radii], [before.positions, before.signs, before.radii]);
  assert.notDeepEqual(orbitalRequest(reseed(state)), request);
});

test("model state: defaults, sample limit, and slice planes that follow or stay", () => {
  const state = initialOrbitalState();
  assert.deepEqual([state.view, state.signed, state.containment], ["cloud", false, 0.9]);
  assert.equal(addSamples({ ...state, total: 0 }, 1).total, 1);
  assert.equal(addSamples({ ...state, total: MAX_SAMPLES - 3 }, 1000).total, MAX_SAMPLES);
  assert.equal(slicePlaneOf({ ...state, orbitalId: "3dxy" }), "xy");
  assert.equal(slicePlaneOf({ ...state, orbitalId: "3dxy", plane: "xz" }), "xz");
  assert.throws(() => findOrbital("9z"), RangeError);
});

test("the 3D surface and the 2D section show the same boundary", () => {
  for (const id of ["2s", "2px", "3px", "3pz", "3dz2", "3dxy"]) {
    const orbital = findOrbital(id);
    const { lobes, level } = computeOrbital({ kind: "surface", orbital, probability: 0.9 });
    const halfSize = regionRadius(orbital, level.density) * 1.04;
    const pixels = 400;
    const slice = sliceOrbital(orbital, orbital.plane, halfSize, pixels);
    const [u, v, normal] = { xy: [0, 1, 2], xz: [0, 2, 1], yz: [1, 2, 0] }[orbital.plane];
    const pixel = (2 * halfSize) / pixels;
    const inside = (row, column) => slice.psi[row * pixels + column] ** 2 >= level.density;
    let [checked, matched] = [0, 0];
    for (const { positions } of lobes) {
      for (let i = 0; i < positions.length; i += 3) {
        // Vertices lying on the section plane must sit on its contour, within two pixels.
        if (Math.abs(positions[i + normal]) > 1e-6 * halfSize) continue;
        const column = Math.floor((positions[i + u] + halfSize) / pixel);
        const row = Math.floor((halfSize - positions[i + v]) / pixel);
        const around = [];
        for (let dr = -2; dr <= 2; dr += 1) for (let dc = -2; dc <= 2; dc += 1) around.push(inside(row + dr, column + dc));
        checked += 1;
        if (around.includes(true) && around.includes(false)) matched += 1;
      }
    }
    assert.ok(checked > 50, `${id}: only ${checked} vertices on the plane`);
    assert.equal(matched, checked, id);
  }
});

test("layering: orbital science imports only science, the extractor imports nothing", async () => {
  const directory = new URL("../lib/science/orbitals/", import.meta.url);
  for (const file of await readdir(directory)) {
    assert.doesNotMatch(await readFile(new URL(file, directory), "utf8"), /from "(three|react|.*(render|models|components))/, file);
  }
  assert.doesNotMatch(await readFile(new URL("../lib/render/marchingTetrahedra.ts", import.meta.url), "utf8"), /^import /m);
  assert.doesNotMatch(await readFile(new URL("../models/orbitals.ts", import.meta.url), "utf8"), /from "(three|react|.*(render|components))/);
});

test("most probable radii are solved, not read off a grid", () => {
  // Closed forms: r = n² for l = n − 1, 3 + √5 for 2s; 3s is the largest root of a cubic, solved independently.
  const exact = { "1s": 1, "2s": 3 + Math.sqrt(5), "2px": 4, "3s": 13.074032828, "3px": 12, "3dz2": 9 };
  for (const [id, radius] of Object.entries(exact)) {
    const { mostProbableRadius: found, distribution, distributionPeak } = deriveOrbital(id);
    assert.ok(Math.abs(found - radius) < 1e-8, `${id}: ${found}`);
    assert.equal(distributionPeak, distribution(found));
  }
  assert.equal(deriveOrbital("2s").mostProbableRadius.toFixed(2), "5.24");
  // Beyond the catalogue: no radius on a fine scan does better, and distance scales as 1/Z.
  for (let n = 1; n <= 7; n += 1) for (let l = 0; l < n; l += 1) {
    const peak = mostProbableRadius(n, l);
    const top = radialDistribution(n, l, peak);
    for (let r = 0; r < 150; r += 0.05) assert.ok(radialDistribution(n, l, r) <= top * (1 + 1e-12), `n=${n} l=${l} r=${r}`);
    assert.ok(Math.abs(mostProbableRadius(n, l, 2) * 2 - peak) < 1e-9);
  }
});

test("a share link round-trips every field, and anything unreadable is refused whole", () => {
  const camera = { azimuth: -0.78540, polar: 0.95532, zoom: 1.44, target: [0.1, -0.2, 0.3] };
  for (const { id } of ORBITALS) {
    const state = {
      orbitalId: id, view: "surface", signed: true, containment: 0.95, total: 20301, seed: 7, rate: 10000,
      theory: false, plane: "yz", scale: "log", size: "fixed", cutaway: true, outline: false,
    };
    assert.deepEqual(Object.keys(state).sort(), Object.keys(initialOrbitalState()).sort());
    const text = encodeOrbitalShare({ state, camera });
    assert.match(text, /^[\w-]+$/);
    assert.deepEqual(decodeOrbitalShare(text), { state, camera });
  }
  assert.deepEqual(decodeOrbitalShare(encodeOrbitalShare({ state: initialOrbitalState(), camera: null })), { state: initialOrbitalState(), camera: null });

  const good = JSON.parse(atob(encodeOrbitalShare({ state: initialOrbitalState(), camera })));
  const read = (change) => decodeOrbitalShare(btoa(JSON.stringify(change(structuredClone(good)))));
  assert.ok(read((data) => data));
  for (const [field, value] of [["orbitalId", "4s"], ["view", "x"], ["signed", 1], ["containment", 0.8], ["total", -1], ["total", 1.5], ["total", MAX_SAMPLES + 1], ["seed", 0], ["rate", 7], ["plane", "zz"], ["size", null], ["outline", undefined]]) {
    assert.equal(read((data) => { data.state[field] = value; return data; }), null, `${field} = ${value}`);
  }
  for (const [field, value] of [["zoom", 100], ["polar", 9], ["azimuth", null], ["target", [0, 0]], ["target", [0, 0, "1"]]]) {
    assert.equal(read((data) => { data.camera[field] = value; return data; }), null, `camera ${field} = ${value}`);
  }
  assert.equal(read((data) => ({ ...data, v: 2 })), null);
  assert.equal(read((data) => ({ ...data, model: "another" })), null, "other versions draw other points");
  assert.equal(read((data) => ({ ...data, camera: undefined })), null);
  for (const text of ["", "%%%", "abc", btoa("null"), "A".repeat(5000)]) assert.equal(decodeOrbitalShare(text), null);
});

test("the lab is registered as an unlisted prototype: noindex, and absent from catalog and sitemap", async () => {
  const lab = labRegistry.find(({ id }) => id === "atomic-orbitals");
  assert.deepEqual([lab.number, lab.subject, lab.maturity, lab.visibility], ["17", "chemistry", "prototype", "unlisted"]);
  assert.deepEqual(lab.implementation, { app: "kakau-lab", route: "/chemistry/orbitals" });
  assert.equal(catalogLabs().includes(lab), false);
  const { default: worker } = await import(new URL("../dist/server/index.js", import.meta.url).href);
  const get = (path) => worker.fetch(new Request(`http://localhost${path}`), { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
  for (const query of ["", "?s=broken"]) {
    const page = await get(`/chemistry/orbitals${query}`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
    assert.match(html, /<link rel="canonical" href="[^"?]*\/chemistry\/orbitals"/);
    assert.match(html, /尚未經教師審查/);
    assert.match(html, new RegExp(ORBITAL_MODEL_VERSION));
    assert.equal(html.includes("分享連結無法讀取"), query !== "");
  }
  assert.equal((await get("/atomic-orbitals-poc")).status, 404);
  for (const path of ["/sitemap.xml", "/", "/en"]) assert.doesNotMatch(await (await get(path)).text(), /orbitals/);
});

test("the recommended direction nearly faces the lobes and leaves all three axes readable", () => {
  const radians = Math.PI / 180;
  for (const orbital of ORBITALS) {
    const { azimuth, polar } = recommendedView(orbital);
    const [a, p] = [azimuth * radians, polar * radians];
    const towards = { x: Math.sin(p) * Math.cos(a), y: Math.sin(p) * Math.sin(a), z: Math.cos(p) };
    for (const component of Object.values(towards)) assert.ok(Math.abs(component) < 0.95, `${orbital.id} looks along an axis`);
    const normal = { xy: "z", xz: "y", yz: "x" }[orbital.plane];
    if (orbital.l > 0) assert.ok(Math.abs(towards[normal]) > Math.cos(35 * radians), `${orbital.id} is seen too obliquely`);
  }
});

test("the scale bar is a round length that fits, whatever the zoom", () => {
  for (let pixelsPerBohr = 1; pixelsPerBohr < 1500; pixelsPerBohr *= 1.13) {
    const pixels = scaleBar(pixelsPerBohr) * pixelsPerBohr;
    assert.ok(pixels <= 110 && pixels > 40, `${pixelsPerBohr} px per a0 gives ${pixels} px`);
  }
});
