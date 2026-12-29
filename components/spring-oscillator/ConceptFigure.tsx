"use client";

import { useRef, type PointerEvent, type KeyboardEvent } from "react";
import { AMPLITUDE_MAX, angularFrequency } from "@/lib/science/springOscillator";
import { CONCEPT_T_MAX, conceptState, type Concept } from "@/models/spring-concept";
import type { Tab } from "@/models/spring-oscillator-serialization";
import { Arrow } from "./SpringStage";
import { BLOCK, DASH, Glyph, pxPerMetre } from "./shared";
import Viewer, { type Box } from "./ported/viewer";
import { useT } from "@/components/circular-motion/explore/locale";
import { fmt } from "./ported/parts";
import { typeset } from "./ported/typeset";
import { Q } from "./visual";

const W = 600;
const PPM = pxPerMetre(W);
const cx = (x: number) => W / 2 + x * PPM;
/** Server and browser differ in the last digit of trigonometry. */
const snap = (n: number) => Math.round(n * 100) / 100;

/** The period comparison keeps two fixed oscillators beside the reader's own. */
export const PERIOD_PRESETS = [{ m: 0.1, k: 12 }, { m: 0.4, k: 3 }] as const;

function coil(y: number, to: number) {
  const from = 10, lead = 8, coils = 14, span = to - from - 2 * lead;
  let d = `M${from} ${y}h${lead}`;
  for (let i = 0; i < coils; i += 1) d += `L${snap(from + lead + (span * (i + 0.5)) / coils)} ${y + (i % 2 ? 12 : -12)}`;
  return `${d}L${snap(to - lead)} ${y}H${snap(to)}`;
}

function Track({ y, x, id = 0, onPlace, label }: { y: number; x: number; id?: number; onPlace?: (x: number) => void; label?: string }) {
  const ref = useRef<SVGGElement>(null);
  const tr = useT();
  const drag = useRef<number | null>(null);
  const at = (e: PointerEvent) => (new DOMPoint(e.clientX, e.clientY).matrixTransform(ref.current!.getScreenCTM()!.inverse()).x - W / 2) / PPM;
  const clamp = (v: number) => Math.min(AMPLITUDE_MAX, Math.max(-AMPLITUDE_MAX, v));
  const key = (e: KeyboardEvent) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d || !onPlace) return;
    e.preventDefault();
    onPlace(clamp(x + d * (e.shiftKey ? 0.05 : 0.01)));
  };
  return (
    <g ref={ref}>
      <line className="spring-floor" x1={10} x2={W} y1={y + BLOCK / 2} y2={y + BLOCK / 2} />
      <rect className="spring-wall" x={0} y={y - 30} width={10} height={30 + BLOCK / 2} />
      <line className="spring-equilibrium" x1={W / 2} x2={W / 2} y1={y - 40} y2={y + 34} />
      <path className="spring-coil" data-q="k" d={coil(y, cx(x) - BLOCK / 2)} strokeDasharray={DASH[id]} />
      <g className={onPlace ? "spring-block sx-grab" : "spring-block still"} data-q="x"
        {...(onPlace ? {
          role: "slider", tabIndex: 0, "aria-label": label ?? tr("拖動滑塊以放置", "Drag the block to place it"),
          "aria-valuemin": -AMPLITUDE_MAX, "aria-valuemax": AMPLITUDE_MAX, "aria-valuenow": Number(x.toFixed(3)), "aria-valuetext": `x = ${x.toFixed(3)} m`,
          onKeyDown: key,
          onPointerDown: (e: PointerEvent) => { e.preventDefault(); (e.currentTarget as Element).setPointerCapture(e.pointerId); drag.current = x - at(e); },
          onPointerMove: (e: PointerEvent) => { if (drag.current !== null) onPlace(clamp(at(e) + drag.current)); },
          onPointerUp: () => { drag.current = null; },
          onPointerCancel: () => { drag.current = null; },
        } : {})}>
        <rect x={cx(x) - BLOCK / 2} y={y - BLOCK / 2} width={BLOCK} height={BLOCK} rx={6} />
        <Glyph id={id} x={cx(x)} y={y} />
      </g>
    </g>
  );
}

