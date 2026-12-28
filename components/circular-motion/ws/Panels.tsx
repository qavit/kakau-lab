"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, RotateCcw, StepBack, StepForward } from "lucide-react";
import { UCM_LIMITS, magnitude } from "@/lib/science/circularMotion";
import * as M from "@/models/circular-motion";
import * as L from "@/models/circular-motion-learning";
import type { UcmCopy } from "@/components/circular-motion/copy";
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
  const { state, patch } = ws; const locked = Boolean(ws.session); const speedMode = state.driveMode === "fixed-speed";
  const v = M.speedOf(state);
  return (
    <fieldset className="ws-group ws-fieldset" disabled={locked} aria-label={copy.conditions.title}>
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
    </fieldset>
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
      {state.omega === 0 && <p className="ws-note" role="status">{copy.compare.still}</p>}
      {comp.velocitiesCoincide && <p className="ws-note ws-warn" role="status">{copy.compare.aliasing}</p>}
      {!comp.velocitiesCoincide && comp.fullTurnOrMore && <p className="ws-note ws-warn" role="status">{copy.compare.fullTurn}</p>}
      {state.omega !== 0 && !comp.velocitiesCoincide && !comp.fullTurnOrMore && <p className="ws-note">{ws.evidence.showAcceleration ? copy.compare.hint : copy.compare.hintLocked}</p>}
    </div>
  );
}

