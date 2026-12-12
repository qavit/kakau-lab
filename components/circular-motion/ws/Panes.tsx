"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { UCM_COLORS as C } from "@/components/circular-motion/palette";
import type { InstantComparison, UcmSetup, Vec2 } from "@/lib/science/circularMotion";
import { ucmKinematics } from "@/lib/science/circularMotion";
import type { WsCopy } from "./copy";

const TAU = Math.PI * 2;
const mod = (x: number, m: number) => ((x % m) + m) % m;
const fmt = (v: number, d = 2) => (Object.is(v, -0) ? 0 : v).toFixed(d);

export function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0, rem: 16 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: Math.floor(entry.contentRect.width), h: Math.floor(entry.contentRect.height), rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

/** An arrow in pixel space. The head is part of the path so it needs no marker definition. */
function Vector({ x1, y1, x2, y2, color, dash, width = 2.5, label, labelSide = 1, head = 9 }: {
  x1: number; y1: number; x2: number; y2: number; color: string; dash?: string; width?: number; label?: string; labelSide?: 1 | -1; head?: number;
}) {
  const dx = x2 - x1; const dy = y2 - y1; const len = Math.hypot(dx, dy);
  if (len < 1.5) return null;
  const ux = dx / len; const uy = dy / len;
  const h = Math.min(head, len * 0.6);
  const bx = x2 - ux * h; const by = y2 - uy * h;
  return (
    <g>
      <line x1={x1} y1={y1} x2={bx} y2={by} stroke={color} strokeWidth={width} strokeDasharray={dash} strokeLinecap="round" />
      <polygon points={`${x2},${y2} ${bx - uy * h * 0.42},${by + ux * h * 0.42} ${bx + uy * h * 0.42},${by - ux * h * 0.42}`} fill={color} />
      {label && (
        <text className="ws-svg-label" x={(x1 + x2) / 2 - uy * 13 * labelSide} y={(y1 + y2) / 2 + ux * 13 * labelSide + 4} fill={color} textAnchor="middle">{label}</text>
      )}
    </g>
  );
}

/** A draggable, keyboard-operable handle. `onPoint` receives the pointer in pane pixels. */
function Handle({ cx, cy, svgRef, onPoint, children, label, valueText, valueNow, min, max, onKey, hit = 24, className }: {
  cx: number; cy: number; svgRef: RefObject<SVGSVGElement | null>; onPoint: (x: number, y: number) => void; children: ReactNode;
  label: string; valueText: string; valueNow: number; min: number; max: number; onKey: (e: KeyboardEvent) => void; hit?: number; className?: string;
}) {
  const dragging = useRef(false);
  const toLocal = useCallback((e: PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * svgRef.current!.viewBox.baseVal.width, ((e.clientY - r.top) / r.height) * svgRef.current!.viewBox.baseVal.height] as const;
  }, [svgRef]);
  return (
    <g
      className={`ws-handle ${className ?? ""}`}
      role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={valueNow} aria-valuetext={valueText}
      onKeyDown={onKey}
      onPointerDown={(e) => { dragging.current = true; (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId); const [x, y] = toLocal(e); onPoint(x, y); }}
      onPointerMove={(e) => { if (!dragging.current) return; const [x, y] = toLocal(e); onPoint(x, y); }}
      onPointerUp={() => { dragging.current = false; }}
      onPointerCancel={() => { dragging.current = false; }}
    >
      <circle cx={cx} cy={cy} r={hit} fill="transparent" />
      {children}
    </g>
  );
}

export interface PaneState {
  setup: UcmSetup; time: number; comp: InstantComparison; layers: { v: boolean; a: boolean; arc: boolean; r: boolean };
  /** Sense of the interaction handlers. All angles in radians, world (counter-clockwise from +x). */
  onParticleAngle: (phi: number) => void; onT1Angle: (phi: number) => void; onT2Angle: (phi: number) => void; onDt: (dt: number) => void; onT1: (t1: number) => void; onTheta: (theta: number) => void;
}

