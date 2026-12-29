"use client";

import type { ReactNode } from "react";
import { Link2, Lock, LockOpen } from "lucide-react";
import { solveMotion } from "@/models/circular-motion-explore";
import { ARC, UCM, range, solve, value, type ArcVar, type Limits, type UcmVar } from "@/models/ucm-relations";
import { Term } from "./explain";
import type { TermKey } from "./glossary";
import { useTrend, type Trend } from "./operation";
import { rateText, useAngleUnit, type AngleUnit } from "./settings";
import { deg, fmt } from "./shared";
import { typeset } from "./typeset";
import { useT } from "./locale";

export interface Motion { radius: number; omega: number; dir: 1 | -1 }
export type Kind = "v" | "a" | "period";
/** The quantities each relation involves; only those of `v` and `a` can be held (two degrees of freedom). */
export const LOCKABLE: Record<Kind, UcmVar[]> = { v: ["R", "v", "w"], a: ["R", "v", "w", "a"], period: [] };
/** The stored choice if this relation shows it, else the radius. */
export const heldIn = (kind: Kind, held: UcmVar): UcmVar => (LOCKABLE[kind].includes(held) ? held : "R");

const INFO: Record<UcmVar, { sym: string; name: [string, string]; unit: string; term: TermKey; step: number }> = {
  R: { sym: "R", name: ["半徑", "Radius"], unit: "m", term: "R", step: 0.01 },
  v: { sym: "v", name: ["切線速率", "Tangential speed"], unit: "m/s", term: "v", step: 0.01 },
  w: { sym: "ω", name: ["角速度", "Angular velocity"], unit: "rad/s", term: "omega", step: 0.01 },
  a: { sym: "a", name: ["向心加速度", "Centripetal acceleration"], unit: "m/s²", term: "a", step: 0.01 },
  T: { sym: "T", name: ["週期", "Period"], unit: "s", term: "T", step: 0.01 },
  f: { sym: "f", name: ["頻率", "Frequency"], unit: "Hz", term: "f", step: 0.001 },
};
const Q_OF = (v: UcmVar | ArcVar) => (v === "f" ? "T" : v === "th" ? "theta" : v);

/** A symbol in a formula: its colour is its quantity, a neutral disc says it is held, an arrow behind it says which
 *  way the current operation has moved it. None of these change its size. */
export function Sym({ q, children, held, trend, onHold, name }: { q: string; children: string; held?: boolean; trend: Trend; onHold?: () => void; name: string }) {
  const tr = useT();
  const inner = (
    <>
      {trend !== 0 && (
        <svg className="ex-trend" data-testid={`trend-${q}`} data-dir={trend > 0 ? "up" : "down"} viewBox="0 0 20 28" preserveAspectRatio="none" aria-hidden>
          <path d={trend > 0 ? "M10 1 L19 12 H13.5 V27 H6.5 V12 H1 Z" : "M10 27 L1 16 H6.5 V1 H13.5 V16 H19 Z"} />
        </svg>
      )}
      <span>{typeset(<span>{children}</span>)}</span>
    </>
  );
  const props = { className: `ex-q q-${q}`, "data-q": q, "data-held": held || undefined };
  return onHold
    ? <button type="button" {...props} aria-pressed={Boolean(held)} aria-label={`${tr("固定", "Hold ")}${name} ${children}`} onClick={onHold}>{inner}</button>
    : <span {...props}>{inner}</span>;
}

/** Writes "=" only when the rounded numbers on screen really satisfy it. */
export const sign = (shown: number, fromShown: number) => (Math.abs(Number(fmt(fromShown)) - Number(fmt(shown))) < 1e-9 ? "=" : "≈");
const Frac = ({ top, bottom }: { top: ReactNode; bottom: ReactNode }) => <span className="ex-frac"><span>{top}</span><span>{bottom}</span></span>;

