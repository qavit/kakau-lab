import * as THREE from "three";
import { arrowDims, type ArrowSize, type Vec3 } from "./math.ts";

export interface Arrow {
  object: THREE.Group;
  /** Tail at `origin`, pointing along `vector` (both in world units). Hidden when the vector is near zero. */
  set: (origin: Vec3, vector: Vec3) => void;
  setColor: (color: string) => void;
}

/** A solid world-space vector: it projects correctly from every camera. Sizes are world units. */
export function createArrow(options: { color?: string; radius?: number; headLength?: number; headRadius?: number; min?: number; opacity?: number } = {}): Arrow {
  const radius = options.radius ?? 0.02;
  const size: ArrowSize = { radius, headLength: options.headLength ?? radius * 8, headRadius: options.headRadius ?? radius * 3, min: options.min ?? radius };
  const opacity = options.opacity ?? 1;
  const material = new THREE.MeshBasicMaterial({ color: options.color ?? "#ffffff", transparent: opacity < 1, opacity });
  // unit geometries along +y, standing on the origin
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0), material);
  const head = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 20).translate(0, 0.5, 0), material);
  const object = new THREE.Group();
  object.add(shaft, head);
  object.visible = false;
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  return {
    object,
    set(origin, vector) {
      const length = Math.hypot(...vector);
      const d = arrowDims(length, size);
      object.visible = d !== null;
      if (!d) return;
      object.position.set(...origin);
      object.quaternion.setFromUnitVectors(up, dir.set(...vector).divideScalar(length));
      shaft.scale.set(d.shaftRadius, d.shaft, d.shaftRadius);
      head.scale.set(d.headRadius, d.headLength, d.headRadius);
      head.position.y = d.shaft;
    },
    setColor(color) { material.color.set(color); },
  };
}
