/* The turntable as solids in world metres: x and y as in lib/science, z up, disk top at z = 0. It only reads state. */
import * as THREE from "three";
import { createArrow, type BuildContext, type Frame, type SceneHandle, type Vec3 } from "@/components/stage3d";
import { DISK, criticalRadius, kinematics, overLimit, toGround } from "@/lib/science/rotatingDisk";
import { MATERIALS, MAX_PUCKS, cappedScale, type DiskState } from "@/models/rotating-disk";
import type { Frame as RefFrame, Layer } from "@/models/rotating-disk-serialization";

export const PUCK_HEIGHT = 0.03;
export const puckRadius = (m: number) => 0.026 + 0.03 * m;
/** World metres drawn per unit, the same for every puck. */
export const SCALE = { friction: 0.2, velocity: 0.12, acceleration: 0.025 };
export const puckColor = (mu: number) => (mu <= (MATERIALS.ice + MATERIALS.wood) / 2 ? "#8fd8ee" : mu <= (MATERIALS.wood + MATERIALS.rubber) / 2 ? "#f2a33a" : "#ef6a7a");

export interface SceneInput { sim: DiskState; layers: readonly Layer[]; frame: RefFrame; selected: number | null }
/** Where labels sit, in world coordinates; written by every draw, read by the label layer. */
export type Anchors = Record<string, Vec3 | null>;
export interface Probe { camera: THREE.Camera | null; disk: THREE.Object3D | null }

const cylinder = (radius: number, height: number, color: string, segments = 48) =>
  new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05 }));
const circle = (radius: number, material: THREE.Material, z = 0) => {
  const points = Array.from({ length: 97 }, (_, i) => new THREE.Vector3(radius * Math.cos((i * Math.PI) / 48), radius * Math.sin((i * Math.PI) / 48), z));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material);
  line.computeLineDistances();
  return line;
};
/** A flat ribbon along a path, so that marks stay visible at any pixel ratio. */
function ribbon(geometry: THREE.BufferGeometry, points: readonly (readonly [number, number])[], width: number, z: number, dashed: boolean) {
  const out: number[] = [];
  for (let i = 1; i < points.length; i += 1) {
    if (dashed && i % 6 > 3) continue;
    const [ax, ay] = points[i - 1], [bx, by] = points[i];
    const n = Math.hypot(bx - ax, by - ay) || 1;
    const nx = (-(by - ay) / n) * (width / 2), ny = ((bx - ax) / n) * (width / 2);
    out.push(ax + nx, ay + ny, z, ax - nx, ay - ny, z, bx + nx, by + ny, z, bx + nx, by + ny, z, ax - nx, ay - ny, z, bx - nx, by - ny, z);
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  geometry.computeBoundingSphere();
}
const flat = (color: string) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });

