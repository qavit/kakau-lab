"use client";

import { useCallback, useRef } from "react";
import * as THREE from "three";
import { useT } from "@/components/circular-motion/explore/locale";
import { Stage3D, createArrow, type Arrow, type BuildContext, type DragHandlers, type Frame, type SceneHandle, type StageLabel, type ViewPreset, type Vec3 } from "@/components/stage3d";
import type { BankState } from "@/lib/science/bankedTurn";
import { RANGES, deg, rad, type Setup } from "@/models/banked-turn";
import { HALF_WIDTH, LIFT, carPoint, drawnRadius, forceVectors, frame, radiusFromDrawn, roadPoint } from "@/models/banked-turn-geometry";
import type { Layer } from "@/models/banked-turn-serialization";

interface Scene { setup: Setup; state: BankState; phase: number; layers: Layer[] }

/** fixed azimuths of the two road handles, so they stay put while the car drives */
const BANK_AT = -0.35;
const RADIUS_AT = -2.6;
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const times = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

/** Drawn length per newton: the weight is 2.2 units unless a larger force would leave the stage. */
function forceScale(state: BankState) {
  return Math.min(2.2 / state.weight, 3.2 / Math.max(state.normal, Math.abs(state.friction), state.resultant));
}
/** The points of the vector arrows' tips, shared by the drawing and the labels. */
function tips({ setup, state, phase }: Scene) {
  const theta = rad(setup.theta);
  const at = carPoint(setup.r, theta, phase);
  const f = forceVectors(phase, theta, state);
  const k = forceScale(state);
  const basis = frame(phase, theta);
  return {
    at, k, basis, theta,
    N: add(at, f.normal, k), mg: add(at, f.weight, k), f: add(at, f.friction, k), net: add(at, f.net, k),
    v: add(at, basis.forward, setup.v / 18), a: add(at, basis.radial, -Math.min(2.6, (state.acceleration / 9.81) * 1.6)),
    forces: f,
  };
}

function lathe(points: [number, number][], material: THREE.Material, from = 0, length = Math.PI * 2) {
  // LatheGeometry turns (radius, height) about +y; rotating by 90° about x makes height the z axis, and its
  // angle 0 (+z) becomes −y, hence the quarter turn.
  const geometry = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), Math.max(6, Math.round((length / (Math.PI * 2)) * 144)), from + Math.PI / 2, length);
  geometry.rotateX(Math.PI / 2);
  return new THREE.Mesh(geometry, material);
}
const line = (points: Vec3[], material: THREE.LineBasicMaterial | THREE.LineDashedMaterial) => {
  const object = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p))), material);
  object.computeLineDistances();
  return object;
};
const onTop = (object: THREE.Object3D, order = 10) => object.traverse((o) => {
  const material = (o as THREE.Mesh).material as THREE.Material | undefined;
  if (material) { material.depthTest = false; material.transparent = true; o.renderOrder = order; }
});

function car() {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: "#c9d6e0", roughness: 0.5, transparent: true, opacity: 0.92 });
  const glass = new THREE.MeshStandardMaterial({ color: "#3d6a85", roughness: 0.2 });
  const rubber = new THREE.MeshStandardMaterial({ color: "#0b0f14", roughness: 0.9 });
  const box = (l: number, w: number, h: number, x: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(l, w, h), material);
    mesh.position.set(x, 0, z);
    group.add(mesh);
  };
  // the group's origin is the point mass, CAR_HEIGHT above the road; x forward, y left, z road normal
  box(1.15, 0.56, 0.2, 0, -0.08, paint);
  box(0.55, 0.5, 0.2, -0.08, 0.12, glass);
  for (const x of [-0.36, 0.38]) for (const y of [-0.3, 0.3]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 20), rubber);
    wheel.position.set(x, y, -0.16);
    group.add(wheel);
  }
  return group;
}

