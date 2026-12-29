"use client";

import { useState, type ReactNode } from "react";
import { useT } from "@/components/circular-motion/explore/locale";
import { useTrend } from "@/components/spring-oscillator/ported/operation";
import { Frac, ParamSlider, Sym, fmt, sign } from "@/components/spring-oscillator/ported/parts";
import { typeset } from "@/components/spring-oscillator/ported/typeset";
import type { BankState } from "@/lib/science/bankedTurn";
import { RANGES, relationRange, relationSolve, triple, type Relation, type Setup, type Slot } from "@/models/banked-turn";
import { designSubstitution, kN, ms, topSpeed } from "./text";

export type Change = (change: Partial<Setup>) => void;
export type Holds = Record<Relation, Slot>;
type Id = "r" | "theta" | "v" | "mu" | "m" | "v0" | "a";

const INFO = {
  r: { sym: "r", q: "R", unit: "m", digits: 0, name: ["彎道半徑", "Curve radius"] },
  theta: { sym: "θ", q: "theta", unit: "°", digits: 1, name: ["傾角", "Bank angle"] },
  v: { sym: "v", q: "v", unit: "m/s", digits: 1, name: ["車速", "Speed"] },
  mu: { sym: "μs", q: "mu", unit: "", digits: 2, name: ["靜摩擦係數", "Static friction coefficient"] },
  m: { sym: "m", q: "m", unit: "kg", digits: 0, name: ["質量", "Mass"] },
  v0: { sym: "v₀", q: "v", unit: "m/s", digits: 1, name: ["理想車速", "Design speed"] },
  a: { sym: "a", q: "a", unit: "m/s²", digits: 2, name: ["向心加速度", "Centripetal acceleration"] },
} as const;
const names = (id: Id): [string, string] => [...INFO[id].name];
const unitText = (id: Id) => (INFO[id].unit === "°" ? "°" : INFO[id].unit && ` ${INFO[id].unit}`);
const show = (id: Id, x: number) => `${fmt(x, INFO[id].digits)}${unitText(id)}`;

/** A plain slider of one independent quantity. */
export function Quantity({ id, setup, onChange }: { id: "r" | "theta" | "v" | "mu" | "m"; setup: Setup; onChange: Change }) {
  const tr = useT();
  const name = tr(...names(id));
  const range = RANGES[id];
  return <ParamSlider q={INFO[id].q} name={name} label={`${name} ${INFO[id].sym}`} term={<span>{name} <var className="sx-sym">{INFO[id].sym}</var></span>} value={setup[id]} min={range.min} max={range.max} step={range.step}
    text={show(id, setup[id])} onChange={(next) => onChange({ [id]: next })} />;
}

/** tanθ = v₀²/(rg) or a = v²/r: an equation with exactly one held quantity, shared by symbol and slider. */
export function Lockable({ relation, setup, onChange, holds, setHolds }: { relation: Relation; setup: Setup; onChange: Change; holds: Holds; setHolds: (h: Holds) => void }) {
  const tr = useT();
  const at = triple(relation, setup);
  const ids: Record<Slot, Id> = relation === "design" ? { u: "r", w: "theta", y: "v0" } : { u: "r", w: "v", y: "a" };
  const held = holds[relation];
  const trend = useTrend({ u: at.u, w: at.w, y: at.y });
  const sym = (slot: Slot, text?: string) => {
    const id = ids[slot];
    return <Sym q={INFO[id].q} name={tr(...names(id))} trend={trend[slot]} held={held === slot} onHold={() => setHolds({ ...holds, [relation]: slot })}>{text ?? INFO[id].sym}</Sym>;
  };
  const slider = (slot: Slot) => {
    const id = ids[slot];
    const name = tr(...names(id));
    const locked = held === slot;
    const range = locked ? null : relationRange(relation, at, held, slot);
    const step = id === "r" ? 1 : id === "a" ? 0.01 : 0.1;
    return <ParamSlider key={id} q={INFO[id].q} name={name} label={`${name} ${INFO[id].sym}`} term={<span>{name} <var className="sx-sym">{INFO[id].sym}</var></span>} value={at[slot]} min={range?.[0] ?? at[slot]} max={range?.[1] ?? at[slot]} step={step}
      text={show(id, at[slot])} held={locked} disabled={!locked && !range} onHold={() => setHolds({ ...holds, [relation]: slot })}
      onChange={(next) => { const change = relationSolve(relation, setup, held, slot, next); if (change) onChange(change); }} />;
  };
  const n = (slot: Slot) => fmt(at[slot], INFO[ids[slot]].digits);
  const r = (slot: Slot) => Number(n(slot));
  return (
    <div className="sx-equation" role="group" aria-label={relation === "design" ? tr("理想車速", "Design speed") : tr("向心加速度", "Centripetal acceleration")}>
      {relation === "design" ? <>
        <p className="sx-formula-main">tan&#8201;{sym("w")}<i>=</i><Frac top={<>{sym("y", "v₀")}<sup>2</sup></>} bottom={<>{sym("u")}<var className="sx-sym">g</var></>} /></p>
        <p className="sx-subst" data-testid="eq-design"><b>v₀ = {typeset(ms(at.y))}</b> {designSubstitution(at.y, at.u, at.w)}</p>
      </> : <>
        <p className="sx-formula-main">{sym("y")}<i>=</i><Frac top={<>{sym("w")}<sup>2</sup></>} bottom={sym("u")} /></p>
        <p className="sx-subst" data-testid="eq-accel"><b>{show("a", at.y)}</b> {sign(at.y, r("w") ** 2 / r("u"), 2)} ({n("w")} m/s)² / ({n("u")} m)</p>
      </>}
      {(["y", "w", "u"] as const).map(slider)}
    </div>
  );
}