/** A relation of uniform circular motion as something to read and to hold: formula on one line, numbers on the next. */
export function MotionEquation({ kind, motion, held, setHeld, label, testId = "eq" }: { kind: Kind; motion: Motion; held: UcmVar; setHeld?: (v: UcmVar) => void; label?: string; testId?: string }) {
  const tr = useT();
  const unit = useAngleUnit();
  const R = motion.radius;
  const w = Math.abs(motion.omega);
  const at = { x: R, y: w };
  const [v, a, T, f] = (["v", "a", "T", "f"] as const).map((k) => value(UCM, k, at));
  const trend = useTrend({ R, w, v, a, T: Number.isFinite(T) ? T : 1e9, f });
  const active = heldIn(kind, held);
  const sym = (q: UcmVar, text = INFO[q].sym) => (
    <Sym q={Q_OF(q)} name={tr(...INFO[q].name)} trend={trend[q]} held={Boolean(setHeld) && LOCKABLE[kind].includes(q) && q === active} onHold={setHeld && LOCKABLE[kind].includes(q) ? () => setHeld(q) : undefined}>{text}</Sym>
  );
  const rf = Number(fmt(R));
  const wf = Number(fmt(w));
  const note = unit === "deg" && <small className="ex-unit ex-eq-note">{tr("代入式的 ω 用 rad/s；", "The substitution takes ω in rad/s: ")}{fmt(w)} rad/s = {rateText(w, unit)}</small>;
  return (
    <div className="ex-equation" role="group" aria-label={label ?? (kind === "v" ? tr("切線速率與半徑、角速度", "Tangential speed, radius and angular velocity") : kind === "a" ? tr("向心加速度", "Centripetal acceleration") : tr("週期與頻率", "Period and frequency"))}>
      {label && <p className="ex-eq-who">{label}</p>}
      {kind === "v" && <>
        <p className="ex-formula-main">{sym("v")}<i>=</i>{sym("R")}<i className="bar">|</i>{sym("w")}<i className="bar">|</i></p>
        <p className="ex-subst" data-testid={testId}><b>{typeset(`${fmt(v)} m/s`)}</b> {sign(v, rf * wf)} {typeset(`${fmt(R)} m × ${fmt(w)} rad/s`)}</p>
        {note}
      </>}
      {kind === "a" && <>
        <p className="ex-formula-main">{sym("a")}<i>=</i><Frac top={<>{sym("v")}<sup>2</sup></>} bottom={sym("R")} /><i>=</i>{sym("R")}{sym("w")}<sup>2</sup></p>
        <p className="ex-subst" data-testid={testId}><b>{typeset(`${fmt(a)} m/s²`)}</b> {sign(a, rf * wf * wf)} {typeset(`${fmt(R)} m × (${fmt(w)} rad/s)²`)}</p>
        {note}
      </>}
      {kind === "period" && <>
        <p className="ex-formula-main">{sym("T")}<i>=</i><Frac top={unit === "rad" ? typeset("2π") : "360°"} bottom={<><i className="bar">|</i>{sym("w")}<i className="bar">|</i></>} /></p>
        <p className="ex-formula-main">{sym("f")}<i>=</i><Frac top="1" bottom={sym("T")} /></p>
        <p className="ex-subst" data-testid={testId}>{w === 0
          ? <b>{tr("靜止：沒有週期，f = 0 Hz", "At rest: no period, f = 0 Hz")}</b>
          : <><b>{typeset(`${fmt(T)} s`)}</b> ≈ {typeset(unit === "rad" ? `2π / ${fmt(w)} rad/s` : `360° / ${rateText(w, unit)}`)}{tr("　", "   ")}<b>{typeset(`${fmt(f, 3)} Hz`)}</b></>}</p>
      </>}
    </div>
  );
}

/** Limits worked out from a held quantity rarely fall on a step; the step grid must still start from zero. */
const snapTo = (x: number, step: number, round: (n: number) => number) => Number((round(x / step + (round === Math.floor ? 1e-9 : -1e-9)) * step).toFixed(3));

