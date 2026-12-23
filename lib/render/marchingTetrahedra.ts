/**
 * Isosurface extraction from a scalar field on a cubic grid, by marching tetrahedra.
 *
 * Each cube is split into six tetrahedra around its main diagonal. The split matches across shared
 * faces and a tetrahedron has no ambiguous sign pattern, so surfaces that stay inside the grid come out
 * closed, which classic 15-case marching cubes does not guarantee. Vertices are welded per grid edge.
 * Pure typed-array arithmetic with no Three.js import, so it can run in a worker.
 */
export type ScalarField = (x: number, y: number, z: number) => number;

export type SurfaceMesh = { positions: Float32Array; indices: Uint32Array };

/** Samples of `field` at (cells + 1)³ points covering [−halfSize, halfSize]³, x fastest. */
export type FieldGrid = { values: Float32Array; cells: number; halfSize: number };

export function sampleField(field: ScalarField, halfSize: number, cells: number): FieldGrid {
  if (!Number.isInteger(cells) || cells < 1) throw new RangeError(`cells must be a positive integer, got ${cells}`);
  const side = cells + 1;
  const step = (2 * halfSize) / cells;
  const values = new Float32Array(side ** 3);
  let index = 0;
  for (let k = 0; k < side; k += 1) {
    for (let j = 0; j < side; j += 1) {
      for (let i = 0; i < side; i += 1) {
        values[index] = field(i * step - halfSize, j * step - halfSize, k * step - halfSize);
        index += 1;
      }
    }
  }
  return { values, cells, halfSize };
}

/** Corner bit order: 1 = +x, 2 = +y, 4 = +z. Six paths from corner 0 to corner 7. */
const TETRAHEDRA = [[0, 1, 3, 7], [0, 3, 2, 7], [0, 2, 6, 7], [0, 6, 4, 7], [0, 4, 5, 7], [0, 5, 1, 7]] as const;

/**
 * Triangles of the surface field = level, wound so their front face looks toward lower values.
 * For the negative lobe of a signed field, pass `sign = −1` to extract −field = level.
 */
export function extractIsosurface(grid: FieldGrid, level: number, sign: 1 | -1 = 1): SurfaceMesh {
  const { values, cells, halfSize } = grid;
  const side = cells + 1;
  const step = (2 * halfSize) / cells;
  const total = side ** 3;
  const offsets = Array.from({ length: 8 }, (_, bit) => (bit & 1) + ((bit >> 1) & 1) * side + ((bit >> 2) & 1) * side * side);
  const positions: number[] = [];
  const indices: number[] = [];
  const welded = new Map<number, number>();

  const vertexOn = (a: number, b: number) => {
    const low = Math.min(a, b);
    const high = Math.max(a, b);
    const key = low * total + high;
    const existing = welded.get(key);
    if (existing !== undefined) return existing;
    const start = sign * values[low];
    // Kept off the grid points, so a corner lying exactly on the level cannot create zero-area faces.
    const t = Math.min(0.999, Math.max(0.001, (level - start) / (sign * values[high] - start)));
    const coordinate = (divisor: number) => {
      const from = Math.floor(low / divisor) % side;
      const to = Math.floor(high / divisor) % side;
      return (from + (to - from) * t) * step - halfSize;
    };
    const index = positions.length / 3;
    positions.push(coordinate(1), coordinate(side), coordinate(side * side));
    welded.set(key, index);
    return index;
  };

  for (let k = 0; k < cells; k += 1) {
    for (let j = 0; j < cells; j += 1) {
      for (let i = 0; i < cells; i += 1) {
        const base = i + j * side + k * side * side;
        let mask = 0;
        for (let bit = 0; bit < 8; bit += 1) if (sign * values[base + offsets[bit]] >= level) mask |= 1 << bit;
        if (mask === 0 || mask === 255) continue;
        for (const tetrahedron of TETRAHEDRA) {
          const inside: number[] = [];
          const outside: number[] = [];
          for (const corner of tetrahedron) (mask & (1 << corner) ? inside : outside).push(corner);
          if (!inside.length || !outside.length) continue;
          const vertex = (a: number, b: number) => vertexOn(base + offsets[a], base + offsets[b]);
          const loop =
            inside.length === 1
              ? outside.map((corner) => vertex(inside[0], corner))
              : outside.length === 1
                ? inside.map((corner) => vertex(corner, outside[0]))
                : [vertex(inside[0], outside[0]), vertex(inside[0], outside[1]), vertex(inside[1], outside[1]), vertex(inside[1], outside[0])];
          // Orient by the corners themselves: outward is from the inside corners to the outside ones.
          const centre = (corners: number[], bit: number) =>
            corners.reduce((sum, corner) => sum + ((corner >> bit) & 1), 0) / corners.length;
          const outward = [0, 1, 2].map((bit) => centre(outside, bit) - centre(inside, bit));
          const at = (v: number, axis: number) => positions[3 * loop[v] + axis];
          const u = [0, 1, 2].map((axis) => at(1, axis) - at(0, axis));
          const v = [0, 1, 2].map((axis) => at(2, axis) - at(0, axis));
          const facing =
            (u[1] * v[2] - u[2] * v[1]) * outward[0] + (u[2] * v[0] - u[0] * v[2]) * outward[1] + (u[0] * v[1] - u[1] * v[0]) * outward[2];
          if (facing < 0) loop.reverse();
          indices.push(loop[0], loop[1], loop[2]);
          if (loop.length === 4) indices.push(loop[0], loop[2], loop[3]);
        }
      }
    }
  }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}

/** Unit normals pointing toward lower `sign · field`, from central differences of the field itself. */
export function fieldNormals(mesh: SurfaceMesh, field: ScalarField, delta: number, sign: 1 | -1 = 1): Float32Array {
  const normals = new Float32Array(mesh.positions.length);
  for (let i = 0; i < normals.length; i += 3) {
    const x = mesh.positions[i];
    const y = mesh.positions[i + 1];
    const z = mesh.positions[i + 2];
    const gx = field(x + delta, y, z) - field(x - delta, y, z);
    const gy = field(x, y + delta, z) - field(x, y - delta, z);
    const gz = field(x, y, z + delta) - field(x, y, z - delta);
    const scale = -sign / (Math.hypot(gx, gy, gz) || 1);
    normals[i] = gx * scale;
    normals[i + 1] = gy * scale;
    normals[i + 2] = gz * scale;
  }
  return normals;
}

/** Volume enclosed by a closed, outward-wound mesh (divergence theorem). */
export function enclosedVolume({ positions: p, indices }: SurfaceMesh): number {
  let six = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i];
    const b = 3 * indices[i + 1];
    const c = 3 * indices[i + 2];
    six += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1])
      + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2])
      + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return six / 6;
}
