"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { UCM_COLORS as C } from "@/components/circular-motion/palette";
import type { InstantComparison, UcmSetup, Vec2 } from "@/lib/science/circularMotion";
import { ucmKinematics } from "@/lib/science/circularMotion";
import { clipSegment, niceLength, velocityViewExtent, type UcmLayers } from "@/models/circular-motion";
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
function Vector({ x1, y1, x2, y2, color, dash, width = 2.5, label, labelSide = 1, head = 9, testId, labelAt = 0.5 }: {
  x1: number; y1: number; x2: number; y2: number; color: string; dash?: string; width?: number; label?: string; labelSide?: 1 | -1; head?: number; testId?: string; labelAt?: number;
}) {
  const dx = x2 - x1; const dy = y2 - y1; const len = Math.hypot(dx, dy);
  if (len < 1.5) return null;
  const ux = dx / len; const uy = dy / len;
  const h = Math.min(head, len * 0.6);
  const bx = x2 - ux * h; const by = y2 - uy * h;
  return (
    <g data-testid={testId}>
      <line x1={x1} y1={y1} x2={bx} y2={by} stroke={color} strokeWidth={width} strokeDasharray={dash} strokeLinecap="round" />
      <polygon points={`${x2},${y2} ${bx - uy * h * 0.42},${by + ux * h * 0.42} ${bx + uy * h * 0.42},${by - ux * h * 0.42}`} fill={color} />
      {label && (
        <text className="ws-svg-label" x={x1 + dx * labelAt - uy * 13 * labelSide} y={y1 + dy * labelAt + ux * 13 * labelSide + 4} fill={color} textAnchor="middle">{label}</text>
      )}
    </g>
  );
}

