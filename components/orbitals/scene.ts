import * as THREE from "three";
import { clearGroup, makeLine, textSprite } from "@/lib/render/primitives";
import { createRenderLoop, createViewport } from "@/lib/render/viewport";
import type { SlicePlane } from "@/lib/science/orbitals/slice";
import type { OrbitalResult } from "./compute";
import { SIGN_COLORS } from "./palette";

/** The drawn half-width in scene units; every orbital is scaled from a₀ to fit it. */
const HALF = 1.5;
const NEUTRAL = 0xa9bcc7;

export type OrbitalFrame = { halfSize: number; plane: SlicePlane; cutaway: boolean };
export type OrbitalScene = {
  setResult: (result: OrbitalResult | null) => void;
  setFrame: (frame: OrbitalFrame) => void;
  resetCamera: () => void;
  dispose: () => void;
};

/** A round tick spacing giving two to five ticks per half axis. */
export function tickStep(halfSize: number): number {
  return [0.5, 1, 2, 5, 10, 20].find((step) => halfSize / step <= 5) ?? 50;
}

/** `clearGroup` frees geometry and materials; label textures are owned here. */
function clearLabelled(group: THREE.Group) {
  group.traverse((node) => {
    if (node instanceof THREE.Sprite) node.material.map?.dispose();
  });
  clearGroup(group);
}

export function setupOrbitalScene(host: HTMLDivElement): OrbitalScene {
  const viewport = createViewport({ host, fov: 38, position: [3.1, -4.4, 2.3] });
  const { scene, renderer } = viewport;
  renderer.localClippingEnabled = true;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x51606b, 1.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(3, -4, 5);
  scene.add(key);

  const axes = new THREE.Group();
  const content = new THREE.Group();
  scene.add(axes, content);

  // One plane object, mutated in place: materials keep the reference, so no rebuild is needed.
  const cut = new THREE.Plane();
  let clipping = false;

  const buildAxes = ({ halfSize, plane }: OrbitalFrame) => {
    clearLabelled(axes);
    const scale = HALF / halfSize;
    const step = tickStep(halfSize);
    const units = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
    units.forEach((unit, axis) => {
      const across = units[axis === 2 ? 0 : 2];
      axes.add(makeLine([unit.clone().multiplyScalar(-HALF * 1.12), unit.clone().multiplyScalar(HALF * 1.12)], NEUTRAL, 0.75));
      for (let value = step; value <= halfSize; value += step) {
        for (const signed of [value, -value]) {
          const at = unit.clone().multiplyScalar(signed * scale);
          axes.add(makeLine([at.clone().addScaledVector(across, -0.03), at.clone().addScaledVector(across, 0.03)], NEUTRAL, 0.75));
        }
      }
      const name = textSprite(["x", "y", "z"][axis], "#f1f5f7", 0.36, false);
      name.position.copy(unit).multiplyScalar(HALF * 1.22);
      axes.add(name);
    });
    // The outline of the plane shown in the 2D section.
    const [u, v] = plane === "xy" ? [units[0], units[1]] : plane === "xz" ? [units[0], units[2]] : [units[1], units[2]];
    const corner = (a: number, b: number) => u.clone().multiplyScalar(a * HALF).addScaledVector(v, b * HALF);
    axes.add(makeLine([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), corner(-1, -1)], 0xffffff, 0.4));
  };

  const applyClipping = () => {
    content.traverse((node) => {
      const material = (node as THREE.Mesh).material as THREE.Material | undefined;
      if (material) material.clippingPlanes = clipping ? [cut] : null;
    });
  };

  // Drawn only when something changed: an idle orbital costs no GPU time or battery.
  let dirty = true;
  let drawnSize = "";
  const report = () => {
    host.dataset.geometries = String(renderer.info.memory.geometries);
    host.dataset.textures = String(renderer.info.memory.textures);
    host.dataset.triangles = String(renderer.info.render.triangles);
    host.dataset.points = String(renderer.info.render.points);
  };

  const stopLoop = createRenderLoop(() => {
    const moved = viewport.controls.update();
    const size = `${viewport.canvas.width}x${viewport.canvas.height}`;
    if (!moved && !dirty && size === drawnSize) return;
    dirty = false;
    drawnSize = size;
    viewport.render();
    report();
  });

  return {
    setResult(result) {
      dirty = true;
      clearGroup(content);
      if (!result) return;
      if (result.kind === "cloud") {
        const geometry = new THREE.BufferGeometry();
        const palette = { 1: new THREE.Color(SIGN_COLORS.positive), [-1]: new THREE.Color(SIGN_COLORS.negative) };
        const colors = new Float32Array(result.positions.length);
        result.signs.forEach((sign, i) => palette[sign as 1 | -1].toArray(colors, 3 * i));
        geometry.setAttribute("position", new THREE.BufferAttribute(result.positions, 3));
        geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        // Fixed screen size and equal opacity: only the number of points may encode density.
        const material = new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false });
        content.add(new THREE.Points(geometry, material));
      } else {
        for (const { positions, indices, normals, sign } of result.lobes) {
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
          geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
          geometry.setIndex(new THREE.BufferAttribute(indices, 1));
          const color = sign > 0 ? SIGN_COLORS.positive : SIGN_COLORS.negative;
          content.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide })));
        }
      }
      applyClipping();
    },
    setFrame(frame) {
      dirty = true;
      buildAxes(frame);
      content.scale.setScalar(HALF / frame.halfSize);
      // Remove the half nearest the default camera, exposing exactly the plane of the 2D section.
      cut.normal.set(frame.plane === "yz" ? -1 : 0, frame.plane === "xz" ? 1 : 0, frame.plane === "xy" ? -1 : 0);
      clipping = frame.cutaway;
      applyClipping();
    },
    resetCamera() {
      viewport.resetCamera();
      dirty = true;
    },
    dispose() {
      stopLoop();
      clearLabelled(axes);
      clearGroup(content);
      viewport.dispose();
    },
  };
}
