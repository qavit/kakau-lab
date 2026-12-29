"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { AMPLITUDE_MAX, amplitude, angularFrequency, phaseConstant, stateAfter } from "@/lib/science/springOscillator";
import { flickVelocity, isHeld, read, type Experiment, type Oscillator } from "@/models/spring-oscillator";
import type { Layer } from "@/models/spring-oscillator-serialization";
import type { SpringCopy } from "./copy";
import { BLOCK, DASH, Glyph, pxPerMetre, xToPx } from "./shared";

export const ROW_HEIGHT = 124;
const Y = 78;
const MIN_X = -AMPLITUDE_MAX;
/** px per unit, shared by all oscillators; arrows longer than CLIP are cut and marked. */
export const VECTOR_SCALE = { velocity: 60, acceleration: 4, force: 28 } as const;
const CLIP = 160;

function springPath(to: number) {
  const from = 10, lead = 8, coils = 14;
  const span = to - from - 2 * lead;
  let d = `M${from} ${Y}h${lead}`;
  for (let i = 0; i < coils; i += 1) d += `L${from + lead + (span * (i + 0.5)) / coils} ${Y + (i % 2 ? 18 : -18)}`;
  return `${d}L${to - lead} ${Y}H${to}`;
}

export function Arrow({ x, y, value, scale, kind, label }: { x: number; y: number; value: number; scale: number; kind: string; label: string }) {
  if (Math.abs(value * scale) < 1) return null;
  const clipped = Math.abs(value * scale) > CLIP;
  const end = x + Math.sign(value) * Math.min(CLIP, Math.abs(value * scale));
  const head = Math.sign(value) * 7;
  return (
    <g className={`spring-vector ${kind}`} data-q={{ velocity: "v", acceleration: "a", force: "F" }[kind] ?? kind}>
      <line x1={x} x2={end} y1={y} y2={y} />
      <path d={`M${end - head} ${y - 4}L${end} ${y}L${end - head} ${y + 4}`} />
      {clipped && <path d={`M${end - 2 * head} ${y - 6}l-3 12`} />}
      <text x={end + Math.sign(value) * 4} y={y + 4} textAnchor={value > 0 ? "start" : "end"}>{label}</text>
    </g>
  );
}

