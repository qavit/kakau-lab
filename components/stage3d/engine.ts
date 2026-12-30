/* The imperative half of the 3D stage: renderer, camera, gestures, picking, label placement. It never changes model
 * state and keeps no clock of its own: a frame is drawn only when something asks for one. */
import * as THREE from "three";
import { paint } from "./palette.ts";
import type { ReactNode } from "react";
import {
  FOV, NO_ADJUST, RAD, cameraPose, compose, isSurface, keyAction, layoutLabels, orbitBy, panBy, sampleVelocity, zoomBy,
  type Adjust, type Orbit, type Projection, type Vec3,
} from "./math.ts";

export interface ViewPreset {
  id: string;
  label: [zh: string, en: string];
  /** Degrees; `span` is the half-size of what must fit, in world units. */
  azimuth: number; elevation: number; span: number; target?: Vec3;
  /** A follow camera: read on every frame, overriding the fields it returns. */
  follow?: () => Partial<{ azimuth: number; elevation: number; span: number; target: Vec3 }>;
}

/** Oblique (default), top (x right, y up) and side (from −y: x right, z up). */
export const standardViews = (span: number, target: Vec3 = [0, 0, 0]): ViewPreset[] => [
  { id: "oblique", label: ["斜視", "Oblique"], azimuth: -65, elevation: 30, span, target },
  { id: "top", label: ["俯視", "Top"], azimuth: -90, elevation: 90, span, target },
  { id: "side", label: ["側視", "Side"], azimuth: -90, elevation: 0, span, target },
];

export interface Frame {
  camera: THREE.Camera;
  width: number; height: number;
  view: string; projection: Projection;
  /** World units covered by one CSS pixel at the camera target. */
  pixel: number;
  reducedMotion: boolean;
  /** A CSS custom property as resolved on the stage, e.g. color("--q-velocity"). */
  color: (name: string, fallback?: string) => string;
}
export interface Ray { origin: Vec3; direction: Vec3 }
export interface Plane { point: Vec3; normal: Vec3 }
export interface DragOptions {
  /** Surface the pointer is mapped onto. Default: horizontal, through the object. "view": facing the camera. */
  plane?: Plane | "view" | (() => Plane);
  /** Wins over objects with a lower value under the same pointer. */
  priority?: number;
  /** Extra hit radius around the object's origin, CSS px. 0 = surface hits only. Default 22. */
  radius?: number;
}
export interface BuildContext {
  scene: THREE.Scene;
  invalidate: () => void;
  color: Frame["color"];
  /** Make an object draggable (and visible to the test hook). Returns a function that removes it. */
  addDraggable: (id: string, object: THREE.Object3D, options?: DragOptions) => () => void;
  /** Expose an object's screen position to the test hook only. */
  track: (id: string, object: THREE.Object3D) => () => void;
}
export interface SceneHandle<S> { update: (state: S, frame: Frame) => void; dispose?: () => void }

export interface DragInfo {
  id: string;
  /** Pointer on the drag plane. `start` is the same at pointer down. */
  world: Vec3; start: Vec3;
  ray: Ray;
  /** Pointer in stage CSS px. */
  point: [number, number];
  /** World units per second of wall time over the last 100 ms. */
  velocity: Vec3;
  samples: { t: number; world: Vec3 }[];
  cancelled: boolean;
  pointerType: string;
}
export interface DragHandlers {
  /** Return false to decline; the gesture then moves the camera. */
  onStart?: (info: DragInfo) => boolean | void;
  onMove?: (info: DragInfo) => void;
  onEnd?: (info: DragInfo) => void;
}
export interface TapInfo { ray: Ray; point: [number, number]; onPlane: (plane?: Plane) => Vec3 | null }

export interface StageLabel {
  id: string;
  at: Vec3 | (() => Vec3 | null) | null;
  text: ReactNode;
  /** Quantity colour: uses var(--q-<q>). */
  q?: string;
  /** CSS px added to the projected point, to sit beside an object rather than on it. */
  offset?: [number, number];
  priority?: number;
}

