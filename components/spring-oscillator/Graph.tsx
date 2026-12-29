"use client";

import { fmt } from "./ported/parts";
import { typeset } from "./ported/typeset";
import { useT } from "@/components/circular-motion/explore/locale";

export interface Series { q: string; label: string; color: string; dash?: string; at: (x: number) => number }
const W = 640, H = 190, L = 46, R = 8, T = 22, B = 26;

/** A plot with fixed axes: nothing rescales by itself. Values beyond the scale are cut at the edge and marked. */
export default function Graph({ series, x, y, xLabel, yLabel, cursor }: {
  series: Series[]; x: [number, number]; y: [number, number]; xLabel: string; yLabel: string; cursor?: number;
}) {
  const tr = useT();
  const px = (v: number) => L + ((v - x[0]) / (x[1] - x[0])) * (W - L - R);
  const py = (v: number) => H - B - ((Math.min(y[1], Math.max(y[0], v)) - y[0]) / (y[1] - y[0])) * (H - T - B);
  const sampled = series.map((s) => Array.from({ length: 481 }, (_, i) => {
    const at = x[0] + ((x[1] - x[0]) * i) / 480;
    return { at, value: s.at(at) };
  }));
  const clipped = sampled.some((points) => points.some(({ value }) => value > y[1] * (1 + 1e-9) || value < y[0] - Math.abs(y[0]) * 1e-9 - 1e-12));
  const paths = series.map((s, n) => {
    const d = sampled[n].map(({ at, value }, i) => (Number.isFinite(value) ? `${i && Number.isFinite(sampled[n][i - 1].value) ? "L" : "M"}${px(at).toFixed(1)} ${py(value).toFixed(1)}` : "")).join("");
    return <path key={s.label} data-q={s.q} d={d} fill="none" stroke={s.color} strokeWidth={2.5} strokeDasharray={s.dash} />;
  });
  return (
    <figure className="sx-figure">
      <svg className="sx-graph" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${yLabel} – ${xLabel}`} data-limit={y[1]}>
        {[y[0], (y[0] + y[1]) / 2, y[1]].map((v) => <g key={v}><line className="spring-grid" x1={L} x2={W - R} y1={py(v)} y2={py(v)} /><text className="spring-tick" x={L - 4} y={py(v) + 4} textAnchor="end">{+v.toFixed(2)}</text></g>)}
        {[x[0], (x[0] + x[1]) / 2, x[1]].map((v) => <text key={v} className="spring-tick" x={px(v)} y={H - 8} textAnchor={v === x[1] ? "end" : "middle"}>{+v.toFixed(2)}</text>)}
        <text className="spring-tick" x={L + 4} y={13}>{typeset(<tspan>{yLabel}</tspan>, true)}</text>
        <text className="spring-tick" x={W - R} y={13} textAnchor="end">{clipped ? tr("超出刻度　", "off scale　") : ""}{xLabel}</text>
        {paths}
        {cursor !== undefined && cursor >= x[0] && cursor <= x[1] && <g data-testid="cursor">
          <line x1={px(cursor)} x2={px(cursor)} y1={T} y2={H - B} stroke="var(--st-t)" strokeWidth={1.5} />
          {series.map((s) => <circle key={s.label} cx={px(cursor)} cy={py(s.at(cursor))} r={4} fill={s.color} />)}
        </g>}
      </svg>
      <figcaption className="sx-legend">
        {series.map((s) => <span key={s.label}><svg width="28" height="8" aria-hidden><line x1="0" x2="28" y1="4" y2="4" stroke={s.color} strokeWidth="3" strokeDasharray={s.dash} /></svg>{typeset(<span>{s.label}</span>)}{cursor !== undefined && <b>{fmt(s.at(cursor), 3)}</b>}</span>)}
      </figcaption>
    </figure>
  );
}
