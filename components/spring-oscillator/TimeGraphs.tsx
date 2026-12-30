"use client";

import { AMPLITUDE_MAX } from "@/lib/science/springOscillator";
import { jumpTimes, stateAt, type Experiment } from "@/models/spring-oscillator";
import type { SpringCopy } from "./copy";
import { dragMarks, type Marks } from "./measure";
import { DASH, useWidth } from "./shared";

const WINDOW = 8; // s
const ROW = 110;
const LEFT = 40;

export default function TimeGraphs({ experiment, copy, scales, marks, onMarks }: {
  experiment: Experiment;
  copy: SpringCopy;
  scales: { v: number; a: number };
  marks: Marks | null;
  onMarks: (marks: Marks) => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const start = Math.max(0, experiment.t - WINDOW);
  const perSecond = (width - LEFT) / WINDOW;
  const px = (t: number) => LEFT + (t - start) * perSecond;
  const timeAt = (e: { clientX: number; currentTarget: EventTarget }) => start + (e.clientX - (e.currentTarget as Element).getBoundingClientRect().left - LEFT) / perSecond;
  const rows = [
    { key: "x", unit: "m", limit: AMPLITUDE_MAX },
    { key: "v", unit: "m/s", limit: scales.v },
    { key: "a", unit: "m/s²", limit: scales.a },
  ] as const;
  const samples = Math.max(2, Math.round(width - LEFT));
  return (
    <div ref={ref}>
      {rows.map(({ key, unit, limit }) => {
        const py = (value: number) => ROW / 2 - (value / limit) * (ROW / 2 - 14);
        let clipped = false;
        const paths = experiment.oscillators.map((o) => {
          const jumps = jumpTimes(o);
          let solid = "", hand = "", pen = "";
          for (let i = 0; i <= samples; i += 1) {
            const t = start + (i / samples) * WINDOW;
            const state = t > experiment.t ? null : stateAt(o, t);
            const value = state?.[key] ?? null;
            if (value === null) { pen = ""; continue; }
            if (jumps.some((j) => j <= t && j > t - WINDOW / samples)) pen = "";
            if (Math.abs(value) > limit * (1 + 1e-9)) clipped = true;
            const point = `${px(t).toFixed(1)} ${py(Math.max(-limit, Math.min(limit, value))).toFixed(1)}`;
            const kind = state!.v === null ? "hand" : "solid";
            const next = `${pen === kind ? "L" : "M"}${point}`;
            if (kind === "hand") hand += next; else solid += next;
            pen = kind;
          }
          return (
            <g key={o.id}>
              <path className={`spring-graph ${key}`} d={solid} strokeDasharray={DASH[o.id]} />
              <path className="spring-graph hand" d={hand} />
              {o.pieces.slice(1).filter((p) => p.t0 >= start).map((p, i) => <line key={i} className="spring-segment" x1={px(p.t0)} x2={px(p.t0)} y1={ROW - 10} y2={ROW - 2} />)}
            </g>
          );
        });
        return (
          <svg
            key={key}
            className={marks ? "spring-graphs measuring" : "spring-graphs"}
            width={width}
            height={ROW}
            role="img"
            aria-label={`${key}–t`}
            data-limit={limit}
            onPointerDown={marks ? (e) => dragMarks(e, marks, timeAt, onMarks) : undefined}
            onPointerMove={marks ? (e) => dragMarks(e, marks, timeAt, onMarks) : undefined}
          >
            {[limit, 0, -limit].map((value) => (
              <g key={value}>
                <line className={value === 0 ? "spring-equilibrium" : "spring-grid"} x1={LEFT} x2={width} y1={py(value)} y2={py(value)} />
                <text className="spring-tick" x={LEFT - 4} y={py(value) + 4} textAnchor="end">{value}</text>
              </g>
            ))}
            {Array.from({ length: WINDOW + 1 }, (_, i) => Math.ceil(start) + i).filter((s) => s > start && s <= start + WINDOW).map((s) => (
              <g key={s}>
                <line className="spring-grid" x1={px(s)} x2={px(s)} y1={14} y2={ROW - 14} />
                <text className="spring-tick time" x={px(s) - 3} y={ROW / 2 - 3} textAnchor="end">{s}</text>
              </g>
            ))}
            <text className="spring-tick" x={LEFT + 4} y={11}>{key} ({unit})</text>
            {paths}
            {clipped && <text className="spring-clipped" x={width - 4} y={11} textAnchor="end">{copy.clipped}</text>}
            {marks?.map((mark, i) => mark >= start && <line key={i} className="spring-mark-line" x1={px(mark)} x2={px(mark)} y1={0} y2={ROW} />)}
          </svg>
        );
      })}
    </div>
  );
}
