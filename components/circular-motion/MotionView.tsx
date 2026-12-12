"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { ucmKinematics, type InstantComparison, type UcmSetup } from "@/lib/science/circularMotion";
import type { UcmLayers } from "@/models/circular-motion";
import Arrow from "./Arrow";
import { UCM_COLORS as C } from "./palette";
import type { UcmCopy } from "./copy";

const SIZE = 440;
const CX = SIZE / 2;
const CY = SIZE / 2;
const PX_PER_M = 46;
const V_PX = 16; // px per m/s
const A_PX = 3; // px per m/s²
const A_CAP = 150;

const toScreen = (x: number, y: number): [number, number] => [CX + x * PX_PER_M, CY - y * PX_PER_M];

export interface MotionViewProps {
  setup: UcmSetup;
  time: number;
  layers: UcmLayers;
  showAcceleration: boolean;
  comparison: InstantComparison | null;
  copy: UcmCopy;
  onAngle: (theta: number) => void;
}

export default function MotionView({ setup, time, layers, showAcceleration, comparison, copy, onAngle }: MotionViewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const k = ucmKinematics(setup, time);
  const [ox, oy] = toScreen(k.position[0], k.position[1]);
  const R = setup.radius * PX_PER_M;

  const angleFromPointer = (event: PointerEvent<SVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return null;
    const x = ((event.clientX - rect.left) / rect.width) * SIZE - CX;
    const y = CY - ((event.clientY - rect.top) / rect.height) * SIZE;
    return x === 0 && y === 0 ? null : Math.atan2(y, x);
  };
  const onPointerDown = (event: PointerEvent<SVGElement>) => { event.currentTarget.setPointerCapture(event.pointerId); const a = angleFromPointer(event); if (a !== null) onAngle(a); };
  const onPointerMove = (event: PointerEvent<SVGElement>) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; const a = angleFromPointer(event); if (a !== null) onAngle(a); };
  const onKeyDown = (event: KeyboardEvent<SVGElement>) => {
    const step = (event.shiftKey ? 1 : 5) * (Math.PI / 180);
    if (event.key === "ArrowRight" || event.key === "ArrowUp") { event.preventDefault(); onAngle(k.theta + step); }
    else if (event.key === "ArrowLeft" || event.key === "ArrowDown") { event.preventDefault(); onAngle(k.theta - step); }
  };

  // Trail: the arc swept during the last revolution, up to now.
  let trail: string | null = null;
  if (layers.trail && setup.omega !== 0 && time > 0) {
    const sweep = Math.min(Math.abs(setup.omega) * time, 2 * Math.PI) * Math.sign(setup.omega);
    const points = Array.from({ length: 49 }, (_, i) => {
      const th = k.theta - sweep * (1 - i / 48);
      const [x, y] = toScreen(setup.radius * Math.cos(th), setup.radius * Math.sin(th));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    trail = points.join(" ");
  }

  const vLen = k.speed * V_PX;
  const [vx, vy] = k.speed === 0 ? [0, 0] : [k.velocity[0] / k.speed, k.velocity[1] / k.speed];
  const aRaw = k.centripetal * A_PX;
  const aLen = Math.min(aRaw, A_CAP);
  const capped = aRaw > A_CAP && layers.acceleration && showAcceleration;
  const [ax, ay] = k.centripetal === 0 ? [0, 0] : [k.acceleration[0] / k.centripetal, k.acceleration[1] / k.centripetal];

  const marker = (t: number, label: string, shape: "ring" | "square") => {
    const m = ucmKinematics(setup, t);
    const [mx, my] = toScreen(m.position[0], m.position[1]);
    const len = m.speed * V_PX;
    const [ux, uy] = m.speed === 0 ? [0, 0] : [m.velocity[0] / m.speed, m.velocity[1] / m.speed];
    return (
      <g key={label}>
        {len > 1 && <Arrow x1={mx} y1={my} x2={mx + ux * len} y2={my - uy * len} color={shape === "ring" ? C.velocity : C.v2} width={1.8} dash={shape === "ring" ? undefined : "2 3"} head={7} />}
        {shape === "ring" ? <circle cx={mx} cy={my} r={9} fill="none" stroke={C.dv} strokeWidth="2.5" /> : <rect x={mx - 8} y={my - 8} width="16" height="16" fill="none" stroke={C.dv} strokeWidth="2.5" />}
        <text x={mx + (mx >= CX ? 14 : -14)} y={my + (my >= CY ? 22 : -14)} fill={C.dv} fontSize="14" fontWeight="700" textAnchor="middle">{label}</text>
      </g>
    );
  };

  const degrees = (((k.theta * 180) / Math.PI) % 360 + 360) % 360;

  return (
    <div className="ucm-stage">
      <svg ref={svgRef} className="ucm-svg" viewBox={`0 0 ${SIZE} ${SIZE}`} role="group" aria-label={copy.view.label}>
        <rect width={SIZE} height={SIZE} fill={C.surface} />
        <line x1="14" y1={CY} x2={SIZE - 14} y2={CY} stroke={C.axis} strokeWidth="1" />
        <line x1={CX} y1="14" x2={CX} y2={SIZE - 14} stroke={C.axis} strokeWidth="1" />
        <text x={SIZE - 18} y={CY - 6} fill={C.axis} fontSize="13" textAnchor="end">x</text>
        <text x={CX + 8} y="26" fill={C.axis} fontSize="13">y</text>
        <circle cx={CX} cy={CY} r={R} fill="none" stroke={C.circle} strokeWidth="1.5" strokeDasharray="5 5" />
        <circle cx={CX} cy={CY} r="3" fill={C.axis} />
        {trail && <polyline points={trail} fill="none" stroke={C.trail} strokeOpacity="0.45" strokeWidth="5" strokeLinecap="round" />}
        {layers.angle && (() => {
          const rr = Math.min(34, R * 0.5);
          const end = toScreen((rr / PX_PER_M) * Math.cos(k.theta), (rr / PX_PER_M) * Math.sin(k.theta));
          const thetaMod = ((k.theta % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
          const large = thetaMod > Math.PI ? 1 : 0;
          return <g><path d={`M ${CX + rr} ${CY} A ${rr} ${rr} 0 ${large} 0 ${end[0]} ${end[1]}`} fill="none" stroke={C.position} strokeWidth="1.5" /><text x={CX + rr + 6} y={CY - 6} fill={C.position} fontSize="13">θ</text></g>;
        })()}
        {layers.position && <Arrow x1={CX} y1={CY} x2={ox} y2={oy} color={C.position} width={2} dash="6 4" head={8} label="r" />}
        {comparison && <g>{marker(comparison.t1, "t₁", "ring")}{marker(comparison.t2, "t₂", "square")}</g>}
        {layers.velocity && vLen > 1 && <Arrow x1={ox} y1={oy} x2={ox + vx * vLen} y2={oy - vy * vLen} color={C.velocity} width={3} label="v" />}
        {layers.acceleration && showAcceleration && aLen > 1 && <Arrow x1={ox} y1={oy} x2={ox + ax * aLen} y2={oy - ay * aLen} color={C.acceleration} width={3.5} dash="1 0" head={11} label="a" />}
        <g tabIndex={0} role="slider" aria-label={copy.view.objectLabel} aria-orientation="horizontal" aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(degrees)} aria-valuetext={`${Math.round(degrees)}°`}
          className="ucm-object" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onKeyDown={onKeyDown}>
          <circle cx={ox} cy={oy} r="22" fill="transparent" />
          <circle cx={ox} cy={oy} r="9" fill={C.object} stroke={C.surface} strokeWidth="2" />
          <circle cx={ox} cy={oy} r="13" fill="none" stroke={C.object} strokeOpacity="0.55" strokeWidth="1.5" />
        </g>
      </svg>
      {capped && <p className="ucm-note" role="status">{copy.view.vectorsCapped}</p>}
      <p className="ucm-note">{copy.view.scaleNote}</p>
    </div>
  );
}
