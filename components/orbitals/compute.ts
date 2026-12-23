/** The heavy work behind the 3D view, callable from a worker, from the main thread, or from a test. */
import { containmentLevel, type ContainmentLevel } from "../../lib/science/orbitals/containment.ts";
import { createWavefunction, type RealOrbital } from "../../lib/science/orbitals/orbital.ts";
import { sampleOrbital } from "../../lib/science/orbitals/sampling.ts";
import { extractIsosurface, fieldNormals, sampleField, type SurfaceMesh } from "../../lib/render/marchingTetrahedra.ts";
import { MAX_SAMPLES, findOrbital, regionRadius, type OrbitalState } from "../../models/orbitals.ts";

export const SURFACE_CELLS = 72;

export type CloudRequest = { kind: "cloud"; orbital: RealOrbital; count: number; seed: number };
export type SurfaceRequest = { kind: "surface"; orbital: RealOrbital; probability: number; cells?: number };
export type OrbitalRequest = CloudRequest | SurfaceRequest;

export type Lobe = SurfaceMesh & { normals: Float32Array; sign: 1 | -1 };
export type CloudResult = { kind: "cloud"; positions: Float32Array; signs: Int8Array; radii: Float32Array; ms: number };
export type SurfaceResult = { kind: "surface"; lobes: Lobe[]; level: ContainmentLevel; ms: number };
export type OrbitalResult = CloudResult | SurfaceResult;

/**
 * What the 3D view needs computed. The cloud always holds every draw up to the limit; the experiment shows
 * a growing prefix of it. Sign colouring, sample count, slice, scale and camera are deliberately not part
 * of the request: none of them can change the sampled data.
 */
export function orbitalRequest({ orbitalId, view, seed, containment }: OrbitalState): OrbitalRequest {
  const { n, l, component } = findOrbital(orbitalId);
  const orbital = { n, l, component };
  return view === "cloud"
    ? { kind: "cloud", orbital, count: MAX_SAMPLES, seed }
    : { kind: "surface", orbital, probability: containment };
}

export function computeOrbital(request: OrbitalRequest): OrbitalResult {
  const start = performance.now();
  if (request.kind === "cloud") {
    const { positions, signs, radii } = sampleOrbital(request.orbital, request.count, request.seed);
    return { kind: "cloud", positions, signs, radii, ms: performance.now() - start };
  }
  const { orbital, probability, cells = SURFACE_CELLS } = request;
  const level = containmentLevel(orbital, probability);
  const wavefunction = createWavefunction(orbital);
  const halfSize = regionRadius(orbital, level.density) * 1.04;
  const grid = sampleField(wavefunction, halfSize, cells);
  const lobes = ([1, -1] as const)
    .map((sign) => ({ sign, mesh: extractIsosurface(grid, level.amplitude, sign) }))
    .filter(({ mesh }) => mesh.indices.length > 0)
    .map(({ sign, mesh }) => ({ ...mesh, sign, normals: fieldNormals(mesh, wavefunction, halfSize * 1e-4, sign) }));
  return { kind: "surface", lobes, level, ms: performance.now() - start };
}

/** Buffers to hand over instead of copying when posting a result. */
export function transferables(result: OrbitalResult): ArrayBuffer[] {
  const arrays = result.kind === "cloud"
    ? [result.positions, result.signs, result.radii]
    : result.lobes.flatMap(({ positions, indices, normals }) => [positions, indices, normals]);
  return arrays.map((array) => array.buffer as ArrayBuffer);
}