/** A draggable, keyboard-operable handle. `onPoint` receives the pointer in pane pixels. */
function Handle({ cx, cy, svgRef, onPoint, children, label, valueText, valueNow, min, max, onKey, hit = 24, className, id, onSelect }: {
  cx: number; cy: number; svgRef: RefObject<SVGSVGElement | null>; onPoint: (x: number, y: number) => void; children: ReactNode;
  label: string; valueText: string; valueNow: number; min: number; max: number; onKey: (e: KeyboardEvent) => void; hit?: number; className?: string;
  id: Marker; onSelect: PaneState["onSelect"];
}) {
  const dragging = useRef(false);
  // A handle that unmounts (the panes swap places) must not leave its selection behind.
  useEffect(() => () => { onSelect(id, "focus", false); onSelect(id, "hover", false); }, [id, onSelect]);
  const toLocal = useCallback((e: PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * svgRef.current!.viewBox.baseVal.width, ((e.clientY - r.top) / r.height) * svgRef.current!.viewBox.baseVal.height] as const;
  }, [svgRef]);
  return (
    <g
      className={`ws-handle ${className ?? ""}`}
      role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={valueNow} aria-valuetext={valueText}
      onKeyDown={onKey}
      onFocus={() => onSelect(id, "focus", true)} onBlur={() => onSelect(id, "focus", false)}
      onPointerEnter={() => onSelect(id, "hover", true)} onPointerLeave={() => onSelect(id, "hover", false)}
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

/** The three things that exist in both spaces: the particle now, and the two compared instants. */
export type Marker = "t1" | "t2" | "particle";

/** Emphasis ring drawn around the marker that is hovered or focused in either pane, so both spaces show the same selection. */
function SelectionHalo({ on, cx, cy, r = 15 }: { on: boolean; cx: number; cy: number; r?: number }) {
  return on ? <circle className="ws-halo" cx={cx} cy={cy} r={r} fill="none" stroke="#ffd36b" strokeWidth={2} strokeOpacity={0.95} pointerEvents="none" /> : null;
}

export interface PaneState {
  /** The marker currently hovered or focused in either pane (hover wins). */
  active: Marker | null;
  onSelect: (marker: Marker, kind: "focus" | "hover", on: boolean) => void;
  setup: UcmSetup; time: number; comp: InstantComparison; layers: UcmLayers;
  /** Guided task: the acceleration and the two-instant comparison are withheld until the learner has committed. */
  showAcceleration: boolean; showComparison: boolean;
  /** Sense of the interaction handlers. All angles in radians, world (counter-clockwise from +x). */
  onParticleAngle: (phi: number) => void; onT1Angle: (phi: number) => void; onT2Angle: (phi: number) => void; onDt: (dt: number) => void; onT1: (t1: number) => void; onTheta: (theta: number) => void;
}

/** The views auto-scale, so a change of R (position) or v (velocity) would be invisible. Say so, briefly. */
function useRescaleNote(value: number) {
  const [seen, setSeen] = useState<{ v: number; note: { from: number; to: number } | null }>({ v: value, note: null });
  if (seen.v !== value) setSeen({ v: value, note: seen.v > 0 && value > 0 ? { from: seen.v, to: value } : null });
  useEffect(() => {
    if (!seen.note) return;
    const id = setTimeout(() => setSeen((cur) => ({ ...cur, note: null })), 4000);
    return () => clearTimeout(id);
  }, [seen]);
  return seen.note;
}

/** `rem` is the current root text size: fixed text offsets scale with it, and a pane that is small for its text uses
 *  the short forms so labels are not cut off under enlarged text. */
type PaneProps = { size: number; st: PaneState; copy: WsCopy; compact?: boolean; pad?: number; rem?: number };

export function PositionPane({ size, st, copy, compact, pad = 1.5, rem = 16 }: PaneProps) {
  const u = rem / 16; const tight = compact || size < rem * 18;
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
  const showA = st.layers.acceleration && st.showAcceleration;
  const cmp = st.showComparison;
  const radiusNote = useRescaleNote(R);
  const sweep = Math.min(Math.abs(s.omega) * time, TAU) * sgn;
  const trail = st.layers.trail && moving && time > 0
    ? Array.from({ length: 49 }, (_, i) => { const th = kin.theta - sweep * (1 - i / 48); return `${X(R * Math.cos(th)).toFixed(1)},${Y(R * Math.sin(th)).toFixed(1)}`; }).join(" ")
    : "";
  const thetaMod = mod(kin.theta, TAU); const thetaR = Math.min(size * 0.08, R * k * 0.4);
  const delta = Math.max(-TAU + 0.001, Math.min(TAU - 0.001, s.omega * comp.dt));
  const arcPath = (() => {
    if (!moving || !st.layers.angle || !cmp) return "";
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
      {trail && <polyline points={trail} fill="none" stroke={C.trail} strokeOpacity={0.5} strokeWidth={4} strokeLinecap="round" />}
      {st.layers.angle && !compact && thetaMod > 0.01 && (
        <g data-testid="theta-arc">
          <path d={`M ${c + thetaR} ${c} A ${thetaR} ${thetaR} 0 ${thetaMod > Math.PI ? 1 : 0} 0 ${c + thetaR * Math.cos(thetaMod)} ${c - thetaR * Math.sin(thetaMod)}`} fill="none" stroke={C.position} strokeWidth={1.5} />
          <text className="ws-svg-label" x={c + thetaR + 4} y={c - 4} fill={C.position}>θ</text>
        </g>
      )}
      {st.layers.position && <line data-testid="position-vector" x1={c} y1={c} x2={pxn} y2={pyn} stroke={C.position} strokeWidth={1.5} strokeDasharray="3 4" />}
      {!compact && <text className="ws-svg-label" x={8} y={size - 8} fill={C.text}>{`R = ${fmt(R)} m`}</text>}
      {radiusNote && !compact && (
        <g role="status" data-testid="radius-note"><text className="ws-svg-label" x={8} y={size - 28 * u} fill="#ffd36b">{copy.kind.rescaledR(fmt(radiusNote.from), fmt(radiusNote.to))}</text></g>
      )}
      <text className="ws-svg-label ws-kind" x={size - 8} y={compact ? size - 6 : 16 * u} fill={C.text} textAnchor="end">{tight ? copy.kind.schematicShort : copy.kind.schematic}</text>
      {moving && cmp && st.layers.velocity && <Vector x1={x1} y1={y1} x2={x1 + dirV(k1.theta)[0] * vLen * 0.8} y2={y1 - dirV(k1.theta)[1] * vLen * 0.8} color={C.velocity} width={2} dash="2 3" head={7} />}
      {moving && cmp && st.layers.velocity && <Vector x1={x2} y1={y2} x2={x2 + dirV(k2.theta)[0] * vLen * 0.8} y2={y2 - dirV(k2.theta)[1] * vLen * 0.8} color={C.v2} width={2} dash="2 3" head={7} />}
      {moving && st.layers.velocity && <Vector testId="v-vector" x1={pxn} y1={pyn} x2={pxn + dirV(kin.theta)[0] * vLen} y2={pyn - dirV(kin.theta)[1] * vLen} color={C.velocity} label={compact ? undefined : copy.tags.v} labelSide={-1} />}
      {moving && showA && <Vector testId="a-vector" x1={pxn} y1={pyn} x2={pxn - Math.cos(kin.theta) * aLen} y2={pyn + Math.sin(kin.theta) * aLen} color={C.acceleration} label={compact ? undefined : copy.tags.a} dash="5 3" />}
      {/* t1 ring, t2 square; both draggable around the orbit */}
      {cmp && (<>
      <SelectionHalo on={st.active === "t1"} cx={x1} cy={y1} />
      <SelectionHalo on={st.active === "t2"} cx={x2} cy={y2} />
      <Handle id="t1" onSelect={st.onSelect} cx={x1} cy={y1} svgRef={svgRef} label={copy.handle.t1} valueText={`${fmt(comp.t1)} s`} valueNow={comp.t1} min={0} max={30} hit={compact ? 22 : 24}
        onPoint={(x, y) => st.onT1Angle(phi(x, y))} onKey={(e) => keyStep(e, (d, big) => st.onT1(comp.t1 + d * (big ? 0.01 : 0.05)))}>
        <circle cx={x1} cy={y1} r={9} fill="none" stroke={C.dv} strokeWidth={2.5} />
        <text className="ws-svg-label" x={x1 + (x1 >= c ? 14 : -14)} y={y1 - 11} fill={C.dv} textAnchor={x1 >= c ? "start" : "end"}>{compact ? "1" : "t₁"}</text>
      </Handle>
      <Handle id="t2" onSelect={st.onSelect} cx={x2} cy={y2} svgRef={svgRef} label={copy.handle.t2} valueText={`Δt ${fmt(comp.dt)} s`} valueNow={comp.dt} min={0.01} max={10} hit={compact ? 22 : 24}
        onPoint={(x, y) => st.onT2Angle(phi(x, y))} onKey={(e) => keyStep(e, (d, big) => st.onDt(comp.dt + d * (big ? 0.01 : 0.05)))}>
        <rect x={x2 - 8} y={y2 - 8} width={16} height={16} fill="none" stroke={C.dv} strokeWidth={2.5} />
        <text className="ws-svg-label" x={x2 + (x2 >= c ? 14 : -14)} y={y2 + 20} fill={C.dv} textAnchor={x2 >= c ? "start" : "end"}>{compact ? "2" : "t₂"}</text>
      </Handle>
      </>)}
      <SelectionHalo on={st.active === "particle"} cx={pxn} cy={pyn} r={14} />
      <Handle id="particle" onSelect={st.onSelect} cx={pxn} cy={pyn} svgRef={svgRef} label={copy.handle.particle} valueText={`θ ${fmt(((kin.theta * 180) / Math.PI + 360) % 360, 0)}°`} valueNow={Math.round(mod(kin.theta, TAU) * 180 / Math.PI)} min={0} max={360} hit={compact ? 22 : 22}
        onPoint={(x, y) => st.onParticleAngle(phi(x, y))} onKey={(e) => keyStep(e, (d, big) => st.onTheta(kin.theta + d * (big ? 1 : 5) * Math.PI / 180))}>
        <circle cx={pxn} cy={pyn} r={compact ? 6 : 8} fill={C.object} stroke="#0d2b41" strokeWidth={2} />
      </Handle>
    </svg>
  );
}

export function VelocityPane({ size, st, copy, compact, pad = 1.5, rem = 16 }: PaneProps) {
  const u = rem / 16; const tight = compact || size < rem * 18;
  const svgRef = useRef<SVGSVGElement>(null);
  const { setup: s, comp, time } = st;
  const v = Math.abs(s.omega) * s.radius;
  const moving = v > 0;
  const aDt: Vec2 = [comp.accelerationAtT1[0] * comp.dt, comp.accelerationAtT1[1] * comp.dt];
  const tip: Vec2 = [comp.v1[0] + aDt[0], comp.v1[1] + aDt[1]];
  // The view widens to hold the tangent prediction v₁ + a·Δt; past a cap it is clipped and marked instead.
  const showA = st.layers.acceleration && st.showAcceleration;
  const cmp = st.showComparison;
  const { extent: E, grown } = velocityViewExtent(v, showA && cmp ? Math.hypot(tip[0], tip[1]) : v, pad);
  const k = size / 2 / E; const c = size / 2;
  const P = (p: Vec2) => [c + k * p[0], c - k * p[1]] as const;
  const kin = ucmKinematics(s, time);
  const [vx, vy] = P(kin.velocity); const [t1x, t1y] = P(comp.v1); const [t2x, t2y] = P(comp.v2);
  const [lx, ly] = P(tip);
  const sgn = s.omega < 0 ? -1 : 1;
  const note = useRescaleNote(v);
  const margin = 3;
  const cut = moving && cmp && showA ? clipSegment([t1x, t1y], [lx, ly], margin, size - margin) : null;
  const tipHidden = !!cut?.clipped;
  const barV = niceLength((size * 0.22) / k); const barPx = barV * k;
  const barY = size - 36 * u;
  const onPoint = (x: number, y: number) => {
    if (s.omega === 0) return;
    // The velocity at t₂ points a quarter turn ahead of the particle: back out the particle angle for the t₂ handler.
    st.onT2Angle(Math.atan2(c - y, x - c) - sgn * Math.PI / 2);
  };
  const smallFont = compact ? { fontSize: 10.5 } : undefined;
  return (
    <svg ref={svgRef} className="ws-pane" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="group" aria-label={copy.panes.velocity}>
      <line x1={0} y1={c} x2={size} y2={c} stroke={C.axis} strokeOpacity={0.55} strokeWidth={1} />
      <line x1={c} y1={0} x2={c} y2={size} stroke={C.axis} strokeOpacity={0.55} strokeWidth={1} />
      {moving && <circle cx={c} cy={c} r={v * k} fill="none" stroke={C.circle} strokeWidth={1.5} strokeDasharray="6 5" />}
      <circle cx={c} cy={c} r={3} fill={C.axis} />
      {moving && <circle cx={vx} cy={vy} r={compact ? 3.5 : 4.5} fill={C.object} />}
      {cut && !tipHidden && <Vector testId="adt-vector" x1={t1x} y1={t1y} x2={lx} y2={ly} color={C.acceleration} dash="5 3" width={2.5} label={compact ? undefined : copy.tags.adt} labelSide={-1} labelAt={0.75} />}
      {cut && !tipHidden && <line x1={lx} y1={ly} x2={t2x} y2={t2y} stroke={C.acceleration} strokeOpacity={0.9} strokeWidth={1.5} strokeDasharray="1 3" strokeLinecap="round" />}
      {cut && tipHidden && (() => {
        // The tangent leaves the view: draw the part that is inside, end it with a bar across the edge, and say so.
        const [ex, ey] = cut.to; const dx = ex - cut.from[0]; const dy = ey - cut.from[1]; const len = Math.hypot(dx, dy) || 1; const ux = dx / len; const uy = dy / len;
        const lbl = copy.tags.adtOut; const inward = Math.min(Math.max(ex - ux * 18, 60), size - 60);
        let labelY = Math.min(Math.max(ey - uy * 18 + (ey < c ? 18 : -10), 14), size - 6);
        // Keep clear of the scale bar in the bottom-left corner.
        if (labelY > size - 64 && inward - 60 < 10 + barPx + 20) labelY = size - 72 * u;
        return (
          <g data-testid="adt-clipped">
            <line x1={cut.from[0]} y1={cut.from[1]} x2={ex} y2={ey} stroke={C.acceleration} strokeWidth={2.5} strokeDasharray="5 3" strokeLinecap="round" />
            <line x1={ex - uy * 8} y1={ey + ux * 8} x2={ex + uy * 8} y2={ey - ux * 8} stroke={C.acceleration} strokeWidth={3} strokeLinecap="round" />
            {!compact && <text className="ws-svg-label" x={inward} y={labelY} fill={C.acceleration} textAnchor="middle">{lbl}</text>}
          </g>
        );
      })()}
      {moving && cmp && <Vector x1={c} y1={c} x2={t1x} y2={t1y} color={C.velocity} width={2.5} label={compact ? undefined : copy.tags.v1} labelSide={-1} />}
      {moving && cmp && <Vector x1={c} y1={c} x2={t2x} y2={t2y} color={C.v2} width={2.5} dash="4 3" label={compact ? undefined : copy.tags.v2} />}
      {moving && cmp && <Vector x1={t1x} y1={t1y} x2={t2x} y2={t2y} color={C.dv} width={3.5} label={compact ? undefined : copy.tags.dv} labelSide={1} />}
      {moving && cmp && comp.velocitiesCoincide && (
        // Δv = 0: v₂ lies exactly on v₁, there is no chord and so no direction to draw; say what it is instead.
        <text data-testid="dv-zero" className="ws-svg-label" x={t1x + (t1x >= c ? 12 : -12)} y={t1y + (t1y >= c ? 38 : -30)} fill={C.dv} textAnchor={t1x >= c ? "start" : "end"} {...smallFont}>{copy.tags.dvZero}</text>
      )}
      {moving && !cmp && <Vector testId="v-now" x1={c} y1={c} x2={vx} y2={vy} color={C.velocity} width={2.5} label={compact ? undefined : copy.tags.v} />}
      {!moving && <text className="ws-svg-label" x={c} y={c - 14} fill={C.text} textAnchor="middle">{copy.tags.still}</text>}
      {moving && cmp && (
        <>
          <SelectionHalo on={st.active === "t1"} cx={t1x} cy={t1y} />
          <SelectionHalo on={st.active === "t2"} cx={t2x} cy={t2y} />
          <SelectionHalo on={st.active === "particle"} cx={vx} cy={vy} r={12} />
          {/* The same t₁ ring as in position space, on the tip of v₁ (position space owns the draggable ring). */}
          <circle cx={t1x} cy={t1y} r={compact ? 7 : 9} fill="none" stroke={C.dv} strokeWidth={2.5} pointerEvents="none" />
          <text className="ws-svg-label" x={t1x + (t1x >= c ? 14 : -14)} y={t1y - 11} fill={C.dv} textAnchor={t1x >= c ? "start" : "end"} {...smallFont}>{compact ? "1" : "t₁"}</text>
          <Handle id="t2" onSelect={st.onSelect} cx={t2x} cy={t2y} svgRef={svgRef} label={copy.handle.t2} valueText={`Δt ${fmt(comp.dt)} s`} valueNow={comp.dt} min={0.01} max={10} hit={compact ? 22 : 24} onPoint={onPoint}
            onKey={(e) => { const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0; if (!d) return; e.preventDefault(); st.onDt(comp.dt + d * (e.shiftKey ? 0.01 : 0.05)); }}>
            <rect x={t2x - 7} y={t2y - 7} width={14} height={14} fill="none" stroke={C.dv} strokeWidth={2.5} />
            <text className="ws-svg-label" x={t2x + (t2x >= c ? 14 : -14)} y={t2y + 20} fill={C.dv} textAnchor={t2x >= c ? "start" : "end"} {...smallFont}>{compact ? "2" : "t₂"}</text>
          </Handle>
        </>
      )}
      <text className="ws-svg-label ws-kind" x={size - 8} y={compact ? size - 6 : 16 * u} fill={C.text} textAnchor="end">{tight ? copy.kind.toScaleShort : copy.kind.toScale}</text>
      {moving && note && (
        <g role="status" aria-live="polite" data-testid="rescale-note">
          <text className="ws-svg-label ws-note-svg" x={8} y={(compact ? 30 : 33) * u} fill="#ffd36b" {...smallFont}>{(tight ? copy.kind.rescaledShort : copy.kind.rescaled)(fmt(note.from), fmt(note.to))}</text>
        </g>
      )}
      {moving && grown && !compact && <text className="ws-svg-label" x={8} y={(note ? 50 : 33) * u} fill={C.text} data-testid="view-grown">{tight ? copy.kind.grownShort : copy.kind.grown}</text>}
      {moving && !compact && (
        <g aria-hidden>
          <line x1={10} y1={barY} x2={10 + barPx} y2={barY} stroke={C.text} strokeWidth={2} />
          <line x1={10} y1={barY - 4} x2={10} y2={barY + 4} stroke={C.text} strokeWidth={2} />
          <line x1={10 + barPx} y1={barY - 4} x2={10 + barPx} y2={barY + 4} stroke={C.text} strokeWidth={2} />
          <text className="ws-svg-label" x={10} y={barY - 6} fill={C.text}>{`${barV < 1 ? barV.toFixed(2) : barV} m/s`}</text>
        </g>
      )}
      {moving && !compact && <text className="ws-svg-label" x={8} y={size - 8} fill={C.text}>{`|v| = ${fmt(v)} m/s`}</text>}
    </svg>
  );
}