/** Slider with an optional hold. Held: it cannot be dragged, and its value stays while the others change. */
export function ParamSlider({ q, label, term, value: now, min, max, step, text, held, linked, disabled, onHold, onChange, name }: {
  q: string; label: string; term?: TermKey; value: number; min: number; max: number; step: number; text: string; name: string;
  held?: boolean; linked?: boolean; disabled?: boolean; onHold?: () => void; onChange: (v: number) => void;
}) {
  const tr = useT();
  return (
    <div className="ex-param" data-q={q}>
      <div className="ex-param-head">
        <span>{term ? <Term k={term}>{typeset(<span>{label}</span>)}</Term> : typeset(<span>{label}</span>)}</span>
        <b>{typeset(text)}</b>
        {onHold
          ? <button type="button" className="ex-lock" aria-pressed={Boolean(held)} aria-label={held ? tr(`已固定${name}`, `${name} is held`) : tr(`固定${name}`, `Hold ${name}`)} title={held ? tr(`${name}固定中`, `${name} is held`) : tr(`固定${name}`, `Hold ${name}`)} onClick={onHold}>{held ? <Lock size={18} aria-hidden /> : <LockOpen size={18} aria-hidden />}</button>
          : linked ? <span className="ex-lock is-linked" role="img" aria-label={tr(`甲乙共用同一${name}`, `A and B share one ${name}`)} title={tr(`甲乙共用同一${name}`, `A and B share one ${name}`)}><Link2 size={18} aria-hidden /></span> : null}
      </div>
      <input type="range" data-param className={`q-${q}`} min={snapTo(min, step, Math.floor)} max={snapTo(max, step, Math.ceil)} step={step} value={now} disabled={held || disabled} aria-label={label} aria-valuetext={text} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

const PERIOD_MAX = 30;
/** Sliders for any of the quantities of one motion. Each one's range is what the held quantity and the limits allow. */
export function MotionSliders({ motion, vars, held, setHeld, linked, limits, onSet, prefix = "" }: {
  motion: Motion; vars: UcmVar[]; held: UcmVar; setHeld?: (v: UcmVar) => void; linked?: UcmVar; limits: Limits; onSet: (q: UcmVar, value: number) => void; prefix?: string;
}) {
  const unit = useAngleUnit();
  const at = { x: motion.radius, y: Math.abs(motion.omega) };
  const tr = useT();
  return (
    <>
      {vars.map((q) => {
        const info = INFO[q];
        const signed = q === "w";
        const locked = Boolean(setHeld) && q === held;
        // What this slider would be holding if it moved: a locked quantity cannot be its own anchor.
        const anchor: UcmVar = held === q || range(UCM, limits, at, held, q) === null ? (q === "R" ? "w" : "R") : held;
        const bounds = range(UCM, limits, at, anchor, q);
        const current = signed ? motion.omega : value(UCM, q, at);
        const [lo, hi] = bounds ?? [current, current];
        const top = q === "T" ? Math.min(PERIOD_MAX, hi) : hi;
        const [min, max] = signed ? [-top, top] : [lo, top];
        // The held quantity may make another one unreachable (ω held fixes T and f).
        const dependent = !locked && held !== q && range(UCM, limits, at, held, q) === null && Boolean(setHeld);
        return (
          <ParamSlider key={q} q={Q_OF(q)} name={`${prefix}${tr(...info.name)}`} term={info.term}
            label={`${prefix}${tr(...info.name)} ${info.sym}${signed ? tr("（正為逆時針）", " (counter-clockwise +)") : ""}`}
            value={Number.isFinite(current) ? current : max} min={min} max={max} step={info.step}
            text={textOf(q, current, unit, tr("—（靜止）", "— (at rest)"))} held={locked} linked={linked === q} disabled={dependent || bounds === null}
            onHold={setHeld ? () => setHeld(q) : undefined} onChange={(next) => onSet(q, next)} />
        );
      })}
    </>
  );
}

const textOf = (q: UcmVar, x: number, unit: AngleUnit, atRest: string) =>
  !Number.isFinite(x) ? atRest : q === "w" ? rateText(x, unit) : `${fmt(x, q === "f" ? 3 : 2)} ${INFO[q].unit}`;

/** A motion changed by one quantity with another held, for views that keep their own radius and ω. */
export const applyTo = (motion: Motion, q: UcmVar, target: number, held: UcmVar, limits: Limits): Motion =>
  solveMotion(motion, q, target, held === q || range(UCM, limits, { x: motion.radius, y: Math.abs(motion.omega) }, held, q) === null ? (q === "R" ? "w" : "R") : held, limits);

/* ── arc length: s = R|Δθ| ── */
export function ArcEquation({ radius, dtheta, held, setHeld, limits, onChange }: {
  radius: number; dtheta: number; held: ArcVar; setHeld: (v: ArcVar) => void; limits: Limits; onChange: (radius: number, dtheta: number) => void;
}) {
  const tr = useT();
  const unit = useAngleUnit();
  const size = Math.abs(dtheta);
  const s = radius * size;
  const at = { x: radius, y: size };
  const trend = useTrend({ R: radius, th: size, s });
  const names = { s: tr("弧長", "Arc length"), R: tr("半徑", "Radius"), th: tr("角位移量值", "Size of angular displacement") };
  const sym = (q: ArcVar, text: string) => <Sym q={Q_OF(q)} name={names[q]} trend={trend[q]} held={held === q} onHold={() => setHeld(q)}>{text}</Sym>;
  const set = (q: ArcVar, target: number) => {
    const next = setArc(radius, dtheta, held, q, target, limits);
    if (next) onChange(...next);
  };
  const slider = (q: ArcVar, label: string, term: TermKey, text: string) => {
    const anchor: ArcVar = held === q ? (q === "R" ? "th" : "R") : held;
    const [lo, hi] = range(ARC, limits, at, anchor, q) ?? [0, 0];
    return <ParamSlider q={Q_OF(q)} name={names[q]} term={term} label={label} value={q === "th" ? dtheta : q === "R" ? radius : s} min={q === "th" ? -hi : lo} max={hi} step={0.01} text={text} held={held === q} onHold={() => setHeld(q)} onChange={(v) => set(q, v)} />;
  };
  return (
    <div className="ex-equation" role="group" aria-label={tr("弧長與角位移", "Arc length and angular displacement")}>
      <p className="ex-formula-main">{sym("s", "s")}<i>=</i>{sym("R", "R")}<i className="bar">|</i>{sym("th", "Δθ")}<i className="bar">|</i></p>
      <p className="ex-subst" data-testid="arc-eq"><b>{typeset(`${fmt(s)} m`)}</b> {sign(s, Number(fmt(radius)) * Number(fmt(size)))} {typeset(`${fmt(radius)} m × ${fmt(size)} rad`)}</p>
      {slider("R", tr("半徑 R", "Radius R"), "R", `${fmt(radius)} m`)}
      {slider("th", tr("角位移 Δθ（正為逆時針）", "Angular displacement Δθ (counter-clockwise +)"), "dtheta", unit === "rad" ? `${fmt(dtheta)} rad` : `${fmt(deg(dtheta), 0)}°`)}
      {slider("s", tr("弧長 s", "Arc length s"), "s", `${fmt(s)} m`)}
    </div>
  );
}

/** The new [R, Δθ] after setting one of s, R, Δθ with another held; Δθ keeps its sign unless set through itself. */
export function setArc(radius: number, dtheta: number, held: ArcVar, q: ArcVar, target: number, limits: Limits): [number, number] | null {
  const anchor: ArcVar = held !== q ? held : q === "R" ? "th" : "R";
  const next = solve(ARC, limits, { x: radius, y: Math.abs(dtheta) }, anchor, q, q === "th" ? Math.abs(target) : target);
  if (!next) return null;
  const dir = q === "th" && target !== 0 ? Math.sign(target) : dtheta < 0 ? -1 : 1;
  return [next.x, dir * next.y];
}
