"use client";

import { useRef, type ReactNode } from "react";
import { Pause, Play, RotateCcw, StepBack, StepForward } from "lucide-react";
import { UCM_LIMITS, magnitude } from "@/lib/science/circularMotion";
import * as M from "@/models/circular-motion";
import type { WsCopy } from "./copy";
import { PositionPane, VelocityPane, useSize } from "./Panes";
import type { Workspace } from "./useWorkspace";

export const fmt = (v: number, d = 2) => (Object.is(v, -0) ? 0 : v).toFixed(d);
const DT = { min: Math.log10(M.UCM_DT.min), max: Math.log10(M.UCM_DT.max) };
const deg = (rad: number) => (rad * 180) / Math.PI;

function Slider({ id, label, value, text, min, max, step, onChange }: { id: string; label: string; value: number; text: string; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className="ws-field">
      <div className="ws-field-head"><label htmlFor={id}>{label}</label><output htmlFor={id}>{text}</output></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Conditions({ ws, copy, ids = "c" }: { ws: Workspace; copy: WsCopy; ids?: string }) {
  const { state, patch } = ws; const speedMode = state.driveMode === "fixed-speed";
  const v = M.speedOf(state);
  return (
    <div className="ws-group">
      <div className="ws-seg" role="group" aria-label={copy.conditions.mode}>
        <span className="ws-seg-label">{copy.conditions.mode}</span>
        <button aria-pressed={!speedMode} onClick={() => patch((s) => M.setDriveMode(s, "fixed-omega"))}>{copy.conditions.fixedOmega}</button>
        <button aria-pressed={speedMode} onClick={() => patch((s) => M.setDriveMode(s, "fixed-speed"))}>{copy.conditions.fixedSpeed}</button>
      </div>
      <Slider id={`${ids}-r`} label={copy.conditions.radius} value={state.radius} text={`${fmt(state.radius)} m`} min={Math.ceil(M.minRadius(state) * 10 - 1e-9) / 10} max={UCM_LIMITS.radius.max} step={0.1} onChange={(x) => patch((s) => M.setRadius(s, x))} />
      {speedMode
        ? <Slider id={`${ids}-v`} label={copy.conditions.speed} value={v} text={`${fmt(v)} m/s`} min={0} max={Math.min(UCM_LIMITS.speed.max, UCM_LIMITS.omega.max * state.radius)} step={0.1} onChange={(x) => patch((s) => M.setSpeed(s, x))} />
        : <Slider id={`${ids}-w`} label={copy.conditions.omega} value={state.omega} text={`${fmt(state.omega)} rad/s`} min={UCM_LIMITS.omega.min} max={UCM_LIMITS.omega.max} step={0.1} onChange={(x) => patch((s) => M.setOmega(s, x))} />}
      <button className="ws-btn" onClick={() => patch(M.reverseDirection)}>{copy.conditions.reverse}<span className="ws-muted"> · {copy.conditions.dir(state.omega >= 0)}</span></button>
    </div>
  );
}

export function Compare({ ws, copy, ids = "m", showT1 = true, quick: quickMode = "all" }: { ws: Workspace; copy: WsCopy; ids?: string; showT1?: boolean; quick?: "all" | "core" }) {
  const { state, comp, period, setDt, patch } = ws;
  const quick: [string, number | null][] = [
    [copy.compare.half, period === null ? null : period / 2], [copy.compare.period, period], [copy.compare.tenth, 0.1], [copy.compare.tiny, 0.01],
  ];
  const ok = (dt: number | null) => dt !== null && dt >= M.UCM_DT.min && dt <= M.UCM_DT.max;
  return (
    <div className="ws-group">
      {showT1 && <Slider id={`${ids}-t1`} label={copy.compare.t1} value={state.t1} text={`${fmt(state.t1)} s`} min={0} max={M.UCM_TIME_MAX} step={0.05} onChange={(x) => patch((s) => M.setCompare(s, { t1: x }))} />}
      <Slider id={`${ids}-dt`} label={copy.compare.dt} value={Math.log10(state.dt)} text={`${fmt(state.dt, state.dt < 0.1 ? 3 : 2)} s`} min={DT.min} max={DT.max} step={0.01} onChange={(x) => setDt(10 ** x)} />
      <div className="ws-chips" role="group" aria-label={copy.compare.dt}>
        <button className="ws-btn" disabled={state.dt / 2 < M.UCM_DT.min} onClick={() => setDt(state.dt / 2)}>{copy.compare.halve}</button>
        <button className="ws-btn" disabled={state.dt * 2 > M.UCM_DT.max} onClick={() => setDt(state.dt * 2)}>{copy.compare.double}</button>
        {(quickMode === "core" ? quick.slice(0, 2) : quick).map(([label, dt]) => <button key={label} className="ws-btn" disabled={!ok(dt)} onClick={() => ok(dt) && setDt(dt as number)}>{label}</button>)}
      </div>
      {comp.velocitiesCoincide && <p className="ws-note ws-warn" role="status">{copy.compare.aliasing}</p>}
      {!comp.velocitiesCoincide && comp.fullTurnOrMore && <p className="ws-note ws-warn" role="status">{copy.compare.fullTurn}</p>}
      {!comp.velocitiesCoincide && !comp.fullTurnOrMore && <p className="ws-note">{copy.compare.hint}</p>}
    </div>
  );
}

export function Readouts({ ws, copy, withCompare = true, core = false }: { ws: Workspace; copy: WsCopy; withCompare?: boolean; core?: boolean }) {
  const { state, kin, period, comp } = ws;
  const rows: [string, string][] = [
    [copy.read.theta, `${fmt(((deg(kin.theta) % 360) + 360) % 360, 1)}°`], [copy.read.v, `${fmt(kin.speed)} m/s`], [copy.read.a, `${fmt(kin.centripetal)} m/s²`],
    [copy.read.T, period === null ? copy.read.noT : `${fmt(period)} s`], [copy.read.omega, `${fmt(state.omega)} rad/s`], [copy.read.r, `${fmt(state.radius)} m`],
  ];
  if (core) {
    return (
      <dl className="ws-readouts">
        {[rows[1], rows[2], rows[3],
          [copy.read.dv, `${fmt(magnitude(comp.dv))} m/s`], [copy.read.avg, `${fmt(magnitude(comp.averageAcceleration))} m/s²`],
          [copy.read.derr, comp.directionErrorRad === null ? "—" : `${fmt(deg(comp.directionErrorRad), 1)}°`]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
    );
  }
  if (withCompare) rows.push(
    [copy.read.dtheta, `${fmt(deg(Math.abs(comp.turnAngle)), 1)}°`], [copy.read.dv, `${fmt(magnitude(comp.dv))} m/s`], [copy.read.avg, `${fmt(magnitude(comp.averageAcceleration))} m/s²`],
    [copy.read.derr, comp.directionErrorRad === null ? "—" : `${fmt(deg(comp.directionErrorRad), 1)}°`],
  );
  return (
    <dl className="ws-readouts">
      {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  );
}

export function Derivation({ ws, copy }: { ws: Workspace; copy: WsCopy }) {
  const { state, comp, kin } = ws;
  const w = Math.abs(state.omega); const R = state.radius; const v = kin.speed; const dth = Math.abs(comp.turnAngle);
  const dv = magnitude(comp.dv); const avg = magnitude(comp.averageAcceleration);
  const ratio = comp.magnitudeRatio;
  const L = copy.derive.lines;
  const rows: [string, string][] = [
    [L[0], `v = ωR = ${fmt(w)} × ${fmt(R)} = ${fmt(v)} m/s`],
    [L[1], `a = ω²R = v²/R = ${fmt(kin.centripetal)} m/s²${ws.period === null ? "" : `  ·  T = 2π/ω = ${fmt(ws.period)} s`}`],
    [L[2], `Δθ = ωΔt = ${fmt(w)} × ${fmt(comp.dt, 3)} = ${fmt(dth, 3)} rad (${fmt(deg(dth), 1)}°)`],
    [L[3], `|Δv| = 2v·|sin(Δθ/2)| = ${fmt(dv)} m/s`],
    [L[4], `|Δv/Δt| = ${fmt(avg)} m/s²${ratio === null ? "" : `  =  ${fmt(ratio, 3)} × a`}`],
    [L[5], comp.velocitiesCoincide ? copy.derive.dirNoteZero : comp.fullTurnOrMore ? copy.derive.dirNoteLong : copy.derive.dirNote],
  ];
  return (
    <ol className="ws-derive" aria-label={copy.derive.title}>
      {rows.map(([k, v2]) => <li key={k}><span className="ws-derive-k">{k}</span><span className="ws-derive-v">{v2}</span></li>)}
    </ol>
  );
}

export function Layers({ ws, copy }: { ws: Workspace; copy: WsCopy }) {
  const { layers, setLayers } = ws;
  return (
    <div className="ws-group">
      {(["v", "a", "arc", "r"] as const).map((key) => (
        <label key={key} className="ws-check"><input type="checkbox" checked={layers[key]} onChange={(e) => setLayers((l) => ({ ...l, [key]: e.target.checked }))} />{copy.layers[key]}</label>
      ))}
    </div>
  );
}

export function Dock({ ws, copy }: { ws: Workspace; copy: WsCopy }) {
  const { state, patch } = ws;
  return (
    <div className="ws-dock" role="group" aria-label={copy.transport.label}>
      <div className="ws-dock-buttons">
        <button className="ws-icon" aria-label={copy.transport.reset} title={copy.transport.reset} onClick={() => patch(M.resetExperiment)}><RotateCcw size={18} aria-hidden /></button>
        <button className="ws-icon" aria-label={copy.transport.back} title={copy.transport.back} onClick={() => patch((s) => M.setTime(s, s.time - 0.1))}><StepBack size={18} aria-hidden /></button>
        <button className="ws-icon ws-primary" aria-label={state.playing ? copy.transport.pause : copy.transport.play} title={state.playing ? copy.transport.pause : copy.transport.play} onClick={() => patch((s) => ({ ...s, playing: !s.playing }))}>{state.playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}</button>
        <button className="ws-icon" aria-label={copy.transport.fwd} title={copy.transport.fwd} onClick={() => patch((s) => M.setTime(s, s.time + 0.1))}><StepForward size={18} aria-hidden /></button>
      </div>
      <div className="ws-dock-time">
        <label htmlFor="ws-time">{copy.transport.time}</label>
        <input id="ws-time" type="range" min={0} max={M.UCM_TIME_MAX} step={0.01} value={state.time} onChange={(e) => patch((s) => M.setTime(s, Number(e.target.value)))} />
        <output htmlFor="ws-time">{fmt(state.time)} s</output>
      </div>
      <label className="ws-rate"><span className="ws-sr">{copy.transport.rate}</span>
        <select aria-label={copy.transport.rate} value={state.rate} onChange={(e) => patch((s) => ({ ...s, rate: Number(e.target.value) }))}>
          {M.UCM_RATES.map((r) => <option key={r} value={r}>{r}×</option>)}
        </select>
      </label>
    </div>
  );
}

/** The stage: one card holding both science views. "split" puts them side by side; "inset" shows one large
 *  view with the other as a small picture-in-picture that swaps on tap. */
export function Stage({ ws, copy, mode, overlay, swapped, onSwap }: { ws: Workspace; copy: WsCopy; mode: "split" | "inset"; overlay?: ReactNode; swapped: boolean; onSwap: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { w, h, rem } = useSize(ref);
  const gap = 12;
  const captionH = Math.round(rem * 4.4); // two wrapped caption lines at the current text size
  const split = Math.max(0, Math.floor(Math.min((w - gap) / 2, h - captionH)));
  const main = Math.max(0, Math.floor(Math.min(w, h)));
  const margin = (w - main) / 2;
  const sideFits = margin >= 200;
  const inset = Math.round(Math.max(96, Math.min(sideFits ? margin - 16 : main * 0.34, 280))); // wide card: the inset sits in the empty side margin
  const pad = mode === "inset" && !sideFits ? 1.95 : 1.5;
  const Main = swapped ? VelocityPane : PositionPane; const Sub = swapped ? PositionPane : VelocityPane;
  const insetSize = sideFits ? inset : Math.round(Math.max(96, Math.min(main * 0.3, 230)));
  return (
    <div className="ws-stage" ref={ref}>
      {w > 0 && mode === "split" && (
        <div className="ws-split">
          <figure><figcaption><strong>{copy.panes.position}</strong><span>{copy.panes.positionHelp}</span></figcaption><PositionPane size={split} st={ws.pane} copy={copy} /></figure>
          <figure><figcaption><strong>{copy.panes.velocity}</strong><span>{copy.panes.velocityHelp}</span></figcaption><VelocityPane size={split} st={ws.pane} copy={copy} /></figure>
        </div>
      )}
      {w > 0 && mode === "inset" && (
        <div className="ws-inset-wrap" style={{ width: w, height: h }}>
          <figure className="ws-main"><Main size={main} st={ws.pane} copy={copy} pad={pad} /></figure>
          <span className="ws-main-tag">{swapped ? copy.panes.velocity : copy.panes.position}</span>
          <div className="ws-inset" style={{ width: insetSize, height: insetSize }}>
            <Sub size={insetSize} st={ws.pane} copy={copy} compact />
            <button className="ws-swap" aria-label={copy.panes.swap} title={copy.panes.swap} onClick={onSwap}><span aria-hidden>⇄</span></button>
            <span className="ws-inset-tag">{swapped ? copy.panes.position : copy.panes.velocity}</span>
          </div>
        </div>
      )}
      {overlay}
    </div>
  );
}
