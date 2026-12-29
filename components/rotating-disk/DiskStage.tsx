"use client";

import { useMemo, useRef, type ReactNode, type RefObject } from "react";
import { useT } from "@/components/circular-motion/explore/locale";
import { Stage3D, standardViews, type DragInfo, type StageLabel } from "@/components/stage3d";
import { toGround } from "@/lib/science/rotatingDisk";
import { OMEGA, clamp, dropPuck, holdPuck, setTarget } from "@/models/rotating-disk";
import { buildDisk, type Anchors, type Probe, type SceneInput } from "./scene";
import type { Disk } from "./useDisk";

interface Props extends Omit<SceneInput, "sim"> {
  id: string;
  disk: Disk;
  onSelect: (id: number | null) => void;
  probe: Probe;
  rootRef: RefObject<HTMLDivElement | null>;
  bar: ReactNode;
  /** Notice shown when a flick set a new target speed. */
  onFlick?: (omega: number) => void;
  /** Notice shown when holding the disk still braked it. */
  onBrake?: () => void;
}
/** A press this long that stays within this many CSS px brakes the disk. */
const HOLD_MS = 500;
const HOLD_PX = 8;

export default function DiskStage({ id, disk, layers, frame, selected, onSelect, probe, rootRef, bar, onFlick, onBrake }: Props) {
  const tr = useT();
  const anchors = useMemo<Anchors>(() => ({}), []);
  const sim = disk.state;
  const views = useMemo(() => standardViews(0.54, [0, 0, -0.03]), []);
  const input: SceneInput = { sim, layers, frame, selected };
  const ground = (x: number, y: number) => (frame === "disk" ? toGround(x, y, sim.theta) : ([x, y] as const));
  /** The sim as the drag found it: a second finger cancels a drag and puts the puck back. */
  const before = useRef(sim);
  const press = useRef({ at: 0, from: [0, 0] as [number, number], moved: false, resume: false });
  const puckId = (drag: DragInfo) => (drag.id.startsWith("puck-") ? Number(drag.id.slice(5)) : null);

  const fromGround = frame === "disk" ? tr("地面", " ground") : "";
  const labels: StageLabel[] = [
    ...sim.pucks.map((p) => ({ id: `puck-${p.id}`, at: () => anchors[`puck-${p.id}`] ?? null, text: <b>{p.id}</b>, offset: [0, -12] as [number, number], priority: 2 })),
    { id: "friction", at: () => anchors.friction ?? null, text: "f", q: "force", priority: 1 },
    { id: "velocity", at: () => anchors.velocity ?? null, text: `v${fromGround}`, q: "velocity", priority: 1 },
    { id: "relative", at: () => anchors.relative ?? null, text: tr("v相對", "v rel"), priority: 1 },
    { id: "acceleration", at: () => anchors.acceleration ?? null, text: `a${fromGround}`, q: "acceleration", priority: 1 },
  ];

  return (
    <div ref={rootRef} className="disk-stage-wrap">
      <Stage3D<SceneInput>
        id={id}
        className="disk-stage"
        label={tr("立體轉盤。拖曳盤面撥動轉盤，拖曳圓片移動它；在空白處拖曳旋轉視角", "3D turntable. Drag the disk to flick it, drag a puck to move it; drag elsewhere to orbit")}
        views={views}
        state={input}
        build={(context) => buildDisk(context, anchors, probe)}
        labels={labels}
        bar={bar}
        drag={{
          onStart: (drag) => {
            const n = puckId(drag);
            if (n !== null) onSelect(n);
            before.current = sim;
            // Riding the disk, a puck under a still finger would drift with the ground: the clock waits.
            const resume = n !== null && frame === "disk" && disk.playing;
            if (resume) disk.setPlaying(false);
            press.current = { at: performance.now(), from: drag.point, moved: false, resume };
            return true;
          },
          onMove: (drag) => {
            const n = puckId(drag);
            if (Math.hypot(drag.point[0] - press.current.from[0], drag.point[1] - press.current.from[1]) > HOLD_PX) press.current.moved = true;
            if (n === null || Math.hypot(drag.world[0] - drag.start[0], drag.world[1] - drag.start[1]) < 0.008) return;
            const [x, y] = ground(drag.world[0], drag.world[1]);
            disk.edit((s) => holdPuck(s, n, x, y));
          },
          onEnd: (drag) => {
            const n = puckId(drag);
            if (n !== null) {
              const was = before.current.pucks.find((p) => p.id === n);
              disk.edit((s) => (drag.cancelled && was ? { ...s, pucks: s.pucks.map((p) => (p.id === n ? was : p)) } : dropPuck(s, n)));
              if (press.current.resume) disk.setPlaying(true);
              return;
            }
            if (drag.cancelled) return;
            if (!press.current.moved) {
              if (performance.now() - press.current.at < HOLD_MS) return;
              disk.edit((s) => setTarget(s, 0));
              disk.setPlaying(true);
              onBrake?.();
              return;
            }
            const [x, y] = [drag.world[0], drag.world[1]];
            const r2 = x * x + y * y;
            if (r2 < 0.004 || Math.hypot(x - drag.start[0], y - drag.start[1]) < 0.03) return;
            // the hand's angular velocity about the axle becomes the motor's target
            const hand = (x * drag.velocity[1] - y * drag.velocity[0]) / r2;
            const omega = clamp(Math.round((hand + (frame === "disk" ? sim.omega : 0)) * 20) / 20, OMEGA);
            disk.edit((s) => setTarget(s, omega));
            disk.setPlaying(true);
            onFlick?.(omega);
          },
        }}
        onTap={() => onSelect(null)}
      />
    </div>
  );
}
