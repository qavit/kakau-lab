/** The heavy work behind the 3D view, callable from a worker, from the main thread, or from a test. */
import { containmentLevel, type ContainmentLevel } from "../../lib/science/orbitals/containment.ts";
import { createWavefunction, type RealOrbital } from "../../lib/science/orbitals/orbital.ts";
import { sampleOrbital } from "../../lib/science/orbitals/sampling.ts";
import { extractIsosurface, fieldNormals, sampleField, type SurfaceMesh } from "../../lib/render/marchingTetrahedra.ts";
import { regionRadius } from "../../models/orbitals.ts";

export const SURFACE_CELLS = 72;

export type CloudRequest = { kind: "cloud"; orbital: RealOrbital; count: number; seed: number };
export type SurfaceRequest = { kind: "surface"; orbital: RealOrbital; probability: number; cells?: number };
export type OrbitalRequest = CloudRequest | SurfaceRequest;

export type Lobe = SurfaceMesh & { normals: Float32Array; sign: 1 | -1 };
export type CloudResult = { kind: "cloud"; positions: Float32Array; signs: Int8Array; ms: number };
export type SurfaceResult = { kind: "surface"; lobes: Lobe[]; level: ContainmentLevel; ms: number };
export type OrbitalResult = CloudResult | SurfaceResult;

export function computeOrbital(request: OrbitalRequest): OrbitalResult {
  const start = performance.now();
  if (request.kind === "cloud") {
    const { positions, signs } = sampleOrbital(request.orbital, request.count, request.seed);
    return { kind: "cloud", positions, signs, ms: performance.now() - start };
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
    ? [result.positions, result.signs]
    : result.lobes.flatMap(({ positions, indices, normals }) => [positions, indices, normals]);
  return arrays.map((array) => array.buffer as ArrayBuffer);
}