function build({ scene, addDraggable, track }: BuildContext, seen: (view: string) => void): SceneHandle<Scene> {
  const asphalt = new THREE.MeshStandardMaterial({ color: "#44586a", roughness: 0.95, side: THREE.DoubleSide });
  const bank = new THREE.MeshStandardMaterial({ color: "#24415a", roughness: 0.95, side: THREE.DoubleSide });
  const paint = new THREE.LineBasicMaterial({ color: "#e8f1f6" });
  const dashes = new THREE.LineDashedMaterial({ color: "#e8f1f6", dashSize: 0.22, gapSize: 0.18 });
  const faint = new THREE.LineDashedMaterial({ color: "#9db4c4", dashSize: 0.12, gapSize: 0.1 });

  const road = new THREE.Group();
  scene.add(road);
  let built = "";
  const rebuild = (r: number, theta: number, slice: number | null) => {
    const key = `${r}|${theta}|${slice}`;
    if (key === built) return;
    built = key;
    road.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    road.clear();
    const R = drawnRadius(r), c = Math.cos(theta), s = Math.sin(theta);
    const inner: [number, number] = [R - HALF_WIDTH * c, LIFT], outer: [number, number] = [R + HALF_WIDTH * c, LIFT + 2 * HALF_WIDTH * s];
    // the cross-section view shows a short slice of the same road, so nothing of the ring stands in front of it
    const [from, length] = slice === null ? [0, Math.PI * 2] : [slice - 0.12 / R, 0.24 / R];
    road.add(lathe([inner, outer], asphalt, from, length));
    road.add(lathe([[outer[0], 0], outer], bank, from, length));
    road.add(lathe([inner, [inner[0], 0]], bank, from, length));
    road.add(lathe([[inner[0], 0], [outer[0], 0]], bank, from, length));
    if (slice !== null) {
      // outline of the cut face
      const corner = ([rho, z]: [number, number]): Vec3 => [rho * Math.cos(slice), rho * Math.sin(slice), z];
      road.add(line([inner, outer, [outer[0], 0], [inner[0], 0], inner].map((p) => corner(p as [number, number])), paint));
      return;
    }
    const ring = (s2: number, lift = 0.012) => Array.from({ length: 145 }, (_, i): Vec3 => add(roadPoint(r, theta, (i / 144) * Math.PI * 2, s2), [0, 0, lift]));
    road.add(line(ring(-HALF_WIDTH * 0.92), paint), line(ring(HALF_WIDTH * 0.92), paint), line(ring(0), dashes));
  };

  const centre = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 16).rotateX(Math.PI / 2).translate(0, 0, 0.25), new THREE.MeshBasicMaterial({ color: "#e8f1f6" }));
  scene.add(centre);
  const vehicle = car();
  scene.add(vehicle);
  track("car", vehicle);

  const knob = () => new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 16), new THREE.MeshBasicMaterial({ color: "#9bd7dd" }));
  const bankKnob = knob(), radiusKnob = knob();
  scene.add(bankKnob, radiusKnob);
  addDraggable("bank", bankKnob, { plane: () => ({ point: bankKnob.position.toArray() as Vec3, normal: frame(BANK_AT, 0).forward }), priority: 2 });
  addDraggable("radius", radiusKnob, { priority: 1 });

  const vector = (color: string, radius = 0.035, opacity = 1) => {
    const arrow = createArrow({ color, radius, opacity });
    onTop(arrow.object);
    scene.add(arrow.object);
    return arrow;
  };
  const arrows: Record<"N" | "mg" | "f" | "net" | "v" | "a" | "slip", Arrow> = {
    N: vector("#4ade9f"), mg: vector("#d5dee6"), f: vector("#ff9f45"), net: vector("#ff7fa0", 0.06), v: vector("#5cc2ff"), a: vector("#ff7fa0"), slip: vector("#ffd60a", 0.05),
  };
  const guides = new THREE.Group();
  scene.add(guides);

  return {
    update(data: Scene, view: Frame) {
      const { setup, state, layers, phase } = data;
      const t = tips(data);
      const section = view.view === "section";
      seen(view.view);
      rebuild(setup.r, t.theta, section ? phase : null);
      centre.visible = !section;
      bankKnob.visible = radiusKnob.visible = !section && view.view !== "follow";
      bankKnob.position.set(...roadPoint(setup.r, t.theta, BANK_AT, HALF_WIDTH));
      radiusKnob.position.set(...add(roadPoint(setup.r, t.theta, RADIUS_AT, 0), [0, 0, 0.1]));
      vehicle.position.set(...t.at);
      const x = new THREE.Vector3(...t.basis.forward), z = new THREE.Vector3(...t.basis.normal);
      vehicle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));

      for (const [key, arrow] of Object.entries(arrows)) arrow.setColor(view.color(({ N: "--q-normal", mg: "--q-gravity", f: "--q-force", net: "--q-acceleration", v: "--q-velocity", a: "--q-acceleration", slip: "--q-omega" } as Record<string, string>)[key]));
      const forces = layers.includes("forces");
      const vec = (tip: Vec3): Vec3 => add(tip, t.at, -1);
      const zero: Vec3 = [0, 0, 0];
      arrows.mg.set(t.at, forces ? vec(t.mg) : zero);
      // a requirement that no force can meet is drawn dashed, never as a force
      arrows.N.set(t.at, forces && state.feasible ? vec(t.N) : zero);
      arrows.f.set(t.at, forces && state.feasible ? vec(t.f) : zero);
      arrows.net.set(t.at, forces && state.feasible ? vec(t.net) : zero);
      arrows.v.set(t.at, layers.includes("velocity") && state.feasible ? vec(t.v) : zero);
      arrows.a.set(t.at, layers.includes("acceleration") && state.feasible && !(forces && !section) ? vec(t.a) : zero);
      // direction the car would start to slide: an arrow on the road beside it, not a path
      const slipAt = add(add(roadPoint(setup.r, t.theta, phase, 0), t.basis.forward, 0.85), t.basis.normal, 0.06);
      arrows.slip.set(slipAt, state.feasible ? zero : times(t.basis.upSlope, state.kind === "slides-down" ? -0.9 : 0.9));

      guides.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      guides.clear();
      const dashed = (points: Vec3[], color: string, top = true) => {
        const object = line(points, new THREE.LineDashedMaterial({ color, dashSize: 0.1, gapSize: 0.07 }));
        if (top) onTop(object);
        guides.add(object);
      };
      if (forces && !state.feasible) {
        dashed([t.at, t.N], view.color("--q-normal"));
        dashed([t.at, t.f], view.color("--q-force"));
      }
      if (forces && layers.includes("components")) {
        // horizontal and vertical parts of N and f
        for (const [tip, color] of [[t.N, "--q-normal"], [t.f, "--q-force"]] as const) {
          const corner: Vec3 = [t.at[0], t.at[1], tip[2]];
          dashed([t.at, corner, tip], view.color(color));
        }
      }
      if (section) {
        const foot = roadPoint(setup.r, t.theta, phase, -HALF_WIDTH);
        dashed([foot, add(foot, t.basis.radial, 2.4)], view.color("--q-theta"), false);
        const arc = Array.from({ length: 25 }, (_, i): Vec3 => { const a = (i / 24) * t.theta; return add(add(foot, t.basis.radial, 0.8 * Math.cos(a)), [0, 0, 1], 0.8 * Math.sin(a)); });
        guides.add(line(arc, new THREE.LineBasicMaterial({ color: view.color("--q-theta") })));
      } else {
        dashed([[0, 0, 0.02], add(roadPoint(setup.r, t.theta, phase, 0), [0, 0, 0.02])], view.color("--q-radius", "#9db4c4"), false);
      }
      faint.color.set("#9db4c4");
    },
  };
}