export default function SpringStage({ top, coach, onSelect, width, experiment, oscillator, copy, layers, flash, onGrab, onDrag, onRelease, onHold }: {
  /** Where this row sits in the shared scene. */
  top: number;
  /** Gesture help beside the block, until it has been used once. */
  coach?: string;
  onSelect: () => void;
  width: number;
  experiment: Experiment;
  oscillator: Oscillator;
  copy: SpringCopy;
  layers: readonly Layer[];
  flash: boolean;
  onGrab: (x: number) => void;
  onDrag: (x: number) => void;
  onRelease: (velocity: number) => void;
  onHold: () => void;
}) {
  const ref = useRef<SVGGElement>(null);
  const samples = useRef<{ wall: number; x: number }[]>([]);
  const pointer = useRef<{ id: number; offset: number } | null>(null);
  const { x, v } = read(oscillator, experiment.t);
  const held = isHeld(oscillator);
  const cx = xToPx(width, x);
  const name = copy.names[oscillator.id];
  const piece = oscillator.pieces[oscillator.pieces.length - 1];

  // through the camera matrix, so that zooming and panning do not change what a position means
  const modelX = (event: PointerEvent) => {
    const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(ref.current!.getScreenCTM()!.inverse());
    return (at.x - width / 2) / pxPerMetre(width);
  };
  const down = (event: PointerEvent) => {
    if (pointer.current) return;
    event.preventDefault();
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    pointer.current = { id: event.pointerId, offset: x - modelX(event) };
    samples.current = [{ wall: event.timeStamp, x }];
    onSelect();
    onGrab(x);
  };
  const move = (event: PointerEvent) => {
    if (pointer.current?.id !== event.pointerId) return;
    const next = Math.max(MIN_X, Math.min(AMPLITUDE_MAX, modelX(event) + pointer.current.offset));
    samples.current = [...samples.current.filter((s) => event.timeStamp - s.wall < 200), { wall: event.timeStamp, x: next }];
    onDrag(next);
  };
  const up = (event: PointerEvent) => {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current = null;
    // a hand at rest has no samples left in the window: zero velocity
    onRelease(flickVelocity(samples.current, event.timeStamp, experiment.rate));
  };
  const cancel = () => { if (pointer.current) { pointer.current = null; onRelease(0); } };

  const key = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.05 : 0.01;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      onHold();
      if (!held) onGrab(x);
      onDrag(x + (event.key === "ArrowRight" ? step : -step));
    } else if ((event.key === " " || event.key === "Enter") && held) {
      event.preventDefault();
      onRelease(0);
    }
  };

  const a = piece.kind === "free" ? stateAfter(piece, piece, experiment.t - piece.t0).a : null;
  let circle = null;
  if (layers.includes("circle") && piece.kind === "free") {
    const phi = phaseConstant(piece, piece);
    if (phi !== null) {
      const radius = amplitude(piece, piece) * pxPerMetre(width);
      const angle = angularFrequency(piece) * (experiment.t - piece.t0) + phi;
      const squash = 34;
      circle = (
        <g className="spring-circle">
          <ellipse cx={width / 2} cy={Y} rx={radius} ry={squash} />
          <line x1={cx} x2={cx} y1={Y} y2={Y - squash * Math.sin(angle)} />
          <circle cx={width / 2 + radius * Math.cos(angle)} cy={Y - squash * Math.sin(angle)} r={4} />
        </g>
      );
    }
  }

  return (
    <g ref={ref} className="spring-stage" transform={`translate(0 ${top})`} role="group" aria-label={`${copy.body} ${name}`}>
      <line className="spring-floor" x1={10} x2={width} y1={Y + BLOCK / 2} y2={Y + BLOCK / 2} />
      <rect className="spring-wall" x={0} y={Y - 40} width={10} height={40 + BLOCK / 2} />
      <line className={flash ? "spring-equilibrium flash" : "spring-equilibrium"} x1={width / 2} x2={width / 2} y1={4} y2={ROW_HEIGHT} />
      <text className="spring-tick" x={14} y={16}>{name}</text>
      <Glyph id={oscillator.id} x={36} y={11} size={5} />
      <path className="spring-coil" d={springPath(cx - BLOCK / 2)} strokeDasharray={DASH[oscillator.id]} />
      {circle}
      <g
        className={held ? "spring-block sx-grab held" : "spring-block sx-grab"}
        data-q="x"
        onFocus={onSelect}
        role="slider"
        tabIndex={0}
        aria-label={`${copy.body} ${name}`}
        aria-valuemin={MIN_X}
        aria-valuemax={AMPLITUDE_MAX}
        aria-valuenow={Number(x.toFixed(3))}
        aria-valuetext={`x = ${x.toFixed(3)} m`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onKeyDown={key}
      >
        <rect x={cx - BLOCK / 2} y={Y - BLOCK / 2} width={BLOCK} height={BLOCK} rx={6} />
        <Glyph id={oscillator.id} x={cx} y={Y} />
      </g>
      {v !== null && layers.includes("velocity") && <Arrow x={cx} y={Y - 46} value={v} scale={VECTOR_SCALE.velocity} kind="velocity" label="v" />}
      {a !== null && layers.includes("acceleration") && <Arrow x={cx} y={Y - 34} value={a} scale={VECTOR_SCALE.acceleration} kind="acceleration" label="a" />}
      {layers.includes("force") && <Arrow x={cx} y={Y + 20} value={-oscillator.k * x} scale={VECTOR_SCALE.force} kind="force" label="F" />}
      {coach && <text className="spring-coach" x={width / 2} y={ROW_HEIGHT - 4} textAnchor="middle">{coach}</text>}
    </g>
  );
}