export function PositionPane({ size, st, copy, compact, pad = 1.5 }: { size: number; st: PaneState; copy: WsCopy; compact?: boolean; pad?: number }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const { setup: s, comp, time } = st;
  const R = s.radius; const E = R * pad; const k = size / 2 / E; const c = size / 2;
  const X = (x: number) => c + k * x; const Y = (y: number) => c - k * y;
  const kin = ucmKinematics(s, time);
  const k1 = ucmKinematics(s, comp.t1); const k2 = ucmKinematics(s, comp.t2);
  const sgn = s.omega < 0 ? -1 : 1; const moving = s.omega !== 0;
  const phi = (x: number, y: number) => Math.atan2(c - y, x - c);
  const dirV = (th: number): Vec2 => [-sgn * Math.sin(th), sgn * Math.cos(th)];
  const vLen = size * 0.15; const aLen = size * 0.11;
  const px = (th: number) => [X(R * Math.cos(th)), Y(R * Math.sin(th))] as const;
  const [pxn, pyn] = px(kin.theta); const [x1, y1] = px(k1.theta); const [x2, y2] = px(k2.theta);
  const arcR = R * k * 0.78;
  const a0 = k1.theta;
  const delta = Math.max(-TAU + 0.001, Math.min(TAU - 0.001, s.omega * comp.dt));
  const arcPath = (() => {
    if (!moving || !st.layers.arc) return "";
    const n = 48; const pts: string[] = [];
    for (let i = 0; i <= n; i++) { const th = a0 + delta * (i / n); pts.push(`${i ? "L" : "M"}${(c + arcR * Math.cos(th)).toFixed(1)},${(c - arcR * Math.sin(th)).toFixed(1)}`); }
    return pts.join(" ");
  })();
  const keyStep = (e: KeyboardEvent, fn: (dir: 1 | -1, big: boolean) => void) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!dir) return; e.preventDefault(); fn(dir as 1 | -1, e.shiftKey);
  };
  return (
    <svg ref={svgRef} className="ws-pane" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="group" aria-label={copy.panes.position}>
      <line x1={0} y1={c} x2={size} y2={c} stroke={C.axis} strokeOpacity={0.55} strokeWidth={1} />
      <line x1={c} y1={0} x2={c} y2={size} stroke={C.axis} strokeOpacity={0.55} strokeWidth={1} />
      <circle cx={c} cy={c} r={R * k} fill="none" stroke={C.circle} strokeWidth={1.5} strokeDasharray="6 5" />
      <circle cx={c} cy={c} r={3} fill={C.axis} />
      {arcPath && <path d={arcPath} fill="none" stroke={C.dv} strokeWidth={3} strokeLinecap="round" />}
      {arcPath && !compact && <text className="ws-svg-label" x={c + arcR * 0.6 * Math.cos(a0 + delta / 2)} y={c - arcR * 0.6 * Math.sin(a0 + delta / 2) + 4} fill={C.dv} textAnchor="middle">{copy.tags.arc}</text>}
      {st.layers.r && <line x1={c} y1={c} x2={pxn} y2={pyn} stroke={C.position} strokeWidth={1.5} strokeDasharray="3 4" />}
      {moving && st.layers.v && <Vector x1={x1} y1={y1} x2={x1 + dirV(k1.theta)[0] * vLen * 0.8} y2={y1 - dirV(k1.theta)[1] * vLen * 0.8} color={C.velocity} width={2} dash="2 3" head={7} />}
      {moving && st.layers.v && <Vector x1={x2} y1={y2} x2={x2 + dirV(k2.theta)[0] * vLen * 0.8} y2={y2 - dirV(k2.theta)[1] * vLen * 0.8} color={C.v2} width={2} dash="2 3" head={7} />}
      {moving && st.layers.v && <Vector x1={pxn} y1={pyn} x2={pxn + dirV(kin.theta)[0] * vLen} y2={pyn - dirV(kin.theta)[1] * vLen} color={C.velocity} label={compact ? undefined : copy.tags.v} labelSide={-1} />}
      {moving && st.layers.a && <Vector x1={pxn} y1={pyn} x2={pxn - Math.cos(kin.theta) * aLen} y2={pyn + Math.sin(kin.theta) * aLen} color={C.acceleration} label={compact ? undefined : copy.tags.a} dash="5 3" />}
      {/* t1 ring, t2 square; both draggable around the orbit */}
      <Handle cx={x1} cy={y1} svgRef={svgRef} label={copy.handle.t1} valueText={`${fmt(comp.t1)} s`} valueNow={comp.t1} min={0} max={30} hit={compact ? 16 : 24}
        onPoint={(x, y) => st.onT1Angle(phi(x, y))} onKey={(e) => keyStep(e, (d, big) => st.onT1(comp.t1 + d * (big ? 0.01 : 0.05)))}>
        <circle cx={x1} cy={y1} r={9} fill="none" stroke={C.dv} strokeWidth={2.5} />
        {!compact && <text className="ws-svg-label" x={x1 + (x1 >= c ? 14 : -14)} y={y1 - 11} fill={C.dv} textAnchor={x1 >= c ? "start" : "end"}>t₁</text>}
      </Handle>
      <Handle cx={x2} cy={y2} svgRef={svgRef} label={copy.handle.t2} valueText={`Δt ${fmt(comp.dt)} s`} valueNow={comp.dt} min={0.01} max={10} hit={compact ? 16 : 24}
        onPoint={(x, y) => st.onT2Angle(phi(x, y))} onKey={(e) => keyStep(e, (d, big) => st.onDt(comp.dt + d * (big ? 0.01 : 0.05)))}>
        <rect x={x2 - 8} y={y2 - 8} width={16} height={16} fill="none" stroke={C.dv} strokeWidth={2.5} />
        {!compact && <text className="ws-svg-label" x={x2 + (x2 >= c ? 14 : -14)} y={y2 + 20} fill={C.dv} textAnchor={x2 >= c ? "start" : "end"}>t₂</text>}
      </Handle>
      <Handle cx={pxn} cy={pyn} svgRef={svgRef} label={copy.handle.particle} valueText={`θ ${fmt(((kin.theta * 180) / Math.PI + 360) % 360, 0)}°`} valueNow={Math.round(mod(kin.theta, TAU) * 180 / Math.PI)} min={0} max={360} hit={compact ? 16 : 22}
        onPoint={(x, y) => st.onParticleAngle(phi(x, y))} onKey={(e) => keyStep(e, (d, big) => st.onTheta(kin.theta + d * (big ? 1 : 5) * Math.PI / 180))}>
        <circle cx={pxn} cy={pyn} r={compact ? 6 : 8} fill={C.object} stroke="#0d2b41" strokeWidth={2} />
      </Handle>
    </svg>
  );
}