export function buildDisk(context: BuildContext, anchors: Anchors, probe: Probe): SceneHandle<SceneInput> {
  const world = new THREE.Group(); // turned by −θ to ride with the disk
  context.scene.add(world);

  const base = cylinder(0.14, 0.12, "#3a506b");
  base.position.z = -0.14;
  const foot = cylinder(0.3, 0.02, "#2d425c");
  foot.position.z = -0.21;
  world.add(base, foot);

  const disk = new THREE.Group();
  const slab = cylinder(DISK.radius, 0.05, "#c9a771", 96);
  slab.position.z = -0.0255;
  const top = new THREE.Mesh(new THREE.CircleGeometry(DISK.radius, 96), new THREE.MeshStandardMaterial({ color: "#dcbb89", roughness: 0.85 }));
  const guide = new THREE.LineBasicMaterial({ color: "#8a6334" });
  disk.add(slab, top);
  for (let r = 0.1; r < DISK.radius; r += 0.1) disk.add(circle(r, guide, 0.001));
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 6;
    const tick = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0.45 * Math.cos(a), 0.45 * Math.sin(a), 0.001), new THREE.Vector3(DISK.radius * Math.cos(a), DISK.radius * Math.sin(a), 0.001)]), guide);
    disk.add(tick);
  }
  const marker = new THREE.Mesh(new THREE.CircleGeometry(0.018, 24), flat("#7a3b12"));
  marker.position.set(0.47, 0, 0.002);
  const axle = cylinder(0.022, 0.09, "#94a3b8", 32);
  axle.position.z = 0.045;
  disk.add(marker, axle);
  world.add(disk);
  probe.disk = disk;
  context.addDraggable("disk", disk, { plane: { point: [0, 0, 0], normal: [0, 0, 1] }, priority: 0, radius: 0 });

  const selection = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 48), flat("#ffffff"));
  world.add(selection);

  const slots = Array.from({ length: MAX_PUCKS }, () => {
    const body = cylinder(1, 1, "#ffffff", 40);
    const notch = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), flat("#14202f"));
    notch.position.z = 0.52;
    body.add(notch);
    const trail = new THREE.Mesh(new THREE.BufferGeometry(), flat("#ffffff"));
    trail.raycast = () => {};
    disk.add(trail);
    const path = new THREE.Mesh(new THREE.BufferGeometry(), flat("#ffffff"));
    const arrows = {
      friction: createArrow({ radius: 0.008 }),
      velocity: createArrow({ radius: 0.006 }),
      relative: createArrow({ radius: 0.004 }),
      acceleration: createArrow({ radius: 0.004 }),
    };
    const limit = circle(1, new THREE.LineDashedMaterial({ color: "#ffffff", dashSize: 0.2, gapSize: 0.14 }));
    const ring = circle(1, new THREE.LineDashedMaterial({ color: "#ffffff", dashSize: 0.07, gapSize: 0.04 }));
    world.add(body, path, limit, ring, ...Object.values(arrows).map((a) => a.object));
    return { body, trail, path, arrows, limit, ring, registered: -1, remove: null as null | (() => void), trailKey: "", pathKey: "" };
  });

  return {
    update({ sim, layers, frame, selected }: SceneInput, view: Frame) {
      probe.camera = view.camera;
      world.rotation.z = frame === "disk" ? -sim.theta : 0;
      disk.rotation.z = sim.theta;
      const on = (l: Layer) => layers.includes(l);
      const colors = { friction: view.color("--q-force", "#ff9f45"), velocity: view.color("--q-velocity", "#5cc2ff"), relative: "#b5e655", acceleration: view.color("--q-acceleration", "#ff7fa0") };
      selection.visible = false;
      for (const key of Object.keys(anchors)) anchors[key] = null;
      const toWorld = (x: number, y: number, z: number): Vec3 => {
        if (frame === "ground") return [x, y, z];
        const c = Math.cos(sim.theta), s = Math.sin(sim.theta);
        return [x * c + y * s, -x * s + y * c, z];
      };
      const rings = new Set<number>();
      slots.forEach((slot, index) => {
        const puck = sim.pucks[index];
        slot.body.visible = slot.trail.visible = slot.path.visible = slot.limit.visible = slot.ring.visible = false;
        for (const a of Object.values(slot.arrows)) a.object.visible = false;
        if (slot.registered !== (puck?.id ?? -1)) {
          slot.remove?.();
          slot.registered = puck?.id ?? -1;
          slot.remove = puck ? context.addDraggable(`puck-${puck.id}`, slot.body, { plane: { point: [0, 0, PUCK_HEIGHT / 2], normal: [0, 0, 1] }, priority: 2, radius: 22 }) : null;
          slot.trailKey = slot.pathKey = "";
        }
        if (!puck) return;
        const k = kinematics(puck, sim, sim.kappa);
        const color = puckColor(puck.mu);
        const radius = puckRadius(puck.m);
        const age = puck.goneAt === null ? 0 : (sim.steps - puck.goneAt) * DISK.dt;
        if (on("trail") && puck.trail.length > 1) {
          slot.trail.visible = true;
          const key = `${puck.trail.length}:${puck.trail[puck.trail.length - 1].join()}`;
          if (key !== slot.trailKey) { slot.trailKey = key; ribbon(slot.trail.geometry, puck.trail, 0.012, 0.003 + index * 1e-4, false); }
          (slot.trail.material as THREE.MeshBasicMaterial).color.set(color);
        }
        // A path over the ground has no meaning in axes that turn with the disk.
        if (on("path") && frame === "ground" && puck.path.length > 1) {
          slot.path.visible = true;
          const key = `${puck.path.length}:${puck.path[puck.path.length - 1].join()}`;
          if (key !== slot.pathKey) { slot.pathKey = key; ribbon(slot.path.geometry, puck.path, 0.007, 0.006, true); }
          (slot.path.material as THREE.MeshBasicMaterial).color.set("#ffffff");
        }
        if (on("ring") && puck.state === "stuck" && !rings.has(puck.mu)) {
          rings.add(puck.mu);
          const rc = criticalRadius(puck.mu, sim.omega, sim.alpha);
          if (rc !== null && rc < DISK.radius) {
            slot.ring.visible = true;
            slot.ring.scale.set(rc, rc, 1);
            slot.ring.position.z = 0.008;
            (slot.ring.material as THREE.LineDashedMaterial).color.set(color);
            // dashes are measured before scaling, so they are re-measured per radius
            (slot.ring.material as THREE.LineDashedMaterial).scale = rc / 0.3;
          }
        }
        if (puck.state === "gone" && age > 1) return;
        const z = PUCK_HEIGHT / 2 + (puck.state === "held" ? 0.05 : puck.state === "gone" ? -age * age * 0.6 : 0);
        slot.body.visible = true;
        slot.body.scale.set(radius, radius, PUCK_HEIGHT);
        slot.body.position.set(k.x, k.y, z);
        slot.body.rotation.z = puck.state === "stuck" ? sim.theta + puck.phi : 0;
        (slot.body.material as THREE.MeshStandardMaterial).color.set(color);
        anchors[`puck-${puck.id}`] = toWorld(k.x, k.y, z + PUCK_HEIGHT);
        const chosen = puck.id === selected;
        if (chosen) {
          selection.visible = true;
          selection.position.set(k.x, k.y, z - PUCK_HEIGHT / 2 + 0.004);
          selection.scale.setScalar(radius * 1.35);
        }
        if (puck.state === "gone" || puck.state === "held") return;
        const origin: Vec3 = [k.x, k.y, PUCK_HEIGHT + 0.008];
        const show = (name: keyof typeof slot.arrows, vx: number, vy: number, scale: number, lift: number) => {
          const a = slot.arrows[name];
          a.setColor(colors[name]);
          const s = cappedScale(Math.hypot(vx, vy), scale);
          a.set([origin[0], origin[1], origin[2] + lift], [vx * s, vy * s, 0]);
          if (chosen && a.object.visible) anchors[name] = toWorld(k.x + vx * s, k.y + vy * s, origin[2] + lift);
        };
        const over = overLimit(puck, sim);
        if (on("friction")) {
          // arrow and limit circle share one scale, so their comparison survives the cap
          const limit = puck.mu * puck.m * DISK.g;
          const scale = cappedScale(limit, SCALE.friction);
          if (k.friction) show("friction", k.friction[0], k.friction[1], scale, 0);
          const max = limit * scale;
          slot.limit.visible = chosen && puck.state === "stuck"; // the static limit of the chosen puck, while at rest on the disk
          slot.limit.scale.set(max, max, 1);
          slot.limit.position.set(k.x, k.y, origin[2]);
          (slot.limit.material as THREE.LineDashedMaterial).color.set(colors.friction);
        }
        if (on("velocity")) show("velocity", k.vx, k.vy, SCALE.velocity, 0.006);
        if (on("relative") && puck.state === "slide") show("relative", k.relx, k.rely, SCALE.velocity, 0.012);
        if (on("acceleration") && !over) show("acceleration", k.ax, k.ay, SCALE.acceleration, 0.018);
      });
          },
    dispose() { slots.forEach((s) => s.remove?.()); },
  };
}

/** The point of the disk plane under a screen position, in ground coordinates. */
export function screenToDisk(probe: Probe, root: HTMLElement, clientX: number, clientY: number, theta: number, frame: RefFrame): readonly [number, number] | null {
  const canvas = root.querySelector("canvas");
  if (!probe.camera || !canvas) return null;
  const box = canvas.getBoundingClientRect();
  if (clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom) return null;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), probe.camera);
  const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3());
  if (!hit) return null;
  return frame === "disk" ? toGround(hit.x, hit.y, theta) : [hit.x, hit.y];
}
