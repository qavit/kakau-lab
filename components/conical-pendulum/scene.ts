/* The 3D scene: support, string, bob, orbit, markers and world-space vectors. It only reads the solutions it is
 * given. 1 world unit = 1 m, z up, support at the origin. */
import * as THREE from "three";
import { createArrow, type BuildContext, type SceneHandle, type Vec3 } from "@/components/stage3d";
import { vectorsAt, type Solution } from "@/lib/science/conicalPendulum";
import { arrowScales } from "@/models/conical-scales";
import type { Layer } from "@/models/conical-serialization";
import { STAGE } from "./visual";

/** a and F_net point the same way, so a is drawn from just behind and below the bob. */
export const accelerationOrigin = (p: Vec3, phase: number): Vec3 => [p[0] + 0.07 * Math.sin(phase), p[1] - 0.07 * Math.cos(phase), p[2] - 0.08];

const AXIS_END = -2.15;

export interface Rig { solution: Solution; phase: number; color?: string }
export interface SceneState { rigs: Rig[]; layers: Layer[]; highlight: string | null }

const scaled = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function line(color: string, dashed = false) {
  const material = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.045, gapSize: 0.03, transparent: true }) : new THREE.LineBasicMaterial({ color, transparent: true });
  const object = new THREE.Line(new THREE.BufferGeometry(), material);
  object.frustumCulled = false;
  return {
    object,
    set(points: Vec3[]) {
      object.geometry.dispose();
      object.geometry = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)));
      if (dashed) object.computeLineDistances();
    },
  };
}
const ring = (radius: number, z: number): Vec3[] => Array.from({ length: 97 }, (_, i) => [radius * Math.cos((i / 48) * Math.PI), radius * Math.sin((i / 48) * Math.PI), z]);

/** A thin solid rod between two points. */
function rod(color: string, radius: number) {
  const object = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 10).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color, transparent: true }));
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  return {
    object,
    set(from: Vec3, to: Vec3) {
      dir.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      const length = dir.length();
      object.visible = length > 1e-6;
      object.position.set(...from);
      object.scale.set(1, length, 1);
      if (length > 1e-6) object.quaternion.setFromUnitVectors(up, dir.divideScalar(length));
    },
  };
}

/** The sum of the forces, drawn dashed with an open head so that it does not read as a third force. */
function resultantArrow(color: string) {
  const object = new THREE.Group();
  const dashes = Array.from({ length: 3 }, () => rod(color, 0.016));
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.11, 24, 1, true).translate(0, -0.055, 0), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true }));
  object.add(...dashes.map((d) => d.object), head);
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  return {
    object,
    set(from: Vec3, v: Vec3) {
      const length = Math.hypot(...v);
      object.visible = length > 0.02;
      if (!object.visible) return;
      const short = Math.min(1, length / 0.22);
      const reach = length - 0.11 * short;
      const at = (k: number): Vec3 => [from[0] + (v[0] * k) / length, from[1] + (v[1] * k) / length, from[2] + (v[2] * k) / length];
      dashes.forEach((dash, i) => dash.set(at((i / 3) * reach), at(((i + 0.62) / 3) * reach)));
      head.position.set(...plus(from, v));
      head.scale.setScalar(short);
      head.quaternion.setFromUnitVectors(up, dir.set(...v).divideScalar(length));
    },
  };
}

