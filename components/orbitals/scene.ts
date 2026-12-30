import * as THREE from "three";
import type { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { clearGroup, makeWideLine, textSprite } from "@/lib/render/primitives";
import { createRenderLoop, createViewport } from "@/lib/render/viewport";
import type { SlicePlane } from "@/lib/science/orbitals/slice";
import type { ViewDirection } from "@/models/orbitals";
import { ZOOM_RANGE, type OrbitalCamera } from "@/models/orbitals-serialization";
import type { OrbitalResult } from "./compute";
import { PROBABILITY_COLOR, SIGN_COLORS } from "./palette";
import { sampleSize, tickStep } from "./scale";

/** The drawn half-width in scene units; every orbital is scaled from a₀ to fit it. */
const HALF = 1.5;
const AXIS = 0xc3d2da;
const DISTANCE = 20;
/** Scene units along the shorter side of the view at zoom 1: the axes plus room for their labels. */
const SPAN = 4.3;
const AXIS_END = HALF * 1.18;
/** Axis labels: sprite height, gap beyond the arrow and distance kept from the edges, in CSS pixels. */
const LABEL = { size: 52, gap: 15, edge: 18, bottom: 46 };
/** Top-left corner taken by the zoom buttons, in CSS pixels: labels stay below it. */
const TOOLS = { width: 118, height: 74 };

export type OrbitalFrame = { halfSize: number; plane: SlicePlane; cutaway: boolean; outline: boolean };
export type CameraView = "iso" | SlicePlane;
export type OrbitalScene = {
  setResult: (result: OrbitalResult | null) => void;
  /** Shows the first `count` draws of the current cloud. */
  setSampleCount: (count: number) => void;
  setSigned: (signed: boolean) => void;
  setFrame: (frame: OrbitalFrame) => void;
  /** Turns the camera, keeping its zoom. */
  setView: (view: CameraView | ViewDirection) => void;
  /** Keyboard counterpart of dragging and scrolling; angles in radians. */
  nudge: (azimuth: number, polar: number, zoom: number) => void;
  /** Default direction, centre and zoom. */
  resetCamera: () => void;
  /** Exact position, for a share link. */
  camera: () => OrbitalCamera;
  setCamera: (camera: OrbitalCamera) => void;
  dispose: () => void;
};

/**
 * Azimuth from +x and polar angle from +z of the camera. Each axis view shows its plane as the 2D section
 * does (first letter to the right, second up). Exactly polar would leave "up" undefined, hence the 1e-4.
 */
const VIEWS: Record<CameraView, readonly [azimuth: number, polar: number]> = {
  iso: [-Math.PI / 4, Math.acos(1 / Math.sqrt(3))],
  xy: [-Math.PI / 2, 1e-4],
  xz: [-Math.PI / 2, Math.PI / 2],
  yz: [0, Math.PI / 2],
};
const direction = (azimuth: number, polar: number) =>
  new THREE.Vector3(Math.sin(polar) * Math.cos(azimuth), Math.sin(polar) * Math.sin(azimuth), Math.cos(polar));

/** White disc: round dots instead of WebGL's square points. */
function discTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.arc(16, 16, 15, 0, 2 * Math.PI);
  context.fill();
  return new THREE.CanvasTexture(canvas);
}

/** `clearGroup` frees geometry and materials; label textures are owned here. */
function clearLabelled(group: THREE.Group) {
  group.traverse((node) => {
    if (node instanceof THREE.Sprite) node.material.map?.dispose();
  });
  clearGroup(group);
}

export type SceneCallbacks = {
  /** Receives the drawn CSS pixels per a₀ whenever they change. */
  scale: (pixelsPerBohr: number) => void;
  /** Whether a plain wheel zooms. Otherwise it scrolls the page and only Ctrl/⌘ + wheel zooms. */
  wheelAlways: () => boolean;
  /** The graphics context went away (true) or came back (false). */
  lost: (lost: boolean) => void;
};