export default function BankStage({ setup, state, phase, layers, onChange, bar }: Scene & { onChange: (change: Partial<Setup>) => void; bar?: React.ReactNode }) {
  const tr = useT();
  const data: Scene = { setup, state, phase, layers };
  const t = tips(data);
  const az = deg(phase) - 90;
  const span = 6.2;
  const views: ViewPreset[] = [
    { id: "oblique", label: ["斜視", "Oblique"], azimuth: -55, elevation: 33, span, target: [0, 0, 0.4] },
    { id: "top", label: ["俯視", "Top"], azimuth: -90, elevation: 90, span: 7.2, target: [0, 0, 0] },
    { id: "side", label: ["側視", "Side"], azimuth: -90, elevation: 0, span, target: [0, 0, 0.8] },
    { id: "follow", label: ["跟車", "Follow car"], azimuth: -90, elevation: 20, span: 2.4, target: [0, 0, 0], follow: () => ({ azimuth: az, target: t.at }) },
    { id: "section", label: ["徑向截面", "Cross-section"], azimuth: -90, elevation: 0, span: 3.3, target: [0, 0, 0], follow: () => ({ azimuth: az, target: t.at }) },
  ];
  const forces = layers.includes("forces");
  const need = state.feasible ? "" : tr("所需 ", "required ");
  const theta = rad(setup.theta);
  const foot = roadPoint(setup.r, theta, phase, -HALF_WIDTH);
  /** the view being drawn, read when the labels are placed */
  const drawn = useRef("oblique");
  const inSection = () => drawn.current === "section";
  const labels: StageLabel[] = [
    { id: "N", at: forces ? t.N : null, text: `${need}N`, q: "normal", priority: 5 },
    { id: "mg", at: () => (forces && drawn.current !== "top" ? t.mg : null), text: "mg", q: "gravity", priority: 5 },
    { id: "f", at: forces ? (Math.abs(state.friction) < 5 ? add(t.at, t.basis.upSlope, 0.6) : t.f) : null, text: Math.abs(state.friction) < 5 ? "f = 0" : `${need}f`, q: "force", priority: 4, offset: [22, -10] },
    { id: "net", at: forces && state.feasible && state.resultant >= 5 ? t.net : null, text: tr("合力 ΣF", "resultant ΣF"), q: "acceleration", priority: 3 },
    { id: "v", at: layers.includes("velocity") && state.feasible && setup.v > 0 ? t.v : null, text: "v", q: "velocity", priority: 2 },
    { id: "a", at: () => (layers.includes("acceleration") && state.feasible && setup.v > 0 && (!forces || inSection()) ? t.a : null), text: "a", q: "acceleration", priority: 1 },
    { id: "slip", at: state.feasible ? null : add(add(roadPoint(setup.r, theta, phase, state.kind === "slides-down" ? -0.9 : 0.9), t.basis.forward, 0.85), [0, 0, 1], 0.2), text: tr("起滑方向", "slide would start"), q: "omega", priority: 4 },
    { id: "centre", at: () => (inSection() ? null : [0, 0, 0.75]), text: tr("圓心", "centre") },
    { id: "inwards", at: () => (inSection() ? add(t.at, t.basis.radial, -1.9) : null), text: tr("← 圓心", "← centre") },
    { id: "r", at: () => (inSection() ? null : add(times(roadPoint(setup.r, theta, phase, 0), 0.55), [0, 0, 0.15])), text: `r = ${setup.r.toFixed(0)} m`, q: "radius" },
    { id: "theta", at: () => (inSection() ? add(add(foot, t.basis.radial, 1.15), [0, 0, 1], 0.42 * Math.sin(theta) + 0.12) : add(roadPoint(setup.r, theta, BANK_AT, HALF_WIDTH), [0, 0, 0.45])), text: `θ = ${setup.theta.toFixed(1)}°`, q: "theta", priority: 2 },
  ];
  /** what a cancelled drag (a second finger turned it into a pinch) gives back */
  const before = useRef<Partial<Setup>>({});
  const drag: DragHandlers = {
    onStart() { before.current = { r: setup.r, theta: setup.theta }; },
    onEnd(info) { if (info.cancelled) onChange(before.current); },
    onMove(info) {
      const rho = Math.hypot(info.world[0], info.world[1]);
      if (info.id === "bank") {
        // angle of the outer edge about the inner one, in the radial plane of the handle
        const out = info.world[0] * Math.cos(BANK_AT) + info.world[1] * Math.sin(BANK_AT);
        const angle = deg(Math.atan2(info.world[2] - LIFT, Math.max(0.01, out - (drawnRadius(setup.r) - HALF_WIDTH))));
        onChange({ theta: Math.round(Math.min(RANGES.theta.max, Math.max(0, angle)) * 2) / 2 });
      } else onChange({ r: Math.round(Math.min(RANGES.r.max, Math.max(RANGES.r.min, radiusFromDrawn(rho))) / 5) * 5 });
    },
  };
  const make = useCallback((context: BuildContext) => build(context, (view) => { drawn.current = view; }), []);
  return (
    <Stage3D<Scene> id="banked-turn" className="bank-stage" views={views} state={data} build={make} labels={labels} drag={drag} bar={bar}
      label={tr("傾斜彎道的 3D 場景：可拖曳路面外緣的圓點改傾角，拖曳路中線的圓點改半徑", "3D banked curve: drag the dot on the outer edge to change the bank angle, the dot on the centre line to change the radius")} />
  );
}
