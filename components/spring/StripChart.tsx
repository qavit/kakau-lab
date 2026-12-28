"use client";

import { AMPLITUDE_MAX } from "@/lib/science/springOscillator";
import { HISTORY, positionAt, type Experiment } from "@/models/spring-oscillator";
import type { SpringCopy } from "./copy";
import { PX_PER_M, VIEW_W, xToPx } from "./SpringStage";

const PX_PER_S = 70;
const HEIGHT = HISTORY * PX_PER_S;
const STEPS = HISTORY * 60;

/** Paper pulled downwards under a pen at the block: newest at the top, fixed scales on both axes. */
export default function StripChart({ experiment, copy }: { experiment: Experiment; copy: SpringCopy }) {
  const { t } = experiment;
  const seconds = Array.from({ length: HISTORY + 1 }, (_, i) => Math.floor(t) - i).filter((s) => s >= 0);
  return (
    <svg className="spring-chart" viewBox={`0 0 ${VIEW_W} ${HEIGHT}`} role="img" aria-label={copy.chart}>
      {[-AMPLITUDE_MAX, -0.1, 0, 0.1, AMPLITUDE_MAX].map((x) => (
        <line key={x} className={x === 0 ? "spring-equilibrium" : "spring-grid"} x1={xToPx(x)} x2={xToPx(x)} y1={0} y2={HEIGHT} />
      ))}
      {seconds.map((s) => (
        <g key={s} transform={`translate(0 ${(t - s) * PX_PER_S})`}>
          <line className="spring-grid" x1={0} x2={VIEW_W} />
          <text className="spring-tick" x={8} y={20}>{s} s</text>
        </g>
      ))}
      {experiment.oscillators.map((o) => {
        let d = "", pen = false;
        for (let i = 0; i <= STEPS; i += 1) {
          const at = t - (i / STEPS) * HISTORY;
          const x = at < 0 ? null : positionAt(o, at);
          if (x === null) { pen = false; continue; }
          d += `${pen ? "L" : "M"}${(VIEW_W / 2 + x * PX_PER_M).toFixed(1)} ${((t - at) * PX_PER_S).toFixed(1)}`;
          pen = true;
        }
        return <path key={o.id} className="spring-trace" d={d} />;
      })}
    </svg>
  );
}