function createRig(scene: THREE.Scene) {
  const group = new THREE.Group();
  const string = rod(STAGE.L, 0.008);
  const bob = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshStandardMaterial({ color: STAGE.bob, roughness: 0.35, metalness: 0.2 }));
  const orbit = line(STAGE.orbit);
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(1, 1, 72, 1, true).translate(0, -0.5, 0).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: STAGE.cone, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
  );
  const radius = line(STAGE.R);
  const depth = line(STAGE.h);
  const length = line(STAGE.L, true);
  const arc = line(STAGE.theta);
  const arrow = (color: string) => createArrow({ color, radius: 0.012 });
  const tension = arrow(STAGE.FT), weight = arrow(STAGE.mg), net = resultantArrow(STAGE.Fnet), velocity = arrow(STAGE.v), acceleration = arrow(STAGE.a);
  const vertical = line(STAGE.FT, true), sides = line(STAGE.FT, true), across = line(STAGE.FT, true);
  group.add(string.object, bob, orbit.object, cone, radius.object, depth.object, length.object, arc.object,
    tension.object, weight.object, net.object, velocity.object, acceleration.object, vertical.object, sides.object, across.object);
  scene.add(group);

  return {
    group,
    bob,
    update({ solution: s, phase, color }: Rig, { layers, highlight }: SceneState) {
      const on = (l: Layer) => layers.includes(l);
      const v = vectorsAt(s, phase);
      const p = v.position;
      string.set([0, 0, 0], p);
      bob.position.set(...p);
      bob.scale.setScalar(0.05 + 0.028 * Math.cbrt(s.mass));
      (bob.material as THREE.MeshStandardMaterial).color.set(color ?? STAGE.bob);
      const round = s.kind === "conical";
      orbit.object.visible = round && on("orbit");
      if (round) orbit.set(ring(s.radius, -s.depth));
      cone.visible = round && on("cone");
      cone.scale.set(Math.max(1e-4, s.radius), Math.max(1e-4, s.radius), s.depth);
      radius.object.visible = round && on("radius");
      radius.set([[0, 0, -s.depth], p]);
      radius.object.position.z = on("net") ? -0.012 : 0;
      depth.object.visible = on("radius");
      depth.set([[0, 0, 0], [0, 0, -s.depth]]);
      // A dimension line beside the string for L.
      const out: Vec3 = [-0.06 * Math.sin(phase), 0.06 * Math.cos(phase), 0];
      length.object.visible = on("length");
      length.set([out, plus(p, out)]);
      arc.object.visible = round && on("angle");
      const r = Math.min(0.32, s.length * 0.45);
      arc.set(Array.from({ length: 33 }, (_, i) => {
        const t = (i / 32) * s.theta;
        return [r * Math.sin(t) * Math.cos(phase), r * Math.sin(t) * Math.sin(phase), -r * Math.cos(t)] as Vec3;
      }));
      const k = arrowScales(s), unit = k.force;
      const zero: Vec3 = [0, 0, 0];
      tension.set(p, on("tension") ? scaled(v.tension, unit) : zero);
      weight.set(p, on("weight") ? scaled(v.weight, unit) : zero);
      net.set(p, on("net") ? scaled(v.net, unit) : zero);
      velocity.set(p, on("velocity") ? scaled(v.velocity, k.v) : zero);
      acceleration.set(accelerationOrigin(p, phase), on("acceleration") ? scaled(v.acceleration, k.a) : zero);
      const tip = plus(p, scaled(v.tension, unit));
      const upTip: Vec3 = [p[0], p[1], tip[2]];
      const flatTip: Vec3 = [tip[0], tip[1], p[2]];
      vertical.object.visible = sides.object.visible = across.object.visible = on("components") && round;
      vertical.set([p, upTip]);
      sides.set([upTip, tip, flatTip]);
      across.set([p, flatTip]);
      // Linked highlighting: the pointed quantity stays, the other marks step back.
      const marks: [THREE.Object3D, string][] = [[tension.object, "FT"], [weight.object, "mg"], [net.object, "Fnet"], [velocity.object, "v"], [acceleration.object, "a"], [radius.object, "R"], [arc.object, "theta"], [string.object, "L"], [depth.object, "h"]];
      // Only a mark that is on screen may take the others' place.
      const active = marks.some(([object, q]) => q === highlight && object.visible) ? highlight : null;
      for (const [object, q] of marks) {
        object.traverse((o) => {
          const material = (o as THREE.Mesh).material as THREE.Material | undefined;
          if (!material) return;
          material.transparent = true;
          material.opacity = active && active !== q ? 0.2 : 1;
        });
      }
    },
  };
}

export interface SceneHooks {
  /** Told the camera's line of sight on each frame, so that a drag can be mapped onto a surface seen well. */
  sight: (direction: Vec3) => void;
  rigs: number;
  /** The surface a drag of the bob is mapped onto; given only where dragging is offered. */
  plane?: () => { point: Vec3; normal: Vec3 };
}

export function buildScene(hooks: SceneHooks) {
  return (context: BuildContext): SceneHandle<SceneState> => {
    const { scene } = context;
    // Support: a ceiling plate and the pivot; then the axis.
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: STAGE.support, metalness: 0.4, roughness: 0.5 }));
    plate.position.z = 0.1;
    const stem = rod(STAGE.support, 0.022);
    stem.set([0, 0, 0.1], [0, 0, 0]);
    const pivot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 14), new THREE.MeshStandardMaterial({ color: STAGE.label }));
    const axis = line(STAGE.support, true);
    axis.set([[0, 0, 0], [0, 0, AXIS_END]]);
    const plateMaterial = plate.material as THREE.MeshStandardMaterial;
    plateMaterial.transparent = true;
    scene.add(plate, stem.object, pivot, axis.object);
    const rigs = Array.from({ length: hooks.rigs }, () => createRig(scene));
    rigs.forEach((rig, i) => {
      if (hooks.plane && i === 0) context.addDraggable("bob", rig.bob, { radius: 26, priority: 1, plane: hooks.plane });
      else context.track(`bob-${i + 1}`, rig.bob);
    });
    const sight = new THREE.Vector3();
    return {
      update(state, frame) {
        rigs.forEach((rig, i) => {
          rig.group.visible = Boolean(state.rigs[i]);
          if (state.rigs[i]) rig.update(state.rigs[i], state);
        });
        frame.camera.getWorldDirection(sight);
        // Seen from above, the support plate must not hide what hangs under it.
        plateMaterial.opacity = sight.z < -0.6 ? 0.15 : 1;
        plateMaterial.depthWrite = sight.z >= -0.6;
        hooks.sight([sight.x, sight.y, sight.z]);
      },
    };
  };
}
