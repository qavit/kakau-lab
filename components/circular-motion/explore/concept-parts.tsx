"use client";

import type { ReactNode } from "react";
import { TAU, arcPath } from "./shared";
import { Q } from "./visual";

/** Wedge and rim for an angular displacement `sweep` (either sign) starting at `from`. */
export function Sweep({ cx = 0, r, from, sweep, wedge = true, rim = true, dash }: { cx?: number; r: number; from: number; sweep: number; wedge?: boolean; rim?: boolean; dash?: string }) {
  const size = Math.abs(sweep);
  if (size < 0.005) return null;
  const start = sweep < 0 ? from + sweep : from;
  const full = size >= TAU - 1e-6;
  return (
    <g>
      {wedge && (full ? <circle cx={cx} cy={0} r={r} fill={`${Q.angle}66`} /> : <path d={`${arcPath(cx, r, start, size)} L ${cx} 0 Z`} fill={`${Q.angle}66`} />)}
      {rim && (full ? <circle cx={cx} cy={0} r={r} fill="none" stroke={Q.arc} strokeWidth={0.18} strokeDasharray={dash} /> : <path d={arcPath(cx, r, start, size)} fill="none" stroke={Q.arc} strokeWidth={0.18} strokeDasharray={dash} />)}
    </g>
  );
}

export const point = (cx: number, r: number, a: number): [number, number] => [cx + r * Math.cos(a), -r * Math.sin(a)];
export function Radius({ cx = 0, r, angle, dash }: { cx?: number; r: number; angle: number; dash?: string }) {
  const [x, y] = point(cx, r, angle);
  return <line x1={cx} y1={0} x2={x} y2={y} stroke={Q.radius} strokeWidth={0.06} strokeDasharray={dash} />;
}
/** The curved arrow that gives the sense of rotation. */
export function Sense({ cx = 0, omega, r = 0.6 }: { cx?: number; omega: number; r?: number }) {
  if (omega === 0) return null;
  const sweep = 1.3 * Math.sign(omega);
  const end = sweep;
  const [x, y] = point(cx, r, end);
  const dir = end + (Math.sign(omega) * Math.PI) / 2;
  const tip = (d: number, l: number) => `${x + l * Math.cos(d)},${y - l * Math.sin(d)}`;
  return (
    <g>
      <path d={arcPath(cx, r, Math.min(0, sweep), Math.abs(sweep))} fill="none" stroke={Q.angle} strokeWidth={0.07} />
      <polygon points={`${tip(dir, 0.28)} ${tip(dir + 2.4, 0.16)} ${tip(dir - 2.4, 0.16)}`} fill={Q.angle} />
    </g>
  );
}

/** Name, symbol, unit and definition; relations of this motion are listed apart from the definition. */
export function Definition({ title, defs, relations, children }: { title: ReactNode; defs: ReactNode; relations: ReactNode; children?: ReactNode }) {
  return (
    <section className="ex-card ex-def-card">
      <h2>{title}</h2>
      <p className="ex-kind">定義</p>
      <div className="ex-formula" data-testid="definition">{defs}</div>
      <p className="ex-kind">等速圓周運動中的關係（不是定義）</p>
      <div className="ex-relation">{relations}</div>
      {children}
    </section>
  );
}

export const C = ({ q, children }: { q: "radius" | "angle" | "arc" | "time" | "velocity"; children: ReactNode }) => <span className={`q q-${q}`}>{children}</span>;
export const Fraction = ({ top, bottom }: { top: ReactNode; bottom: ReactNode }) => <span className="ex-frac"><span>{top}</span><span>{bottom}</span></span>;
