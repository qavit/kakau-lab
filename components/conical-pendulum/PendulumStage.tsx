"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Stage3D, type BuildContext, type DragHandlers, type StageLabel, type Vec3, type ViewPreset } from "@/components/stage3d";
import { useT } from "@/components/circular-motion/explore/locale";
import { vectorsAt } from "@/lib/science/conicalPendulum";
import type { Layer } from "@/models/conical-serialization";
import { SPAN, TARGET_Z, arrowScales, frameOf } from "@/models/conical-scales";
import { accelerationOrigin, buildScene, type Rig } from "./scene";

/** The quantity pointed at in a formula, slider or diagram, as the page marks it on its root. */
function useHighlight() {
  const [highlight, setHighlight] = useState<string | null>(null);
  useEffect(() => {
    const root = document.querySelector(".sx");
    if (!root) return;
    const observer = new MutationObserver(() => setHighlight(root.getAttribute("data-hl")));
    observer.observe(root, { attributes: true, attributeFilter: ["data-hl"] });
    return () => observer.disconnect();
  }, []);
  return highlight;
}

interface Props {
  id: string;
  rigs: Rig[];
  layers: Layer[];
  /** Given: the bob can be dragged to another cone angle (and, seen from above, round its circle). */
  onDrag?: (theta: number, phase: number | null) => void;
  /** Called when a drag starts; returns what puts the setup back if the gesture turns out to be a pinch. */
  onDragStart?: () => () => void;
  tags?: string[];
  initialView?: "side";
  bar?: ReactNode;
}

