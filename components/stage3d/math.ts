/* Pure camera, keyboard, arrow and label maths for the 3D stage. No React, DOM or three, so node can test it.
 * World coordinates are z-up. Azimuth turns about +z from +x; elevation rises from the xy-plane. */
export type Vec3 = [number, number, number];
export type Projection = "perspective" | "orthographic";
/** Where the camera is, in radians and world units. `span` is the half-size that fits the shorter side of the stage. */
export interface Orbit { azimuth: number; elevation: number; span: number; target: Vec3 }
/** What the reader has added to a view; a follow view keeps it while the base moves. */
export interface Adjust { azimuth: number; elevation: number; zoom: number; pan: Vec3 }

export const FOV = 35; // vertical, degrees
export const RAD = Math.PI / 180;
export const ZOOM = { min: 0.25, max: 5, step: 1.25 };
export const NO_ADJUST: Adjust = { azimuth: 0, elevation: 0, zoom: 1, pan: [0, 0, 0] };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const wrapAngle = (a: number) => { const t = 2 * Math.PI; return ((((a + Math.PI) % t) + t) % t) - Math.PI; };

/** Unit vector from the target to the camera. */
export const offsetDir = (az: number, el: number): Vec3 => [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
/** Screen-up, written out so that looking straight down has no singularity. */
export const upDir = (az: number, el: number): Vec3 => [-Math.sin(el) * Math.cos(az), -Math.sin(el) * Math.sin(az), Math.cos(el)];
export const rightDir = (az: number): Vec3 => [-Math.sin(az), Math.cos(az), 0];

export const halfHeight = (span: number, aspect: number) => span / Math.min(1, aspect > 0 ? aspect : 1);

/** Camera placement. Perspective and orthographic show the same size at the target, so switching keeps the view. */
export function cameraPose(o: Orbit, aspect: number) {
  const half = halfHeight(o.span, aspect);
  const distance = half / Math.tan((FOV * RAD) / 2);
  const d = offsetDir(o.azimuth, o.elevation);
  const position: Vec3 = [o.target[0] + d[0] * distance, o.target[1] + d[1] * distance, o.target[2] + d[2] * distance];
  return { position, up: upDir(o.azimuth, o.elevation), target: o.target, halfHeight: half, distance };
}

export function compose(base: Orbit, a: Adjust): Orbit {
  return {
    azimuth: wrapAngle(base.azimuth + a.azimuth),
    elevation: clamp(base.elevation + a.elevation, -Math.PI / 2, Math.PI / 2),
    span: base.span / a.zoom,
    target: [base.target[0] + a.pan[0], base.target[1] + a.pan[1], base.target[2] + a.pan[2]],
  };
}

export const orbitBy = (base: Orbit, a: Adjust, dAz: number, dEl: number): Adjust => ({
  ...a,
  azimuth: wrapAngle(a.azimuth + dAz),
  elevation: clamp(base.elevation + a.elevation + dEl, -Math.PI / 2, Math.PI / 2) - base.elevation,
});

export const zoomBy = (a: Adjust, factor: number): Adjust => ({ ...a, zoom: clamp(a.zoom * factor, ZOOM.min, ZOOM.max) });

/** Moves the scene with the pointer by (dx, dy) CSS pixels on a stage `width` × `height`. */
export function panBy(base: Orbit, a: Adjust, dx: number, dy: number, width: number, height: number): Adjust {
  const o = compose(base, a);
  const k = (2 * halfHeight(o.span, width / height)) / height;
  const r = rightDir(o.azimuth), u = upDir(o.azimuth, o.elevation);
  const limit = 2 * base.span;
  return { ...a, pan: a.pan.map((p, i) => clamp(p + (-dx * r[i] + dy * u[i]) * k, -limit, limit)) as Vec3 };
}

export type KeyAction =
  | { type: "orbit"; azimuth: number; elevation: number }
  | { type: "pan"; dx: number; dy: number }
  | { type: "zoom"; factor: number }
  | { type: "reset" };

/** Arrows orbit, Shift+arrows pan (the scene moves the way of the arrow), +/- zoom, 0 resets. */
export function keyAction(key: string, shift = false): KeyAction | null {
  const arrow: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (Object.hasOwn(arrow, key)) {
    const [x, y] = arrow[key];
    return shift ? { type: "pan", dx: x * 30, dy: y * 30 } : { type: "orbit", azimuth: x * 7.5 * RAD + 0, elevation: -y * 7.5 * RAD + 0 };
  }
  if (key === "+" || key === "=") return { type: "zoom", factor: ZOOM.step };
  if (key === "-" || key === "_") return { type: "zoom", factor: 1 / ZOOM.step };
  return key === "0" ? { type: "reset" } : null;
}

export interface ArrowSize { radius: number; headLength: number; headRadius: number; min: number }
/** Proportions of a vector arrow of a given length: a short arrow shrinks as a whole, a near-zero one is not drawn. */
export function arrowDims(length: number, size: ArrowSize) {
  if (!(length > size.min) || !Number.isFinite(length)) return null;
  const s = Math.min(1, (0.45 * length) / size.headLength);
  return { shaft: length - size.headLength * s, shaftRadius: size.radius * s, headLength: size.headLength * s, headRadius: size.headRadius * s };
}

/** Pointer velocity in world units per second from the samples of the last 100 ms; 0 if the pointer had stopped. */
export function sampleVelocity(samples: { t: number; world: Vec3 }[], now: number): Vec3 {
  const last = samples[samples.length - 1];
  if (!last || now - last.t > 80) return [0, 0, 0];
  const first = samples.find((s) => last.t - s.t <= 100) ?? last;
  const dt = (last.t - first.t) / 1000;
  return dt < 0.008 ? [0, 0, 0] : (last.world.map((x, i) => (x - first.world[i]) / dt) as Vec3);
}

/** Lines and points are not surfaces: three's raycaster gives them a threshold of one world unit, which would make a
 *  draggable that contains one catch presses from all over the stage. (Fat `Line2` lines are meshes and still count.) */
export const isSurface = (object: object) => !("isLine" in object && object.isLine) && !("isPoints" in object && object.isPoints);

export interface LabelBox { x: number; y: number; w: number; h: number; priority?: number }
type Rect = { left: number; top: number; width: number; height: number };

/** Centres for HTML labels: kept inside the stage, moved off one another and off the obstacles (the view buttons).
 *  Higher priority is placed first and therefore moves least. Returns centres in the order given. */
export function layoutLabels(items: LabelBox[], width: number, height: number, obstacles: Rect[] = []): { x: number; y: number }[] {
  const placed: Rect[] = [...obstacles];
  const out = items.map((i) => ({ x: i.x, y: i.y }));
  const hits = (r: Rect) => placed.some((p) => r.left < p.left + p.width && p.left < r.left + r.width && r.top < p.top + p.height && p.top < r.top + r.height);
  const order = items.map((_, i) => i).sort((a, b) => (items[b].priority ?? 0) - (items[a].priority ?? 0) || a - b);
  for (const i of order) {
    const { x, y, w, h } = items[i];
    const at = (dx: number, dy: number): Rect => ({ left: clamp(x + dx - w / 2, 2, Math.max(2, width - w - 2)), top: clamp(y + dy - h / 2, 2, Math.max(2, height - h - 2)), width: w, height: h });
    const sx = w / 2 + 8, sy = h + 2;
    const tries: [number, number][] = [[0, 0], [0, -sy], [0, sy], [sx, 0], [-sx, 0], [0, -2 * sy], [0, 2 * sy], [sx, -sy], [-sx, -sy], [sx, sy], [-sx, sy], [0, -3 * sy], [0, 3 * sy]];
    const rect = tries.map(([dx, dy]) => at(dx, dy)).find((r) => !hits(r)) ?? at(0, 0);
    placed.push(rect);
    out[i] = { x: rect.left + w / 2, y: rect.top + h / 2 };
  }
  return out;
}
