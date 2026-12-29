"use client";

import { AMPLITUDE_MAX } from "@/lib/science/springOscillator";
import { jumpTimes, positionAt, type Experiment } from "@/models/spring-oscillator";
import type { SpringCopy } from "./copy";
import { dragMarks, type Marks } from "./measure";
import { DASH, Glyph, xToPx } from "./shared";

export const PAPER_SPEED = 70; // CSS px per simulated second

/** Paper pulled downwards under a pen at each block: newest at the top, same horizontal scale as the track. */
export const paperSpan = (width: number) => (width < 600 ? 4 : 5);

export default function StripChart({ top, width, experiment, copy, marks, onMarks }: {
  top: number;
  width: number;
  experiment: Experiment;
  copy: SpringCopy;
  marks: Marks | null;
  onMarks: (marks: Marks) => void;
}) {
  const { t } = experiment;
  const span = paperSpan(width);
  const height = span * PAPER_SPEED;
  const seconds = Array.from({ length: span + 1 }, (_, i) => Math.floor(t) - i).filter((s) => s >= 0);
  const timeAt = (e: { clientX: number; clientY: number; currentTarget: EventTarget }) => {
    const matrix = (e.currentTarget as SVGGraphicsElement).getScreenCTM()!.inverse();
    return t - new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix).y / PAPER_SPEED;
  };
  return (
    <svg
      className={marks ? "spring-chart measuring sx-grab" : "spring-chart"}
      y={top}
      width={width}
      height={height}
      role="img"
      aria-label={copy.chart}
      onPointerDown={marks ? (e) => dragMarks(e, marks, timeAt, onMarks) : undefined}
      onPointerMove={marks ? (e) => dragMarks(e, marks, timeAt, onMarks) : undefined}
    >
      <rect className="spring-paper" width={width} height={height} />
      {[-AMPLITUDE_MAX, -0.1, 0, 0.1, AMPLITUDE_MAX].map((x) => (
        <line key={x} className={x === 0 ? "spring-equilibrium" : "spring-grid"} x1={xToPx(width, x)} x2={xToPx(width, x)} y1={0} y2={height} />
      ))}
      {[-AMPLITUDE_MAX, 0, AMPLITUDE_MAX].map((x) => (
        <text key={x} className="spring-tick" x={xToPx(width, x) + (x > 0 ? -4 : 4)} y={height - 6} textAnchor={x > 0 ? "end" : "start"}>{x} m</text>
      ))}
      {seconds.map((s) => (
        <g key={s} transform={`translate(0 ${(t - s) * PAPER_SPEED})`}>
          <line className="spring-grid" x1={0} x2={width} />
          <text className="spring-tick time" x={width - 4} y={14} textAnchor="end">{s} s</text>
        </g>
      ))}
      {experiment.oscillators.map((o) => {
        const jumps = jumpTimes(o);
        let d = "", pen = false;
        for (let row = 0; row <= height; row += 1) {
          const at = t - row / PAPER_SPEED;
          const x = at < 0 ? null : positionAt(o, at);
          if (x === null) { pen = false; continue; }
          if (jumps.some((j) => j > at && j <= at + 1 / PAPER_SPEED)) pen = false;
          d += `${pen ? "L" : "M"}${xToPx(width, x).toFixed(1)} ${row}`;
          pen = true;
        }
        const now = positionAt(o, t)!;
        return (
          <g key={o.id}>
            <path className="spring-trace" d={d} strokeDasharray={DASH[o.id]} />
            {/* boundaries: release, retune, typed or restarted initial conditions */}
            {o.pieces.slice(1).map((p, i) => {
              const x = t - p.t0 <= span ? positionAt(o, p.t0) : null;
              return x === null ? null : <line key={i} className="spring-segment" x1={xToPx(width, x) - 6} x2={xToPx(width, x) + 6} y1={(t - p.t0) * PAPER_SPEED} y2={(t - p.t0) * PAPER_SPEED} />;
            })}
            <Glyph id={o.id} x={xToPx(width, now)} y={6} size={4} />
          </g>
        );
      })}
      {marks?.map((mark, i) => (
        <g key={i} className="spring-mark" transform={`translate(0 ${(t - mark) * PAPER_SPEED})`}>
          <line x1={0} x2={width} />
          <text x={4 + i * 90} y={(t - mark) * PAPER_SPEED < 16 ? 14 : -4}>{copy.names[i]} {mark.toFixed(2)} s</text>
        </g>
      ))}
    </svg>
  );
}