export interface EngineCallbacks {
  views: () => ViewPreset[];
  labels: () => StageLabel[];
  drag: () => DragHandlers | undefined;
  tap: () => ((info: TapInfo) => void) | undefined;
  render: (handle: Frame) => void;
  wheelAlways: () => boolean;
  lost: (lost: boolean) => void;
}
export interface Memory { view: string; projection: Projection; adjust: Adjust }

const vec = (v: THREE.Vector3): Vec3 => [v.x, v.y, v.z];

export function createEngine(root: HTMLElement, host: HTMLElement, memory: Memory, cb: EngineCallbacks) {
  // throws when WebGL is unavailable
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-2, -3, 5);
  scene.add(new THREE.HemisphereLight(0xe8f1f6, 0x1b3447, 1.7), sun);
  const persp = new THREE.PerspectiveCamera(FOV, 1, 0.01, 1000);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  let camera: THREE.PerspectiveCamera | THREE.OrthographicCamera = persp;
  let width = 1, height = 1, raf = 0, disposed = false, frames = 0;

  const draggables = new Map<string, { object: THREE.Object3D; options: DragOptions }>();
  const tracked = new Map<string, THREE.Object3D>();
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let style = getComputedStyle(root);
  const color: Frame["color"] = (name, fallback = "#e8f1f6") => style.getPropertyValue(name).trim() || fallback;

  const view = () => cb.views().find((v) => v.id === memory.view) ?? cb.views()[0];
  const base = (): Orbit => {
    const preset = view();
    const v = { ...preset, ...preset.follow?.() };
    return { azimuth: v.azimuth * RAD, elevation: v.elevation * RAD, span: v.span, target: v.target ?? [0, 0, 0] };
  };
  const orbit = () => compose(base(), memory.adjust);

  const place = () => {
    const o = orbit();
    const pose = cameraPose(o, width / height);
    camera = memory.projection === "perspective" ? persp : ortho;
    camera.position.set(...pose.position);
    camera.up.set(...pose.up);
    camera.lookAt(...pose.target);
    if (camera === persp) {
      persp.aspect = width / height;
      persp.near = pose.distance / 100;
      persp.far = pose.distance * 20;
    } else {
      const w = pose.halfHeight * (width / height);
      Object.assign(ortho, { left: -w, right: w, top: pose.halfHeight, bottom: -pose.halfHeight });
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return { o, pose };
  };

  const point = new THREE.Vector3();
  /** Stage CSS px of a world point; null behind a perspective camera. */
  const project = (world: Vec3): [number, number] | null => {
    point.set(...world).applyMatrix4(camera.matrixWorldInverse);
    if (camera === persp && point.z > -persp.near) return null;
    point.applyMatrix4(camera.projectionMatrix);
    return [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height];
  };
  const projectObject = (object: THREE.Object3D) => project(vec(object.getWorldPosition(new THREE.Vector3())));

  const placeLabels = () => {
    const found: { el: HTMLElement; box: { x: number; y: number; w: number; h: number; priority?: number } }[] = [];
    for (const label of cb.labels()) {
      const el = root.querySelector<HTMLElement>(`[data-label="${CSS.escape(label.id)}"]`);
      if (!el) continue;
      const at = typeof label.at === "function" ? label.at() : label.at;
      const p = at && project(at);
      if (!p || p[0] < -20 || p[0] > width + 20 || p[1] < -20 || p[1] > height + 20) { el.style.visibility = "hidden"; continue; }
      found.push({ el, box: { x: p[0] + (label.offset?.[0] ?? 0), y: p[1] + (label.offset?.[1] ?? 0), w: el.offsetWidth, h: el.offsetHeight, priority: label.priority } });
    }
    const r = canvas.getBoundingClientRect();
    const obstacles = [...root.querySelectorAll<HTMLElement>("[data-obstacle]")].map((el) => {
      const b = el.getBoundingClientRect();
      return { left: b.left - r.left, top: b.top - r.top, width: b.width, height: b.height };
    });
    layoutLabels(found.map((f) => f.box), width, height, obstacles).forEach((p, i) => {
      const { el, box } = found[i];
      el.style.transform = `translate(${Math.round(p.x - box.w / 2)}px, ${Math.round(p.y - box.h / 2)}px)`;
      el.style.visibility = "visible";
    });
  };

  const draw = () => {
    raf = 0;
    if (disposed) return;
    style = getComputedStyle(root);
    const { o, pose } = place();
    cb.render({ camera, width, height, view: view().id, projection: memory.projection, pixel: (2 * pose.halfHeight) / height, reducedMotion: motion.matches, color });
    scene.updateMatrixWorld();
    paint(scene, style);
    renderer.render(scene, camera);
    placeLabels();
    frames += 1;
    Object.assign(root.dataset, {
      view: view().id, projection: memory.projection, frames: String(frames),
      azimuth: (o.azimuth / RAD).toFixed(2), elevation: (o.elevation / RAD).toFixed(2), span: o.span.toFixed(4),
      target: o.target.map((x) => x.toFixed(4)).join(","),
    });
  };
  const invalidate = () => { if (!raf && !disposed) raf = requestAnimationFrame(draw); };

  const resize = () => {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    cancelAnimationFrame(raf);
    draw();
  };
  const observer = new ResizeObserver(resize);

  const change = (adjust: Adjust) => { memory.adjust = adjust; invalidate(); };
  const controls = {
    zoom: (factor: number) => change(zoomBy(memory.adjust, factor)),
    orbit: (az: number, el: number) => change(orbitBy(base(), memory.adjust, az, el)),
    pan: (dx: number, dy: number) => change(panBy(base(), memory.adjust, dx, dy, width, height)),
    reset: () => change(NO_ADJUST),
    setView: (id: string) => { memory.view = id; change(NO_ADJUST); },
    setProjection: (p: Projection) => { memory.projection = p; invalidate(); },
    key(key: string, shift: boolean) {
      const a = keyAction(key, shift);
      if (!a) return false;
      if (a.type === "orbit") controls.orbit(a.azimuth, a.elevation);
      else if (a.type === "pan") controls.pan(a.dx, a.dy);
      else if (a.type === "zoom") controls.zoom(a.factor);
      else controls.reset();
      return true;
    },
  };

  /* ---- pointer ---- */
  const raycaster = new THREE.Raycaster();
  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const rayAt = ([x, y]: [number, number]): Ray => {
    raycaster.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    return { origin: vec(raycaster.ray.origin), direction: vec(raycaster.ray.direction) };
  };
  const intersect = (ray: Ray, plane: Plane): Vec3 | null => {
    const n = new THREE.Vector3(...plane.normal).normalize();
    const d = new THREE.Vector3(...ray.direction);
    const facing = d.dot(n);
    if (Math.abs(facing) < 0.03) return null; // edge-on: a pixel would mean an arbitrary distance
    const o = new THREE.Vector3(...ray.origin);
    const s = new THREE.Vector3(...plane.point).sub(o).dot(n) / facing;
    if (camera === persp && s < 0) return null;
    return vec(o.addScaledVector(d, s));
  };
  const visible = (o: THREE.Object3D | null): boolean => !o || (o.visible && visible(o.parent));
  const pick = (p: [number, number]) => {
    rayAt(p);
    let best: { id: string; priority: number; distance: number } | null = null;
    for (const [id, d] of draggables) {
      if (!visible(d.object)) continue;
      const surface = raycaster.intersectObject(d.object, true).find((hit) => isSurface(hit.object));
      let distance = surface ? 0 : Infinity;
      if (!surface) {
        const q = projectObject(d.object);
        const radius = d.options.radius ?? 22;
        if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= radius) distance = Math.hypot(q[0] - p[0], q[1] - p[1]);
      }
      if (distance === Infinity) continue;
      const priority = d.options.priority ?? 0;
      // among equals a surface hit nearer the camera wins
      const rank = surface ? surface.distance * 1e-6 : distance;
      if (!best || priority > best.priority || (priority === best.priority && rank < best.distance)) best = { id, priority, distance: rank };
    }
    return best?.id ?? null;
  };

  const pointers = new Map<number, [number, number]>();
  let drag: { pointer: number; id: string; plane: Plane; info: DragInfo; from: [number, number] } | null = null;
  let tap: { pointer: number; from: [number, number] } | null = null;
  let mode: "orbit" | "pan" = "orbit";

  const down = (e: PointerEvent) => {
    if (e.button > 2) return;
    const p = local(e);
    if (drag) {
      // A second finger before the first has really moved means a pinch, even if the first landed on a draggable.
      const [x, y] = drag.info.point, from = drag.from;
      if (e.pointerType !== "touch" || drag.info.pointerType !== "touch" || Math.hypot(x - from[0], y - from[1]) > 10) return;
      const { pointer, info } = drag;
      drag = null;
      delete root.dataset.dragging;
      cb.drag()?.onEnd?.({ ...info, velocity: [0, 0, 0], cancelled: true });
      pointers.set(pointer, info.point);
    }
    host.dataset.pointer = "";
    host.focus({ preventScroll: true });
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const id = pointers.size === 0 && e.button === 0 && !e.shiftKey ? pick(p) : null;
    if (id) {
      const d = draggables.get(id)!;
      const at = vec(d.object.getWorldPosition(new THREE.Vector3()));
      const option = d.options.plane;
      const facing = vec(camera.getWorldDirection(new THREE.Vector3()));
      const plane: Plane = typeof option === "function" ? option() : option === "view" ? { point: at, normal: facing } : option ?? { point: at, normal: [0, 0, 1] };
      const ray = rayAt(p);
      const world = intersect(ray, plane) ?? at;
      const info: DragInfo = { id, world, start: world, ray, point: p, velocity: [0, 0, 0], samples: [{ t: e.timeStamp, world }], cancelled: false, pointerType: e.pointerType };
      if (cb.drag()?.onStart?.(info) !== false) {
        drag = { pointer: e.pointerId, id, plane, info, from: p };
        root.dataset.dragging = id;
        invalidate();
        return;
      }
    }
    pointers.set(e.pointerId, p);
    mode = e.button !== 0 || e.shiftKey ? "pan" : "orbit";
    tap = pointers.size === 1 && e.button === 0 && !e.shiftKey ? { pointer: e.pointerId, from: p } : null;
  };
  const move = (e: PointerEvent) => {
    const p = local(e);
    if (drag) {
      if (e.pointerId !== drag.pointer) return;
      const ray = rayAt(p);
      const world = intersect(ray, drag.plane) ?? drag.info.world;
      const samples = [...drag.info.samples.filter((s) => e.timeStamp - s.t <= 200), { t: e.timeStamp, world }];
      drag.info = { ...drag.info, ray, point: p, world, samples, velocity: sampleVelocity(samples, e.timeStamp) };
      cb.drag()?.onMove?.(drag.info);
      invalidate();
      return;
    }
    const last = pointers.get(e.pointerId);
    if (!last) { if (e.pointerType === "mouse") canvas.style.cursor = pick(p) ? "grab" : "move"; return; }
    if (tap && Math.hypot(p[0] - tap.from[0], p[1] - tap.from[1]) > 6) tap = null;
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
    pointers.set(e.pointerId, p);
    if (other) {
      // two fingers: pinch to zoom, move together to pan
      const before = Math.hypot(last[0] - other[0], last[1] - other[1]);
      const after = Math.hypot(p[0] - other[0], p[1] - other[1]);
      if (before > 0) controls.zoom(after / before);
      controls.pan((p[0] - last[0]) / 2, (p[1] - last[1]) / 2);
    } else if (mode === "pan") controls.pan(p[0] - last[0], p[1] - last[1]);
    else controls.orbit(-(p[0] - last[0]) * 0.008, (p[1] - last[1]) * 0.008);
  };
  const finish = (e: PointerEvent, cancelled: boolean) => {
    if (drag && e.pointerId === drag.pointer) {
      const info = { ...drag.info, cancelled, velocity: cancelled ? [0, 0, 0] as Vec3 : sampleVelocity(drag.info.samples, e.timeStamp) };
      drag = null;
      delete root.dataset.dragging;
      cb.drag()?.onEnd?.(info);
      invalidate();
      return;
    }
    if (!pointers.delete(e.pointerId)) return;
    if (tap?.pointer === e.pointerId && !cancelled) {
      const p = local(e);
      const ray = rayAt(p);
      cb.tap()?.({ ray, point: p, onPlane: (plane = { point: [0, 0, 0], normal: [0, 0, 1] }) => intersect(ray, plane) });
    }
    tap = null;
  };
  const up = (e: PointerEvent) => finish(e, false);
  const cancel = (e: PointerEvent) => finish(e, true);
  /* The page's "a hand on a parameter" listener (ported/operation) looks for .sx-grab at pointer down, on the document;
   * a window capture listener runs before it. */
  const mark = (e: PointerEvent) => canvas.classList.toggle("sx-grab", e.target === canvas && e.button === 0 && !e.shiftKey && pick(local(e)) !== null);
  const wheel = (e: WheelEvent) => {
    // the page keeps its own scrolling: the wheel zooms only with Ctrl/⌘ (a trackpad pinch) or in full screen
    if (!(e.ctrlKey || e.metaKey || cb.wheelAlways())) return;
    e.preventDefault();
    controls.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)));
  };
  const menu = (e: Event) => e.preventDefault();
  const lost = (e: Event) => { e.preventDefault(); cb.lost(true); };
  const restored = () => { cb.lost(false); invalidate(); };
  window.addEventListener("pointerdown", mark, true);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("wheel", wheel, { passive: false });
  canvas.addEventListener("contextmenu", menu);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  motion.addEventListener("change", invalidate);
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", invalidate);
  const theme = new MutationObserver(invalidate);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });

  const context = (): BuildContext => ({
    scene, invalidate, color,
    addDraggable(id, object, options = {}) {
      draggables.set(id, { object, options });
      return () => { if (draggables.get(id)?.object === object) draggables.delete(id); };
    },
    track(id, object) {
      tracked.set(id, object);
      return () => { if (tracked.get(id) === object) tracked.delete(id); };
    },
  });

  /** For E2E: camera pose is on data attributes; screen positions come from here, in client (viewport) px. */
  const hook = {
    ids: () => [...new Set([...tracked.keys(), ...draggables.keys()])],
    project(id: string) {
      const object = draggables.get(id)?.object ?? tracked.get(id);
      if (!object) return null;
      scene.updateMatrixWorld();
      return hook.projectPoint(vec(object.getWorldPosition(new THREE.Vector3())));
    },
    projectPoint(world: Vec3) {
      place();
      const p = project(world);
      const r = canvas.getBoundingClientRect();
      return p && { x: r.left + p[0], y: r.top + p[1] };
    },
    loseContext: () => renderer.forceContextLoss(),
  };
  Object.assign(root, { __stage3d: hook });
  observer.observe(host);

  return {
    context, controls, invalidate, start: resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      theme.disconnect();
      motion.removeEventListener("change", invalidate);
      scheme.removeEventListener("change", invalidate);
      window.removeEventListener("pointerdown", mark, true);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("wheel", wheel);
      canvas.removeEventListener("contextmenu", menu);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const material of [mesh.material ?? []].flat() as THREE.Material[]) {
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
          material.dispose();
        }
      });
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      delete (root as { __stage3d?: unknown }).__stage3d;
    },
  };
}
export type Engine = ReturnType<typeof createEngine>;