/** Throws when WebGL is unavailable. */
export function setupOrbitalScene(host: HTMLDivElement, callbacks: SceneCallbacks): OrbitalScene {
  const wideLines: LineMaterial[] = [];
  // Orthographic: an orbital's drawn size never depends on its depth, so shapes and scales compare fairly.
  let dirty = true;
  let draw: (() => void) | null = null;
  const viewport = createViewport({
    host, orthographicSpan: SPAN, onResize: () => draw?.(), position: direction(...VIEWS.iso).multiplyScalar(DISTANCE).toArray(), lineMaterials: () => wideLines,
  });
  const { scene, renderer, camera, controls } = viewport;
  [controls.minZoom, controls.maxZoom] = ZOOM_RANGE;
  // Wheel and drag handlers advance the controls themselves, so the loop alone could miss a change.
  controls.addEventListener("change", () => { dirty = true; });
  // Seen on the host before the controls see it on the canvas, which would otherwise swallow page scrolling.
  const wheel = (event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey && !callbacks.wheelAlways()) event.stopPropagation();
  };
  host.addEventListener("wheel", wheel, { capture: true, passive: true });
  let lost = false;
  const setLost = (value: boolean) => {
    lost = value;
    dirty = true;
    callbacks.lost(value);
  };
  const onLost = () => setLost(true);
  const onRestored = () => setLost(false);
  renderer.domElement.addEventListener("webglcontextlost", onLost);
  renderer.domElement.addEventListener("webglcontextrestored", onRestored);
  renderer.localClippingEnabled = true;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x51606b, 1.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(3, -4, 5);
  scene.add(key);

  const disc = discTexture();
  const axes = new THREE.Group();
  const content = new THREE.Group();
  scene.add(axes, content);
  let labels: Array<{ sprite: THREE.Sprite; unit: THREE.Vector3 }> = [];

  // One plane object, mutated in place: materials keep the reference, so no rebuild is needed.
  const cut = new THREE.Plane();
  let clipping = false;
  let signed = false;
  let samples = 0;
  let halfSize = 1;

  const line = (points: THREE.Vector3[], opacity: number, width: number, color = AXIS) => {
    const wide = makeWideLine(points, color, opacity, false, wideLines);
    wide.material.linewidth = width;
    axes.add(wide);
  };
  const buildAxes = ({ plane, outline }: OrbitalFrame) => {
    clearLabelled(axes);
    wideLines.length = 0;
    labels = [];
    const scale = HALF / halfSize;
    const step = tickStep(halfSize);
    const units = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
    units.forEach((unit, axis) => {
      const across = units[axis === 2 ? 0 : 2];
      const end = unit.clone().multiplyScalar(HALF * 1.14);
      line([new THREE.Vector3(), end], 0.95, 2);
      line([new THREE.Vector3(), end.clone().negate()], 0.5, 1.25);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.12, 16), new THREE.MeshBasicMaterial({ color: AXIS }));
      cone.position.copy(end);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);
      axes.add(cone);
      const ticks: THREE.Vector3[][] = [];
      for (let value = step; value <= halfSize; value += step) {
        for (const at of [unit.clone().multiplyScalar(value * scale), unit.clone().multiplyScalar(-value * scale)]) {
          ticks.push([at.clone().addScaledVector(across, -0.035), at.clone().addScaledVector(across, 0.035)]);
        }
      }
      for (const tick of ticks) line(tick, 0.8, 1.25);
      const sprite = textSprite(["x", "y", "z"][axis], "#ffffff", 0.52, false);
      sprite.renderOrder = 1;
      axes.add(sprite);
      labels.push({ sprite, unit });
    });
    // The outline of the plane shown in the 2D section.
    const [u, v] = plane === "xy" ? [units[0], units[1]] : plane === "xz" ? [units[0], units[2]] : [units[1], units[2]];
    const corner = (a: number, b: number) => u.clone().multiplyScalar(a * HALF).addScaledVector(v, b * HALF);
    if (outline) line([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), corner(-1, -1)], 0.4, 1, 0xffffff);
    viewport.syncLineMaterials();
  };

  const applyClipping = () => {
    content.traverse((node) => {
      const material = (node as THREE.Mesh).material as THREE.Material | undefined;
      if (material) material.clippingPlanes = clipping ? [cut] : null;
    });
  };
  const applySamples = () => {
    for (const node of content.children) {
      if (!(node instanceof THREE.Points)) continue;
      node.geometry.setDrawRange(0, samples);
      node.material.size = sampleSize(samples);
    }
    host.dataset.samples = String(samples);
  };
  /** Recolours what is already there; positions are never touched. */
  const applySign = () => {
    for (const node of content.children) {
      if (node instanceof THREE.Points) {
        if (signed && !node.geometry.hasAttribute("color")) {
          const signs = node.userData.signs as Int8Array;
          const [positive, negative] = [SIGN_COLORS.positive, SIGN_COLORS.negative].map((color) => new THREE.Color(color).toArray());
          const colors = new Float32Array(signs.length * 3);
          for (let i = 0; i < signs.length; i += 1) {
            const color = signs[i] > 0 ? positive : negative;
            colors[3 * i] = color[0];
            colors[3 * i + 1] = color[1];
            colors[3 * i + 2] = color[2];
          }
          node.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        }
        node.material.vertexColors = signed;
        node.material.color.set(signed ? "#ffffff" : PROBABILITY_COLOR);
        node.material.needsUpdate = true;
      } else if (node instanceof THREE.Mesh) {
        node.material.color.set(!signed ? PROBABILITY_COLOR : node.userData.sign > 0 ? SIGN_COLORS.positive : SIGN_COLORS.negative);
      }
    }
  };

  // Drawn only when something changed: an idle orbital costs no GPU time or battery.
  let shownScale = 0;
  const facing = new THREE.Vector3();
  /**
   * Keeps every label the same size on screen and inside the view. Past the edge (zoomed in, panned, a small
   * panel) a label slides back along its axis, and beside it so that the line does not cross the letter.
   */
  const placeLabels = () => {
    const [w, h] = [host.clientWidth / 2, host.clientHeight / 2];
    const perUnit = (2 * Math.min(w, h) * camera.zoom) / SPAN;
    const nucleus = new THREE.Vector3().project(camera);
    const [ox, oy] = [nucleus.x * w, nucleus.y * h];
    const [right, top, bottom] = [w - LABEL.edge, h - LABEL.edge, h - LABEL.bottom];
    const onScreen = Math.abs(ox) < right && oy < top && oy > -bottom;
    const placed: string[] = [];
    for (const { sprite, unit } of labels) {
      // A label on an axis seen end-on would sit on top of the nucleus.
      sprite.visible = onScreen && Math.abs(facing.dot(unit)) < 0.97;
      if (!sprite.visible) continue;
      const end = unit.clone().multiplyScalar(AXIS_END).project(camera);
      const [ex, ey] = [end.x * w - ox, end.y * h - oy];
      const length = Math.hypot(ex, ey);
      const [ux, uy] = [ex / length, ey / length];
      const wanted = length + LABEL.gap;
      const reach = Math.min(
        wanted,
        ux > 0 ? (right - ox) / ux : ux < 0 ? (-right - ox) / ux : Infinity,
        uy > 0 ? (top - oy) / uy : uy < 0 ? (-bottom - oy) / uy : Infinity,
      );
      // Beside the axis, on the side facing the middle of the view.
      const x0 = ox + ux * reach;
      const y0 = oy + uy * reach;
      const side = -uy * x0 + ux * y0 > 0 ? -1 : 1;
      const shift = Math.min(LABEL.gap, wanted - reach) * side;
      const x = THREE.MathUtils.clamp(x0 - uy * shift, -right, right);
      const underTools = x < TOOLS.width - w ? h - TOOLS.height : top;
      const y = THREE.MathUtils.clamp(y0 + ux * shift, -bottom, underTools);
      sprite.position.set(x / w, y / h, 0).unproject(camera);
      sprite.scale.set((4 * LABEL.size) / perUnit, LABEL.size / perUnit, 1);
      placed.push(`${"xyz"[labels.findIndex((label) => label.unit === unit)]}:${Math.round(w + x)},${Math.round(h - y)}`);
    }
    host.dataset.labels = placed.join(" ");
    const scale = (perUnit * HALF) / halfSize;
    if (scale !== shownScale) callbacks.scale((shownScale = scale));
  };
  draw = () => {
    dirty = false;
    camera.updateMatrixWorld();
    camera.getWorldDirection(facing);
    placeLabels();
    viewport.render();
    host.dataset.geometries = String(renderer.info.memory.geometries);
    host.dataset.textures = String(renderer.info.memory.textures);
    host.dataset.triangles = String(renderer.info.render.triangles);
    host.dataset.points = String(renderer.info.render.points);
    host.dataset.camera = [...facing.toArray(), camera.zoom].map((value) => (Math.round(value * 1000) / 1000 + 0).toFixed(3)).join(",");
  };
  const stopLoop = createRenderLoop(() => {
    if ((controls.update() || dirty) && !lost) draw?.();
  });

  const place = (azimuth: number, polar: number) => {
    camera.position.copy(controls.target).addScaledVector(direction(azimuth, polar), DISTANCE);
    controls.update();
    dirty = true;
  };

  const cameraNow = (): OrbitalCamera => {
    const offset = camera.position.clone().sub(controls.target);
    return {
      azimuth: Math.atan2(offset.y, offset.x),
      polar: Math.acos(THREE.MathUtils.clamp(offset.z / offset.length(), -1, 1)),
      zoom: camera.zoom,
      target: controls.target.toArray(),
    };
  };
  const setZoom = (zoom: number) => {
    camera.zoom = THREE.MathUtils.clamp(zoom, ...ZOOM_RANGE);
    camera.updateProjectionMatrix();
  };
  // Exactly polar leaves "up" undefined.
  const offPole = (polar: number) => THREE.MathUtils.clamp(polar, 1e-4, Math.PI - 1e-4);

  return {
    camera: cameraNow,
    setCamera({ azimuth, polar, zoom, target }) {
      controls.target.fromArray(target);
      setZoom(zoom);
      place(azimuth, offPole(polar));
    },
    setResult(result) {
      dirty = true;
      clearGroup(content);
      if (!result) return;
      if (result.kind === "cloud") {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(result.positions, 3));
        // Every point has the same size and opacity: only the number of points may encode density.
        const points = new THREE.Points(geometry, new THREE.PointsMaterial({ map: disc, sizeAttenuation: false, transparent: true, opacity: 0.6, depthWrite: false }));
        points.userData.signs = result.signs;
        points.frustumCulled = false;
        content.add(points);
        applySamples();
      } else {
        for (const { positions, indices, normals, sign } of result.lobes) {
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
          geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
          geometry.setIndex(new THREE.BufferAttribute(indices, 1));
          const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide }));
          mesh.userData.sign = sign;
          content.add(mesh);
        }
      }
      applySign();
      applyClipping();
    },
    setSampleCount(count) {
      samples = count;
      dirty = true;
      applySamples();
    },
    setSigned(value) {
      signed = value;
      dirty = true;
      applySign();
    },
    setFrame(frame) {
      dirty = true;
      halfSize = frame.halfSize;
      buildAxes(frame);
      content.scale.setScalar(HALF / frame.halfSize);
      // Remove the half nearest the default camera, exposing exactly the plane of the 2D section.
      cut.normal.set(frame.plane === "yz" ? -1 : 0, frame.plane === "xz" ? 1 : 0, frame.plane === "xy" ? -1 : 0);
      clipping = frame.cutaway;
      applyClipping();
    },
    setView(view) {
      controls.target.set(0, 0, 0);
      if (typeof view === "string") place(...VIEWS[view]);
      else place(THREE.MathUtils.degToRad(view.azimuth), THREE.MathUtils.degToRad(view.polar));
    },
    nudge(azimuth, polar, zoom) {
      const now = cameraNow();
      setZoom(now.zoom * zoom);
      place(now.azimuth + azimuth, offPole(now.polar + polar));
    },
    resetCamera() {
      viewport.resetCamera();
      dirty = true;
    },
    dispose() {
      draw = null;
      stopLoop();
      host.removeEventListener("wheel", wheel, { capture: true });
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onRestored);
      clearLabelled(axes);
      clearGroup(content);
      disc.dispose();
      viewport.dispose();
    },
  };
}