export function Readouts({ ws, copy, core = false }: { ws: Workspace; copy: WsCopy; core?: boolean }) {
  const { state, kin, period, comp, evidence } = ws;
  const acc = (text: string) => (evidence.showAcceleration ? text : "—");
  const cmp = (text: string) => (evidence.allowComparison ? text : "—");
  const theta: [string, string] = [copy.read.theta, `${fmt(((deg(kin.theta) % 360) + 360) % 360, 1)}°`];
  const v: [string, string] = [copy.read.v, `${fmt(kin.speed)} m/s`];
  const a: [string, string] = [copy.read.a, acc(`${fmt(kin.centripetal)} m/s²`)];
  const T: [string, string] = [copy.read.T, period === null ? copy.read.noT : `${fmt(period)} s`];
  const dv: [string, string] = [copy.read.dv, cmp(`${fmt(magnitude(comp.dv))} m/s`)];
  const avg: [string, string] = [copy.read.avg, cmp(`${fmt(magnitude(comp.averageAcceleration))} m/s²`)];
  const derr: [string, string] = [copy.read.derr, !evidence.showAcceleration || comp.directionErrorRad === null ? "—" : `${fmt(deg(comp.directionErrorRad), 1)}°`];
  const rows = core ? [v, a, T, dv, avg, derr]
    : [theta, v, a, T, [copy.read.omega, `${fmt(state.omega)} rad/s`] as [string, string], [copy.read.r, `${fmt(state.radius)} m`] as [string, string],
      [copy.read.dtheta, cmp(`${fmt(deg(Math.abs(comp.turnAngle)), 1)}°`)] as [string, string], dv, avg, derr];
  return (
    <dl className="ws-readouts">
      {rows.map(([k, value]) => <div key={k}><dt>{k}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

export function Derivation({ ws, copy }: { ws: Workspace; copy: WsCopy }) {
  const { state, comp, kin } = ws;
  const w = Math.abs(state.omega); const R = state.radius; const v = kin.speed; const dth = Math.abs(comp.turnAngle);
  const dv = magnitude(comp.dv); const avg = magnitude(comp.averageAcceleration);
  const ratio = comp.magnitudeRatio;
  const lines = copy.derive.lines;
  if (!ws.evidence.showAcceleration) return <p className="ws-note">{copy.derive.locked}</p>;
  const rows: [string, string][] = [
    [lines[0], `v = ωR = ${fmt(w)} × ${fmt(R)} = ${fmt(v)} m/s`],
    [lines[1], `a = ω²R = v²/R = ${fmt(kin.centripetal)} m/s²${ws.period === null ? "" : `  ·  T = 2π/ω = ${fmt(ws.period)} s`}`],
    [lines[2], `Δθ = ωΔt = ${fmt(w)} × ${fmt(comp.dt, 3)} = ${fmt(dth, 3)} rad (${fmt(deg(dth), 1)}°)`],
    [lines[3], `|Δv| = 2v·|sin(Δθ/2)| = ${fmt(dv)} m/s`],
    [lines[4], `|Δv/Δt| = ${fmt(avg)} m/s²${ratio === null ? "" : `  =  ${fmt(ratio, 3)} × a`}`],
    [lines[5], w === 0 ? copy.derive.dirNoteStill : comp.velocitiesCoincide ? copy.derive.dirNoteZero : comp.fullTurnOrMore ? copy.derive.dirNoteLong : copy.derive.dirNote],
  ];
  return (
    <ol className="ws-derive" aria-label={copy.derive.title}>
      {rows.map(([k, v2]) => <li key={k}><span className="ws-derive-k">{k}</span><span className="ws-derive-v">{v2}</span></li>)}
    </ol>
  );
}

export function Dock({ ws, copy }: { ws: Workspace; copy: WsCopy }) {
  const { state, patch } = ws;
  return (
    <div className="ws-dock" role="group" aria-label={copy.transport.label}>
      <div className="ws-dock-buttons">
        <button className="ws-icon" aria-label={copy.transport.reset} title={copy.transport.reset} onClick={() => patch(M.resetExperiment)}><RotateCcw size={18} aria-hidden /></button>
        <button className="ws-icon" aria-label={copy.transport.back} title={copy.transport.back} onClick={() => patch((s) => M.setTime({ ...s, playing: false }, s.time - 0.1))}><StepBack size={18} aria-hidden /></button>
        <button className="ws-icon ws-primary" aria-label={state.playing ? copy.transport.pause : copy.transport.play} title={state.playing ? copy.transport.pause : copy.transport.play} onClick={() => patch((s) => (s.time >= M.UCM_TIME_MAX ? { ...s, time: 0, playing: true } : { ...s, playing: !s.playing }))}>{state.playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}</button>
        <button className="ws-icon" aria-label={copy.transport.fwd} title={copy.transport.fwd} onClick={() => patch((s) => M.setTime({ ...s, playing: false }, s.time + 0.1))}><StepForward size={18} aria-hidden /></button>
      </div>
      <div className="ws-dock-time">
        <label htmlFor="ws-time">{copy.transport.time}</label>
        <input id="ws-time" type="range" min={0} max={M.UCM_TIME_MAX} step={0.01} value={state.time} onChange={(e) => patch((s) => M.setTime({ ...s, playing: false }, Number(e.target.value)))} />
        <output htmlFor="ws-time">{fmt(state.time)} s</output>
      </div>
      <label className="ws-rate"><span className="ws-sr">{copy.transport.rate}</span>
        <select aria-label={copy.transport.rate} value={state.rate} onChange={(e) => patch((s) => ({ ...s, rate: Number(e.target.value) }))}>
          {M.UCM_RATES.map((r) => <option key={r} value={r}>{r}×</option>)}
        </select>
      </label>
      {state.time >= M.UCM_TIME_MAX && <p className="ws-note" role="status">{copy.timeEnd}</p>}
    </div>
  );
}

export type Space = "position" | "velocity";

/** The stage: one card holding both science views. "split" puts them side by side; "inset" shows one large view with
 *  the other as a swappable picture-in-picture; with enlarged text on a narrow screen the two are stacked instead, so
 *  neither shrinks to a thumbnail. `expanded` shows one view alone at full window size; all read the same state. */
export function Stage({ ws, copy, mode, swapped, onSwap, expanded, onExpand }: {
  ws: Workspace; copy: WsCopy; mode: "split" | "inset"; swapped: boolean; onSwap: () => void; expanded: Space | null; onExpand: (space: Space | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { w, h, rem } = useSize(ref);
  const gap = 12;
  const captionH = Math.round(rem * 4.4); // two wrapped caption lines at the current text size
  const split = Math.max(0, Math.floor(Math.min((w - gap) / 2, h - captionH)));
  const main = Math.max(0, Math.floor(Math.min(w, h)));
  const margin = (w - main) / 2;
  const sideFits = margin >= 200;
  const inset = Math.round(Math.max(96, Math.min(sideFits ? margin - 16 : main * 0.36, 280))); // wide card: the inset sits in the empty side margin
  const pad = mode === "inset" && !sideFits ? 1.95 : 1.5;
  const Main = swapped ? VelocityPane : PositionPane; const Sub = swapped ? PositionPane : VelocityPane;
  const insetSize = sideFits ? inset : Math.round(Math.max(96, Math.min(main * 0.36, 230)));
  const stacked = mode === "inset" && w > 0 && w / rem < 17;
  const enlarge = (space: Space) => (
    <button type="button" className="ws-enlarge" data-enlarge={space} aria-label={copy.enlarge[space]} title={copy.enlarge[space]} onClick={() => onExpand(space)}><Maximize2 size={18} aria-hidden /></button>
  );
  const Single = expanded === "velocity" ? VelocityPane : PositionPane;
  const figure = (space: Space, size: number) => {
    const Pane = space === "velocity" ? VelocityPane : PositionPane;
    return (
      <figure key={space}>
        <figcaption>
          <span className="ws-cap"><strong>{copy.panes[space]}</strong><span>{space === "velocity" ? copy.panes.velocityHelp : copy.panes.positionHelp}</span></span>
          {enlarge(space)}
        </figcaption>
        <Pane size={size} rem={rem} st={ws.pane} copy={copy} />
      </figure>
    );
  };
  return (
    <div className={`ws-stage${stacked && !expanded ? " is-stacked" : ""}`} ref={ref}>
      {w > 0 && expanded && (
        <figure className="ws-expanded">
          <button type="button" className="ws-enlarge" autoFocus aria-label={copy.enlarge.close} title={copy.enlarge.close} onClick={() => onExpand(null)}><Minimize2 size={18} aria-hidden /></button>
          <Single size={main} rem={rem} st={ws.pane} copy={copy} />
        </figure>
      )}
      {w > 0 && !expanded && (mode === "split" || stacked) && (
        <div className={stacked ? "ws-stack" : "ws-split"}>
          {figure("position", stacked ? Math.floor(w) : split)}
          {figure("velocity", stacked ? Math.floor(w) : split)}
        </div>
      )}
      {w > 0 && !expanded && mode === "inset" && !stacked && (
        <div className="ws-inset-wrap" style={{ width: w, height: h }}>
          <figure className="ws-main"><Main size={main} rem={rem} st={ws.pane} copy={copy} pad={pad} /></figure>
          <span className="ws-main-tag">{swapped ? copy.panes.velocity : copy.panes.position}</span>
          <div className="ws-main-tools">{enlarge(swapped ? "velocity" : "position")}</div>
          <div className="ws-inset" style={{ width: insetSize, height: insetSize }}>
            <Sub size={insetSize} rem={rem} st={ws.pane} copy={copy} pad={1.9} compact />
            <button className="ws-swap" aria-label={copy.panes.swap} title={copy.panes.swap} onClick={onSwap}><span aria-hidden>⇄</span></button>
            <span className="ws-inset-tag">{swapped ? copy.panes.position : copy.panes.velocity}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/** Predict → observe → explain → done. The same state machine as before, placed in the inspector or bottom sheet. */
export function Guided({ ws, ucm, onLeave }: { ws: Workspace; ucm: UcmCopy; onLeave: () => void }) {
  const { session, setSession, state, setDt, startTask } = ws;
  const [choice, setChoice] = useState<L.AccelerationChoice | null>(null);
  const ref = useRef<HTMLElement>(null);
  const phase = session?.phase;
  const first = useRef(true);
  // The block holding the focused button is replaced on each step: keep keyboard users inside the task.
  useEffect(() => { if (first.current) { first.current = false; return; } ref.current?.focus(); }, [phase]);
  if (!session) return null;
  const g = ucm.guided;
  const update = (fn: (s: L.UcmSession) => L.UcmSession) => setSession((cur) => (cur ? fn(cur) : cur));
  return (
    <section className="ws-guided" aria-labelledby="ws-guided-title" tabIndex={-1} ref={ref}>
      <h2 id="ws-guided-title">{g.title}</h2>
      <ol className="ws-steps" aria-label={g.title}>
        {(["predict", "observe", "explain", "complete"] as const).map((step, i) => (
          <li key={step} aria-current={session.phase === step ? "step" : undefined}>{i + 1} {g.steps[step]}</li>
        ))}
      </ol>
      {session.phase === "predict" && (
        <div className="ws-group">
          <p className="ws-question">{g.predictQ}</p>
          <p className="ws-note">{g.predictHint}</p>
          <div className="ws-choices" role="radiogroup" aria-label={g.predictQ}>
            {L.PREDICTION_CHOICES.map((c) => <button key={c} type="button" className="ws-btn" role="radio" aria-checked={choice === c} onClick={() => setChoice(c)}>{g.choices[c]}</button>)}
          </div>
          <button type="button" className="ws-btn ws-primary" disabled={!choice} onClick={() => { if (choice) update((s) => L.commitPrediction(s, choice)); setChoice(null); }}>{g.commit}</button>
        </div>
      )}
      {session.phase === "observe" && (
        <div className="ws-group">
          <p className="ws-question">{g.observeQ}</p>
          <p className="ws-note" role="status">{session.smallestDt === null ? g.observeNone : g.observeHint(`${fmt(session.smallestDt, 3)} s`)}</p>
          <div className="ws-chips" role="group" aria-label={g.steps.observe}>
            <button type="button" className="ws-btn" disabled={state.dt / 2 < M.UCM_DT.min} onClick={() => setDt(state.dt / 2)}>Δt ÷ 2</button>
            <button type="button" className="ws-btn" disabled={state.dt * 2 > M.UCM_DT.max} onClick={() => setDt(state.dt * 2)}>Δt × 2</button>
            <span className="ws-dt-now">Δt = {fmt(state.dt, state.dt < 0.1 ? 3 : 2)} s</span>
          </div>
          <button type="button" className="ws-btn ws-primary" disabled={!L.canLeaveObserve(session)} onClick={() => update(L.toExplain)}>{g.toExplain}</button>
          <button type="button" className="ws-btn" onClick={() => update(L.backToPredict)}>{g.back}</button>
        </div>
      )}
      {session.phase === "explain" && (
        <div className="ws-group">
          <p className="ws-question">{g.explainQ}</p>
          {session.explanation && session.explanation !== L.CORRECT_EXPLANATION && <p role="alert" className="ws-note ws-warn">{g.wrong}</p>}
          <div className="ws-choices">
            {L.EXPLANATION_CHOICES.map((c) => <button key={c} type="button" className="ws-btn" onClick={() => update((s) => L.chooseExplanation(s, c))}>{g.explainChoices[c]}</button>)}
          </div>
        </div>
      )}
      {session.phase === "complete" && (
        <div className="ws-group">
          <p className="ws-question">{g.doneTitle}</p>
          <p className="ws-note">{L.predictionWasCorrect(session) ? g.doneRight : g.doneWrong}</p>
          <p className="ws-note">{g.doneText}</p>
          <button type="button" className="ws-btn" onClick={startTask}>{g.again}</button>
          <button type="button" className="ws-btn" onClick={onLeave}>{g.toFree}</button>
        </div>
      )}
    </section>
  );
}
