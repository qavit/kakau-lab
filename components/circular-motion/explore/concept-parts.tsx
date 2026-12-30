"use client";

import type { ReactNode } from "react";
import { TAU, arcPath, snap } from "./shared";
import { Q } from "./visual";
import { useT } from "./locale";

/**
 * The angle itself, near the centre: an arrow that turns through exactly |sweep|, from `from`. Beyond one turn it
 * spirals outwards, so two turns look like twice one turn.
 */
export function AngleArrow({ cx = 0, r, from, sweep }: { cx?: number; r: number; from: number; sweep: number }) {
  const size = Math.abs(sweep);
  if (size < 0.02) return null;
  const sense = Math.sign(sweep);
  const turns = size / TAU;
  const gap = turns > 1 ? Math.min(0.2, (0.8 * r) / turns) : 0;
  const at = (phi: number): [number, number] => point(cx, r + (gap * phi) / TAU, from + sense * phi);
  const endR = r + gap * turns;
  const head = Math.min(0.26, size * endR * 0.7);
  const stop = size - (head * 0.8) / endR;
  const steps = Math.max(2, Math.ceil(stop / 0.12));
  const line = Array.from({ length: steps + 1 }, (_, i) => at((stop * i) / steps).join(",")).join(" ");
  const [tx, ty] = at(size);
  const dir = from + sense * (size - head / (2 * endR)) + (sense * Math.PI) / 2;
  const [ux, uy] = [Math.cos(dir), -Math.sin(dir)];
  const [bx, by] = [tx - ux * head, ty - uy * head];
  const corner = (x: number, y: number) => `${snap(x)},${snap(y)}`;
  return (
    <g data-q="theta" data-testid="angle-arrow" data-sweep={sweep.toFixed(3)}>
      <polyline points={line} fill="none" stroke={Q.angle} strokeWidth={0.08} />
      <polygon points={`${corner(tx, ty)} ${corner(bx - uy * head * 0.5, by + ux * head * 0.5)} ${corner(bx + uy * head * 0.5, by - ux * head * 0.5)}`} fill={Q.angle} />
    </g>
  );
}

/** An angular displacement `sweep` (either sign) from `from`: a shaded sector one third of the radius with its angle
 *  arrow, and optionally the arc of length |sweep|·r on the circle itself. */
export function Sweep({ cx = 0, r, from, sweep, angle = true, rim = true, dash }: { cx?: number; r: number; from: number; sweep: number; angle?: boolean; rim?: boolean; dash?: string }) {
  const size = Math.abs(sweep);
  if (size < 0.005) return null;
  const start = sweep < 0 ? from + sweep : from;
  const full = size >= TAU - 1e-6;
  const inner = r / 3;
  return (
    <g>
      {angle && (full ? <circle data-q="theta" cx={cx} cy={0} r={inner} fill={`${Q.angle}66`} /> : <path data-q="theta" d={`${arcPath(cx, inner, start, size)} L ${cx} 0 Z`} fill={`${Q.angle}66`} />)}
      {rim && (full ? <circle data-q="s" cx={cx} cy={0} r={r} fill="none" stroke={Q.arc} strokeWidth={0.18} strokeDasharray={dash} /> : <path data-q="s" d={arcPath(cx, r, start, size)} fill="none" stroke={Q.arc} strokeWidth={0.18} strokeDasharray={dash} />)}
      {angle && <AngleArrow cx={cx} r={inner} from={from} sweep={sweep} />}
    </g>
  );
}

export const point = (cx: number, r: number, a: number): [number, number] => [snap(cx + r * Math.cos(a)), snap(-r * Math.sin(a))];
export function Radius({ cx = 0, r, angle, dash }: { cx?: number; r: number; angle: number; dash?: string }) {
  const [x, y] = point(cx, r, angle);
  return <line data-q="R" x1={cx} y1={0} x2={x} y2={y} stroke={Q.radius} strokeWidth={0.06} strokeDasharray={dash} />;
}
/** Name, symbol, unit and definition; relations of this motion are listed apart from the definition. */
export function Definition({ title, defs, relations, children }: { title: ReactNode; defs: ReactNode; relations?: ReactNode; children?: ReactNode }) {
  const tr = useT();
  return (
    <section className="ex-card ex-def-card">
      <h2>{title}</h2>
      <p className="ex-kind">{tr("定義", "Definition")}</p>
      <div className="ex-formula" data-testid="definition">{defs}</div>
      {relations && <>
        <p className="ex-kind">{tr("等速圓周運動中的關係（不是定義）", "Relations in uniform circular motion (not definitions)")}</p>
        <div className="ex-relation">{relations}</div>
      </>}
      {children}
    </section>
  );
}

const C_Q = { radius: "R", angle: "theta", arc: "s", time: "T", velocity: "v" } as const;
export const C = ({ q, children }: { q: "radius" | "angle" | "arc" | "time" | "velocity"; children: ReactNode }) => <span className={`q q-${q}`} data-q={C_Q[q]}>{children}</span>;
export const Fraction = ({ top, bottom }: { top: ReactNode; bottom: ReactNode }) => <span className="ex-frac"><span>{top}</span><span>{bottom}</span></span>;