/** A directed or double-headed length with its letter. */
function Span({ from, to, y, color, q, label, dash, both }: { from: number; to: number; y: number; color: string; q: string; label: string; dash?: string; both?: boolean }) {
  if (Math.abs(to - from) < 2) return null;
  const head = (tip: number, dir: number) => <path d={`M${tip - dir * 8} ${y - 5}L${tip} ${y}L${tip - dir * 8} ${y + 5}`} fill="none" />;
  const dir = Math.sign(to - from);
  return (
    <g data-q={q} stroke={color} strokeWidth={3}>
      <line x1={from} x2={to} y1={y} y2={y} strokeDasharray={dash} />
      {head(to, dir)}{both && head(from, -dir)}
      <text x={(from + to) / 2} y={y - 8} textAnchor="middle" fill={color} stroke="none" className="sx-svg-label">{typeset(<tspan>{label}</tspan>, true)}</text>
    </g>
  );
}

/** Fixed arrow scales (px per unit): at the limits of this model neither arrow leaves the stage. */
export const CONCEPT_SCALE = { velocity: 60, acceleration: 2.5, force: 28 } as const;

export default function ConceptFigure({ tab, concept, dt, onPlace }: { tab: Tab; concept: Concept; dt: number; onPlace: (x: number) => void }) {
  const tr = useT();
  const s = conceptState(concept);
  const { A, k, m } = concept;
  const X = cx(s.x);
  const text = (x: number, y: number, value: string, color: string = Q.neutral, anchor: "start" | "middle" | "end" = "middle") =>
    <text className="sx-svg-label" x={snap(x)} y={snap(y)} fill={color} textAnchor={anchor}>{typeset(<tspan>{value}</tspan>, true)}</text>;
  let box: Box, body;
  const label = {
    displacement: tr("位移、振幅與相位：參考圓與直線振動", "Displacement, amplitude and phase: reference circle and motion"),
    force: tr("彈力與位移的關係圖", "Restoring force against displacement"),
    period: tr("三個振子的週期比較", "Periods of three oscillators"),
    motion: tr("速度與加速度向量", "Velocity and acceleration vectors"),
    energy: tr("動能、彈力位能與總能量", "Kinetic, elastic potential and total energy"),
  }[tab];

  if (tab === "displacement") {
    const c = 285, y = 610, r = A * PPM;
    const px = W / 2 + r * Math.cos(concept.theta), py = c - r * Math.sin(concept.theta);
    const turn = ((concept.theta % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const ar = Math.min(48, r * 0.6);
    box = [0, 0, W, 660];
    body = <>
      <circle cx={W / 2} cy={c} r={snap(r)} fill="none" stroke={Q.guide} strokeDasharray="4 6" />
      <line x1={W / 2 - r} x2={W / 2 + r} y1={c} y2={c} stroke={Q.guide} />
      {turn > 0.02 && <path data-q="phase" d={`M${W / 2 + ar} ${c}A${ar} ${ar} 0 ${turn > Math.PI ? 1 : 0} 0 ${snap(W / 2 + ar * Math.cos(turn))} ${snap(c - ar * Math.sin(turn))}`} fill="none" stroke={Q.angle} strokeWidth={5} />}
      {text(W / 2 + ar + 8, c - 12, "θ", Q.angle, "start")}
      <line data-q="A" x1={W / 2} y1={c} x2={snap(px)} y2={snap(py)} stroke={Q.neutral} strokeWidth={3} />
      <line x1={snap(px)} x2={X} y1={snap(py)} y2={y - BLOCK / 2} stroke={Q.guide} strokeDasharray="3 5" />
      <circle cx={snap(px)} cy={snap(py)} r={8} fill={Q.angle} />
      <Span from={W / 2} to={cx(A)} y={y - 70} color={Q.neutral} q="A" label="A" dash="6 5" both />
      <Span from={W / 2} to={X} y={y - 40} color={Q.neutral} q="x" label="x" />
      <Track y={y} x={s.x} onPlace={onPlace} />
      {[-A, A].map((v) => <line key={v} data-q="A" x1={cx(v)} x2={cx(v)} y1={y - 80} y2={y + 34} stroke={Q.neutral} strokeDasharray="3 4" />)}
      {text(14, 28, tr("相位 θ = ωt + φ", "Phase θ = ωt + φ"), Q.angle, "start")}
    </>;
  } else if (tab === "force") {
    const y = 80, mid = 270, perN = 13;
    box = [0, 0, W, 400];
    body = <>
      <Track y={y} x={s.x} onPlace={onPlace} />
      <Span from={W / 2} to={X} y={y - 46} color={Q.neutral} q="x" label="x" />
      <Arrow x={X} y={y + 40} value={s.F} scale={CONCEPT_SCALE.force / 2} kind="force" label="F" />
      <line x1={cx(-0.2)} x2={cx(0.2)} y1={mid} y2={mid} stroke={Q.guide} />
      <line x1={W / 2} x2={W / 2} y1={mid - 8 * perN} y2={mid + 8 * perN} stroke={Q.guide} />
      {[-8, -4, 4, 8].map((n) => <g key={n}>{text(W / 2 - 6, mid - n * perN + 4, `${n}`, Q.guide, "end")}</g>)}
      {[-0.2, 0.2].map((n) => <g key={n}>{text(cx(n), mid + 18, `${n}`, Q.guide)}</g>)}
      {text(W / 2 + 8, mid - 8 * perN + 4, "F (N)", Q.force, "start")}
      {text(W - 6, mid - 8, "x (m)", Q.neutral, "end")}
      <line data-q="k" x1={cx(-0.2)} y1={mid - 0.2 * k * perN} x2={cx(0.2)} y2={mid + 0.2 * k * perN} stroke={Q.force} strokeWidth={3} />
      <line x1={X} x2={X} y1={mid} y2={snap(mid - s.F * perN)} stroke={Q.force} strokeDasharray="4 4" />
      <circle data-q="F" cx={X} cy={snap(mid - s.F * perN)} r={7} fill={Q.force} />
      {text(W - 10, 390, tr(`力箭頭 ${CONCEPT_SCALE.force / 2} px = 1 N`, `force arrow ${CONCEPT_SCALE.force / 2} px = 1 N`), Q.guide, "end")}
      {text(14, 390, tr(`斜率 = −k = −${fmt(k, 1)} N/m`, `slope = −k = −${fmt(k, 1)} N/m`), Q.neutral, "start")}
    </>;
  } else if (tab === "period") {
    const t = s.t;
    const from = Math.min(CONCEPT_T_MAX - 6, Math.floor(t / 6) * 6); // the 6 s window that holds t
    const rows = [{ m, k }, ...PERIOD_PRESETS];
    box = [0, 0, W, 470];
    body = <>
      {rows.map((row, i) => {
        const w = angularFrequency(row);
        const y = 50 + i * 86;
        return <g key={i}>
          <Track y={y} x={A * Math.cos(w * t + concept.phi)} id={i} onPlace={i === 0 ? onPlace : undefined} />
          {text(14, y - 34, `${i === 0 ? tr("目前", "Current") : tr("例示固定", "Fixed")}　m = ${fmt(row.m)} kg, k = ${fmt(row.k, 1)} N/m`, Q.neutral, "start")}
        </g>;
      })}
      {rows.map((row, i) => {
        const T = (2 * Math.PI) / angularFrequency(row);
        const y = 320 + i * 34;
        const at = (v: number) => 90 + ((v - from) / 6) * (W - 110);
        return <g key={i} data-q="T">
          <line x1={at(0)} x2={at(6)} y1={y} y2={y} stroke={Q.guide} />
          {Array.from({ length: Math.floor((from + 6) / T) + 1 - Math.ceil(from / T) }, (_, i) => Math.ceil(from / T) + i).map((n) => <line key={n} x1={snap(at(n * T))} x2={snap(at(n * T))} y1={y - 9} y2={y + 9} stroke={Q.time} strokeWidth={2.5} strokeDasharray={DASH[i]} />)}
          <Glyph id={i} x={18} y={y} size={6} />
          {text(80, y + 4, `${fmt(T)} s`, Q.time, "end")}
        </g>;
      })}
      <line x1={snap(90 + ((t - from) / 6) * (W - 110))} x2={snap(90 + ((t - from) / 6) * (W - 110))} y1={300} y2={400} stroke={Q.neutral} strokeWidth={2} />
      {[0, 2, 4, 6].map((n) => <g key={n}>{text(90 + (n / 6) * (W - 110), 425, `${from + n} s`, Q.time)}</g>)}
      {text(14, 455, tr("每個刻線間隔是一個週期", "Each gap between ticks is one period"), Q.neutral, "start")}
    </>;
  } else if (tab === "motion") {
    const y = 130;
    const before = A * Math.cos(concept.theta - s.w * dt);
    box = [-90, 0, W + 180, 270]; // room for the longest velocity arrow
    body = <>
      <Track y={y} x={s.x} onPlace={onPlace} />
      {dt > 0 && <g data-testid="before">
        <rect x={cx(before) - BLOCK / 2} y={y - BLOCK / 2} width={BLOCK} height={BLOCK} rx={6} fill="none" stroke={Q.time} strokeDasharray="5 4" strokeWidth={2} />
        <Span from={cx(before)} to={X} y={y + 48} color={Q.time} q="time" label="Δx" />
      </g>}
      <Arrow x={X} y={y - 44} value={s.v} scale={CONCEPT_SCALE.velocity} kind="velocity" label="v" />
      <Arrow x={X} y={y - 68} value={s.a} scale={CONCEPT_SCALE.acceleration} kind="acceleration" label="a" />
      {text(14, 230, tr(`比例：v ${CONCEPT_SCALE.velocity} px = 1 m/s；a ${CONCEPT_SCALE.acceleration} px = 1 m/s²`, `Scale: v ${CONCEPT_SCALE.velocity} px = 1 m/s; a ${CONCEPT_SCALE.acceleration} px = 1 m/s²`), Q.guide, "start")}
      {text(14, 254, tr("超過 160 px 的箭頭截斷並加記號", "Arrows longer than 160 px are cut and marked"), Q.guide, "start")}
    </>;
  } else {
    const y = 70, base = 360, perJ = 250;
    const curve = Array.from({ length: 81 }, (_, i) => { const x = -0.2 + i * 0.005; return `${i ? "L" : "M"}${snap(cx(x))} ${snap(base - 0.5 * k * x * x * perJ)}`; }).join("");
    const bars = [["K", s.K, Q.kinetic], ["U", s.U, Q.potential], ["E", s.E, Q.neutral]] as const;
    box = [0, 0, W, 520];
    body = <>
      <defs><pattern id="sx-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.5" height="7" fill={Q.potential} /></pattern></defs>
      <Track y={y} x={s.x} onPlace={onPlace} />
      <line x1={cx(-0.2)} x2={cx(0.2)} y1={base} y2={base} stroke={Q.guide} />
      <line x1={W / 2} x2={W / 2} y1={base - 0.8 * perJ} y2={base} stroke={Q.guide} />
      {[0.4, 0.8].map((j) => <g key={j}>{text(W / 2 - 6, base - j * perJ + 4, `${j} J`, Q.guide, "end")}</g>)}
      <path data-q="k" d={curve} fill="none" stroke={Q.potential} strokeWidth={2.5} />
      <line data-q="E" x1={cx(-A)} x2={cx(A)} y1={snap(base - s.E * perJ)} y2={snap(base - s.E * perJ)} stroke={Q.neutral} strokeWidth={3} />
      <line data-q="K" x1={X} x2={X} y1={snap(base - s.U * perJ)} y2={snap(base - s.E * perJ)} stroke={Q.kinetic} strokeWidth={7} />
      <line data-q="U" x1={X} x2={X} y1={base} y2={snap(base - s.U * perJ)} stroke={Q.potential} strokeWidth={7} strokeDasharray="5 3" />
      <circle cx={X} cy={snap(base - s.U * perJ)} r={6} fill={Q.neutral} />
      {text(cx(0.2), base - s.E * perJ - 8, "E", Q.neutral, "end")}
      {text(cx(-0.2), base - 0.5 * k * 0.04 * perJ - 8, "U = ½kx²", Q.potential, "start")}
      {bars.map(([name, value, color], i) => {
        const by = 400 + i * 36;
        return <g key={name} data-q={name} data-testid={`bar-${name}`}>
          {text(30, by + 15, name, color)}
          <rect x={50} y={by} width={snap((value / 0.8) * 430)} height={20} fill={name === "U" ? "url(#sx-hatch)" : color} stroke={color} />
          {text(W - 10, by + 15, `${fmt(value, 3)} J`, color, "end")}
        </g>;
      })}
      {text(14, 512, tr(`滿格固定 0.8 J　m = ${fmt(m)} kg`, `Full scale fixed at 0.8 J　m = ${fmt(m)} kg`), Q.guide, "start")}
    </>;
  }
  return <Viewer className={`sx-stage sx-concept sx-${tab}`} box={box} label={label}>{body}</Viewer>;
}