export default function PendulumStage({ id, rigs, layers, onDrag, onDragStart, tags, initialView, bar }: Props) {
  const tr = useT();
  const highlight = useHighlight();
  const sight = useRef<Vec3>([0, 1, 0]);
  const horizontal = useRef(false);
  const restore = useRef<(() => void) | null>(null);
  const latest = useRef(rigs);
  useEffect(() => { latest.current = rigs; });

  /** The bob moves on the section plane through the axis; seen from above, on its own horizontal plane. */
  const plane = () => {
    const { solution, phase } = latest.current[0];
    const at = vectorsAt(solution, phase).position;
    const d = sight.current;
    const normal: Vec3 = [-Math.sin(phase), Math.cos(phase), 0];
    horizontal.current = Math.abs(d[2]) > 0.75;
    if (horizontal.current) return { point: at, normal: [0, 0, 1] as Vec3 };
    return { point: at, normal: Math.abs(d[0] * normal[0] + d[1] * normal[1]) > 0.35 ? normal : d };
  };
  const build = (context: BuildContext) => buildScene({ sight: (d) => { sight.current = d; }, rigs: latest.current.length, plane: onDrag && plane })(context);

  const [unlessFromAbove] = useState(() => (at: Vec3) => () => (sight.current[2] < -0.95 ? null : at));

  /* The frame stays put while quantities change and backs off only when something would not fit; it does not move
   * under a hand that is dragging. Its functions are read while drawing, not in render. */
  const [follow] = useState(() => {
    let held: ReturnType<typeof frameOf> | null = null;
    const fit = () => held ?? frameOf(latest.current.map((r) => r.solution));
    const frame = () => ({ span: fit().span, target: [0, 0, fit().z] as Vec3 });
    return {
      frame,
      // Square on to the plane of the axis and the bob, turning with it.
      section: () => ({ ...frame(), azimuth: (latest.current[0].phase * 180) / Math.PI - 90 }),
      freeze: (on: boolean) => { held = on ? fit() : null; },
    };
  });
  const preset = (id: string, label: [string, string], elevation: number, azimuth = -90): ViewPreset =>
    ({ id, label, azimuth, elevation, span: SPAN, target: [0, 0, TARGET_Z], follow: follow.frame });
  const oblique = preset("oblique", ["斜視", "Oblique"], 22, -52), top = preset("top", ["俯視", "Top"], 90), side = preset("side", ["側視", "Side"], 0);
  const section: ViewPreset = { ...preset("section", ["剖面跟隨", "Section"], 0), follow: follow.section };
  const views = initialView === "side" ? [side, oblique, top, section] : [oblique, top, side, section];

  const first = rigs[0];
  const s = first.solution;
  const vectors = vectorsAt(s, first.phase);
  const p = vectors.position;
  const along = (v: Vec3, k: number): Vec3 => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k];
  const k = arrowScales(s), unit = k.force;
  const labels: StageLabel[] = [];
  /** `upright` marks what a view from straight above cannot show: its label would only pile up on the centre. */
  const add = (layer: Layer, q: string, at: Vec3, text: ReactNode, visible = true, upright = false, offset?: [number, number]) => {
    if (!tags && layers.includes(layer) && visible) labels.push({ id: q, at: upright ? unlessFromAbove(at) : at, text, q, offset });
  };
  const round = s.kind === "conical";
  add("tension", "FT", along(vectors.tension, unit), <><var className="sx-sym">F</var><sub>T</sub></>);
  add("weight", "mg", along(vectors.weight, unit), <var className="sx-sym">mg</var>, true, true, [0, 12]);
  add("net", "Fnet", along(vectors.net, unit), <><var className="sx-sym">F</var><sub>net</sub> {tr("合力", "sum")}</>, round);
  add("velocity", "v", along(vectors.velocity, k.v), <var className="sx-sym">v</var>, round);
  add("acceleration", "a", (() => { const o = accelerationOrigin(p, first.phase); return [o[0] + vectors.acceleration[0] * k.a, o[1] + vectors.acceleration[1] * k.a, o[2] + vectors.acceleration[2] * k.a] as Vec3; })(), <var className="sx-sym">a</var>, round);
  add("radius", "R", [p[0] * 0.35, p[1] * 0.35, p[2]], <var className="sx-sym">R</var>, round && s.radius > 0.1);
  add("radius", "h", [0, 0, -s.depth * 0.62], <var className="sx-sym">h</var>, round, true);
  add("length", "L", [p[0] * 0.55, p[1] * 0.55, p[2] * 0.55], <var className="sx-sym">L</var>);
  const half = s.theta / 2, r = Math.min(0.32, s.length * 0.45) * 1.35;
  add("angle", "theta", [r * Math.sin(half) * Math.cos(first.phase), r * Math.sin(half) * Math.sin(first.phase), -r * Math.cos(half)], <var className="sx-sym">θ</var>, s.theta > 0.12, true);
  tags?.forEach((tag, i) => labels.push({ id: `tag-${i}`, at: vectorsAt(rigs[i].solution, rigs[i].phase).position, text: tag, offset: [0, 22], priority: 1 }));

  const drag: DragHandlers | undefined = onDrag && {
    onStart: () => { restore.current = onDragStart?.() ?? null; follow.freeze(true); },
    onEnd: ({ cancelled }) => { if (cancelled) restore.current?.(); restore.current = null; follow.freeze(false); },
    onMove: ({ world: [x, y, z] }) => {
      const { solution, phase } = latest.current[0];
      if (horizontal.current) {
        onDrag(Math.asin(Math.min(1, Math.hypot(x, y) / solution.length)), Math.atan2(y, x));
        return;
      }
      const radial = x * Math.cos(phase) + y * Math.sin(phase);
      onDrag(z >= 0 ? (radial > 0 ? Math.PI / 2 : 0) : Math.atan2(Math.max(0, radial), -z), null);
    },
  };

  return (
    <Stage3D id={id} className="cp-stage" views={views} state={{ rigs, layers, highlight }} build={build} labels={labels} drag={drag} bar={bar}
      label={onDrag
        ? tr("圓錐擺的 3D 場景，拖曳擺球可改變擺角", "3D scene of the conical pendulum; drag the bob to change the cone angle")
        : tr("多組圓錐擺的 3D 比較場景", "3D scene comparing several conical pendulums")} />
  );
}