export function VelocityPane({ size, st, copy, compact, pad = 1.5 }: { size: number; st: PaneState; copy: WsCopy; compact?: boolean; pad?: number }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const { setup: s, comp, time } = st;
  const v = Math.abs(s.omega) * s.radius;
  const E = (v > 0 ? v : 1) * pad; const k = size / 2 / E; const c = size / 2;
  const P = (p: Vec2) => [c + k * p[0], c - k * p[1]] as const;
  const kin = ucmKinematics(s, time);
  const [vx, vy] = P(kin.velocity); const [t1x, t1y] = P(comp.v1); const [t2x, t2y] = P(comp.v2);
  const aDt: Vec2 = [comp.accelerationAtT1[0] * comp.dt, comp.accelerationAtT1[1] * comp.dt];
  const [lx, ly] = P([comp.v1[0] + aDt[0], comp.v1[1] + aDt[1]]);
  const sgn = s.omega < 0 ? -1 : 1;
  const onPoint = (x: number, y: number) => {
    if (s.omega === 0) return;
    const phi2 = Math.atan2(c - y, x - c);
    const phi1 = Math.atan2(comp.v1[1], comp.v1[0]);
    st.onDt(mod(sgn * (phi2 - phi1), TAU) / Math.abs(s.omega));
  };
  const moving = v > 0;
  return (
    <svg ref={svgRef} className="ws-pane" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="group" aria-label={copy.panes.velocity}>
      <line x1={0} y1={c} x2={size} y2={c} stroke={C.axis} strokeOpacity={0.55} strokeWidth={1} />
      <line x1={c} y1={0} x2={c} y2={size} stroke={C.axis} strokeOpacity={0.55} strokeWidth={1} />
      {moving && <circle cx={c} cy={c} r={v * k} fill="none" stroke={C.circle} strokeWidth={1.5} strokeDasharray="6 5" />}
      <circle cx={c} cy={c} r={3} fill={C.axis} />
      {moving && <circle cx={vx} cy={vy} r={compact ? 3.5 : 4.5} fill={C.object} />}
      {moving && st.layers.a && <Vector x1={t1x} y1={t1y} x2={lx} y2={ly} color={C.acceleration} dash="5 3" width={2.5} label={compact ? undefined : copy.tags.adt} labelSide={-1} />}
      {moving && st.layers.a && <line x1={lx} y1={ly} x2={t2x} y2={t2y} stroke={C.acceleration} strokeOpacity={0.9} strokeWidth={1.5} strokeDasharray="1 3" strokeLinecap="round" />}
      {moving && <Vector x1={c} y1={c} x2={t1x} y2={t1y} color={C.velocity} width={2.5} label={compact ? undefined : copy.tags.v1} labelSide={-1} />}
      {moving && <Vector x1={c} y1={c} x2={t2x} y2={t2y} color={C.v2} width={2.5} dash="4 3" label={compact ? undefined : copy.tags.v2} />}
      {moving && <Vector x1={t1x} y1={t1y} x2={t2x} y2={t2y} color={C.dv} width={3.5} label={compact ? undefined : copy.tags.dv} labelSide={1} />}
      {moving && (
        <Handle cx={t2x} cy={t2y} svgRef={svgRef} label={copy.handle.t2} valueText={`Δt ${fmt(comp.dt)} s`} valueNow={comp.dt} min={0.01} max={10} hit={compact ? 16 : 24} onPoint={onPoint}
          onKey={(e) => { const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0; if (!d) return; e.preventDefault(); st.onDt(comp.dt + d * (e.shiftKey ? 0.01 : 0.05)); }}>
          <rect x={t2x - 7} y={t2y - 7} width={14} height={14} fill="none" stroke={C.dv} strokeWidth={2.5} />
        </Handle>
      )}
      {moving && !compact && <text className="ws-svg-label" x={c + 6} y={size - 8} fill={C.text}>{`|v| = ${fmt(v)} m/s`}</text>}
    </svg>
  );
}