/** N and f: derived from the five inputs, so there is nothing to hold. */
export function Forces({ setup, state }: { setup: Setup; state: BankState }) {
  const tr = useT();
  const trend = useTrend({ N: state.normal, f: state.friction, m: setup.m, v: setup.v, r: setup.r, theta: setup.theta });
  const sym = (key: keyof typeof trend, q: string, text: string, name: string) => <Sym q={q} name={name} trend={trend[key]}>{text}</Sym>;
  const m = () => sym("m", "m", "m", tr("質量", "Mass"));
  const theta = () => sym("theta", "theta", "θ", tr("傾角", "Bank angle"));
  const a = () => <Frac top={<>{sym("v", "v", "v", tr("車速", "Speed"))}<sup>2</sup></>} bottom={sym("r", "R", "r", tr("彎道半徑", "Curve radius"))} />;
  const g = <var className="sx-sym">g</var>;
  const need = state.feasible ? "" : tr("所需", "required ");
  const positive = setup.theta === 0 ? tr("向外為正", "outward positive") : tr("沿坡向上為正", "up-slope positive");
  const line = (testId: string, label: ReactNode, value: string) => <p className="sx-subst" data-testid={testId}>{label} <b>{value}</b></p>;
  return (
    <div className="sx-equation bank-forces" role="group" aria-label={tr("受力", "Forces")}>
      <p className="sx-formula-main">{sym("N", "N", "N", tr("正向力", "Normal force"))}<i>=</i>{m()}<i>(</i>{g}&#8201;cos&#8201;{theta()}<i>+</i>{a()}sin&#8201;{theta()}<i>)</i></p>
      {line("eq-N", <>{need}{tr("正向力 N", "normal force N")}</>, kN(state.normal))}
      <p className="sx-formula-main">{sym("f", "f", "f", tr("摩擦力", "Friction"))}<i>=</i>{m()}<i>(</i>{g}&#8201;sin&#8201;{theta()}<i>−</i>{a()}cos&#8201;{theta()}<i>)</i></p>
      {line("eq-f", <>{need}{tr("摩擦力 f", "friction f")}{tr(`（${positive}）`, ` (${positive})`)}</>, kN(state.friction))}
      {line("eq-fmax", <>{tr("上限 μs·N", "limit μs·N")}</>, kN(state.frictionMax))}
      {line("eq-net", <>{need}{tr("水平合力 mv²/r", "horizontal resultant mv²/r")}</>, kN(state.resultant))}
    </div>
  );
}

export function Limits({ setup, state }: { setup: Setup; state: BankState }) {
  const tr = useT();
  return (
    <div className="sx-equation" role="group" aria-label={tr("可行速率", "Feasible speeds")}>
      <p className="sx-formula-main bank-limit">v<sub>max,min</sub><i>=</i><span className="bank-root">√</span><Frac top={<>r&#8201;g&#8201;(tan&#8201;θ ± μs)</>} bottom={<>1 ∓ μs tan&#8201;θ</>} /></p>
      <dl className="sx-now">
        <div><dt>v<sub>min</sub></dt><dd data-testid="v-min">{ms(state.vMin)}</dd></div>
        <div><dt>{tr("理想車速 v₀", "design speed v₀")}</dt><dd data-testid="v-design">{ms(state.designSpeed)}</dd></div>
        <div><dt>v<sub>max</sub></dt><dd data-testid="v-max">{topSpeed(state.vMax, tr)}</dd></div>
      </dl>
      {setup.mu === 0 && <p className="sx-muted">{tr("沒有摩擦力：只有理想車速這一個速率可行。", "No friction: the design speed is the only feasible speed.")}</p>}
    </div>
  );
}

export function useHolds() {
  return useState<Holds>({ design: "u", accel: "u" });
}
