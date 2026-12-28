"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { AMPLITUDE_MAX } from "@/lib/science/springOscillator";
import { flickVelocity, isHeld, read, type Experiment, type Oscillator } from "@/models/spring-oscillator";
import type { SpringCopy } from "./copy";

/** Shared horizontal scale: ±0.22 m across a 1000-unit drawing. */
export const VIEW_W = 1000;
export const PX_PER_M = 2200;
export const xToPx = (x: number) => VIEW_W / 2 + x * PX_PER_M;
const BLOCK = 92;
const WALL = 24;
const MIN_X = -AMPLITUDE_MAX;

function springPath(to: number, y: number) {
  const from = WALL, lead = 18, coils = 14;
  const span = to - from - 2 * lead;
  let d = `M${from} ${y}h${lead}`;
  for (let i = 0; i < coils; i += 1) d += `L${from + lead + (span * (i + 0.5)) / coils} ${y + (i % 2 ? 24 : -24)}`;
  return `${d}L${to - lead} ${y}H${to}`;
}

export default function SpringStage({ experiment, oscillator, copy, onGrab, onDrag, onRelease }: {
  experiment: Experiment;
  oscillator: Oscillator;
  copy: SpringCopy;
  onGrab: (x: number) => void;
  onDrag: (x: number) => void;
  onRelease: (velocity: number) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const samples = useRef<{ wall: number; x: number }[]>([]);
  const pointer = useRef<{ id: number; offset: number } | null>(null);
  const { x } = read(oscillator, experiment.t);
  const held = isHeld(oscillator);
  const cx = xToPx(x), y = 100;

  const modelX = (event: PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return (((event.clientX - rect.left) / rect.width) * VIEW_W - VIEW_W / 2) / PX_PER_M;
  };
  const down = (event: PointerEvent) => {
    if (pointer.current) return;
    event.preventDefault();
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    pointer.current = { id: event.pointerId, offset: x - modelX(event) };
    samples.current = [{ wall: event.timeStamp, x }];
    onGrab(x);
  };
  const move = (event: PointerEvent) => {
    if (pointer.current?.id !== event.pointerId) return;
    const next = Math.max(-AMPLITUDE_MAX, Math.min(AMPLITUDE_MAX, modelX(event) + pointer.current.offset));
    samples.current = [...samples.current.filter((s) => event.timeStamp - s.wall < 200), { wall: event.timeStamp, x: next }];
    onDrag(next);
  };
  const up = (event: PointerEvent) => {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current = null;
    onRelease(flickVelocity(samples.current, event.timeStamp, experiment.rate));
  };
  // A cancelled gesture is not a throw.
  const cancel = () => { if (pointer.current) { pointer.current = null; onRelease(0); } };

  const key = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.05 : 0.01;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const next = x + (event.key === "ArrowRight" ? step : -step);
      if (!held) onGrab(x);
      onDrag(next);
    } else if ((event.key === "Enter" || event.key === " ") && held) {
      event.preventDefault();
      onRelease(0);
    }
  };

  return (
    <svg ref={svgRef} className="spring-stage" viewBox={`0 0 ${VIEW_W} 190`} role="group" aria-label={copy.stage}>
      <line className="spring-floor" x1={WALL} x2={VIEW_W} y1={y + BLOCK / 2} y2={y + BLOCK / 2} />
      <rect className="spring-wall" x={0} y={y - 70} width={WALL} height={70 + BLOCK / 2} />
      <line className="spring-equilibrium" x1={VIEW_W / 2} x2={VIEW_W / 2} y1={16} y2={y + BLOCK / 2} />
      {[-0.2, -0.1, 0, 0.1, 0.2].map((tick) => (
        <g key={tick} transform={`translate(${xToPx(tick)} ${y + BLOCK / 2})`}>
          <line className="spring-floor" y2={8} />
          <text className="spring-tick" y={30} textAnchor="middle">{tick === 0 ? `0 (${copy.equilibrium})` : `${tick.toFixed(1)} m`}</text>
        </g>
      ))}
      <path className="spring-coil" d={springPath(cx - BLOCK / 2, y)} />
      <g
        className={held ? "spring-block held" : "spring-block"}
        role="slider"
        tabIndex={0}
        aria-label={`${copy.block}，${copy.position}`}
        aria-valuemin={MIN_X}
        aria-valuemax={AMPLITUDE_MAX}
        aria-valuenow={Number(x.toFixed(3))}
        aria-valuetext={`${x.toFixed(3)} m`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onKeyDown={key}
        onBlur={() => { if (held && !pointer.current) onRelease(0); }}
      >
        <rect x={cx - BLOCK / 2} y={y - BLOCK / 2} width={BLOCK} height={BLOCK} rx={8} />
        <circle cx={cx} cy={y} r={11} />
      </g>
    </svg>
  );
}
