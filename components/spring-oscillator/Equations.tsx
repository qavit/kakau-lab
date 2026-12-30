"use client";

import { useState, type ReactNode } from "react";
import { MASS, STIFFNESS } from "@/lib/science/springOscillator";
import {
  ACCEL, ENERGY, ENERGY_BOX, FORCE, FORCE_BOX, VMAX, omegaBox, productRange, productSolve, productValue, systemRange, systemSolve,
  type Pair, type Product, type ProductBox, type Slot, type SystemVar,
} from "@/models/spring-relations";
import { Term } from "./ported/explain";
import { useT, type Pick } from "@/components/circular-motion/explore/locale";
import { useTrend } from "./ported/operation";
import { Frac, ParamSlider, Sym, fmt, sign } from "./ported/parts";
import { typeset } from "./ported/typeset";
import type { TermId } from "./glossary";

export const RELATIONS = ["force", "system", "accel", "vmax", "energy"] as const;
export type Relation = (typeof RELATIONS)[number];
export const relationName = (r: Relation, tr: Pick) => ({
  force: tr("彈力", "Force"), system: tr("週期與頻率", "Period"), accel: tr("加速度", "Acceleration"), vmax: tr("最大速率", "Top speed"), energy: tr("總能量", "Energy"),
})[r];

/** What an equation reads and may rewrite. x is the displacement at this instant; A belongs to the motion. */
export interface Quantities { m: number; k: number; x: number; A: number }
export type Change = Partial<Quantities>;

type Id = "m" | "k" | "w" | "T" | "f" | "x" | "A" | "F" | "a" | "vmax" | "E";
const INFO: Record<Id, { sym: string; name: [string, string]; unit: string; step: number; digits: number; term?: TermId; q: string }> = {
  m: { sym: "m", name: ["質量", "Mass"], unit: "kg", step: 0.01, digits: 2, q: "m" },
  k: { sym: "k", name: ["彈力常數", "Spring constant"], unit: "N/m", step: 0.1, digits: 1, term: "springConstant", q: "k" },
  w: { sym: "ω", name: ["角頻率", "Angular frequency"], unit: "rad/s", step: 0.01, digits: 2, term: "angularFrequency", q: "w" },
  T: { sym: "T", name: ["週期", "Period"], unit: "s", step: 0.001, digits: 3, term: "period", q: "T" },
  f: { sym: "f", name: ["頻率", "Frequency"], unit: "Hz", step: 0.001, digits: 3, term: "frequency", q: "T" },
  x: { sym: "x", name: ["位移", "Displacement"], unit: "m", step: 0.001, digits: 3, term: "displacement", q: "x" },
  A: { sym: "A", name: ["振幅", "Amplitude"], unit: "m", step: 0.001, digits: 3, term: "amplitude", q: "A" },
  F: { sym: "F", name: ["彈力", "Restoring force"], unit: "N", step: 0.01, digits: 2, term: "force", q: "F" },
  a: { sym: "a", name: ["加速度", "Acceleration"], unit: "m/s²", step: 0.01, digits: 2, term: "acceleration", q: "a" },
  vmax: { sym: "vmax", name: ["最大速率", "Maximum speed"], unit: "m/s", step: 0.001, digits: 3, term: "velocity", q: "v" },
  E: { sym: "E", name: ["總能量", "Total energy"], unit: "J", step: 0.001, digits: 3, q: "E" },
};

/** The three-quantity relations: which quantity sits in which slot of the solver. */
const PRODUCTS = {
  force: { rel: FORCE, ids: { u: "k", w: "x", y: "F" }, held: "u" },
  accel: { rel: ACCEL, ids: { u: "w", w: "x", y: "a" }, held: "u" },
  vmax: { rel: VMAX, ids: { u: "w", w: "A", y: "vmax" }, held: "u" },
  energy: { rel: ENERGY, ids: { u: "k", w: "A", y: "E" }, held: "u" },
} satisfies Record<Exclude<Relation, "system">, { rel: Product; ids: Record<Slot, Id>; held: Slot }>;

const boxOf = (r: Exclude<Relation, "system">, m: number): ProductBox =>
  r === "force" ? FORCE_BOX : r === "energy" ? ENERGY_BOX : omegaBox(m, (r === "accel" ? FORCE_BOX : ENERGY_BOX).w);
const pairOf = (r: Exclude<Relation, "system">, q: Quantities): Pair => ({
  u: r === "force" || r === "energy" ? q.k : Math.sqrt(q.k / q.m),
  w: r === "force" || r === "accel" ? q.x : q.A,
});

/** A radical that grows with what it covers; a font's √ does not. */
const Root = ({ children }: { children: ReactNode }) => (
  <span className="sx-root" role="group" aria-label="√">
    <svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden><path d="M0.5 62 L3 56 L6 98 L10 0.5" vectorEffect="non-scaling-stroke" /></svg>
    <span>{children}</span>
  </span>
);

/** A relation to read and to hold, with the sliders of its quantities. One held quantity, shared by both. */
export default function Equation({ relation, value, onChange, note }: { relation: Relation; value: Quantities; onChange: (change: Change) => void; note?: string }) {
  const tr = useT();
  const [heldSlot, setHeldSlot] = useState<Record<Exclude<Relation, "system">, Slot>>({ force: "u", accel: "u", vmax: "u", energy: "u" });
  const [heldSys, setHeldSys] = useState<SystemVar>("m");
  const { m, k, x, A } = value;
  const w = Math.sqrt(k / m);
  const now: Record<Id, number> = {
    m, k, w, T: (2 * Math.PI) / w, f: w / (2 * Math.PI), x, A,
    F: productValue(FORCE, { u: k, w: x }), a: productValue(ACCEL, { u: w, w: x }), vmax: w * A, E: 0.5 * k * A * A,
  };
  const trend = useTrend(now);
  const show = (id: Id) => `${fmt(now[id], INFO[id].digits)} ${INFO[id].unit}`;
  const name = (id: Id) => tr(...INFO[id].name);

  const heldId: Id = relation === "system" ? heldSys : PRODUCTS[relation].ids[heldSlot[relation]];
  const slotOf = (id: Id) => (relation === "system" ? undefined : (Object.entries(PRODUCTS[relation].ids).find(([, v]) => v === id)?.[0] as Slot | undefined));
  const hold = (id: Id) => {
    if (relation === "system") setHeldSys(id as SystemVar);
    else { const slot = slotOf(id); if (slot) setHeldSlot((h) => ({ ...h, [relation]: slot })); }
  };

  const range = (id: Id): [number, number] | null => {
    if (relation === "system") return systemRange({ m, k }, heldSys, id as SystemVar);
    const slot = slotOf(id);
    return slot ? productRange(PRODUCTS[relation].rel, boxOf(relation, m), pairOf(relation, value), heldSlot[relation], slot) : null;
  };
  const set = (id: Id, target: number) => {
    if (relation === "system") {
      const next = systemSolve({ m, k }, heldSys, id as SystemVar, target);
      if (next) onChange(next);
      return;
    }
    const slot = slotOf(id);
    if (!slot) return;
    const at = pairOf(relation, value);
    const next = productSolve(PRODUCTS[relation].rel, boxOf(relation, m), at, heldSlot[relation], slot, target);
    if (!next) return;
    const change: Change = {};
    if (next.u !== at.u) change.k = relation === "force" || relation === "energy" ? next.u : m * next.u * next.u;
    if (next.w !== at.w) change[relation === "force" || relation === "accel" ? "x" : "A"] = next.w;
    onChange(change);
  };

  const sym = (id: Id, text = INFO[id].sym) => (
    <Sym q={INFO[id].q} name={name(id)} trend={trend[id]} held={heldId === id} onHold={() => hold(id)}>{text}</Sym>
  );
  const slider = (id: Id) => {
    const info = INFO[id];
    const locked = heldId === id;
    const bounds = locked ? null : range(id);
    const [lo, hi] = bounds ?? [now[id], now[id]];
    return <ParamSlider key={id} q={info.q} name={name(id)} label={`${name(id)} ${info.sym}`}
      term={info.term && <Term k={info.term}>{typeset(<span>{name(id)} {info.sym}</span>)}</Term>}
      value={now[id]} min={lo} max={hi} step={info.step} text={show(id)} held={locked} disabled={!locked && bounds === null}
      onHold={() => hold(id)} onChange={(next) => set(id, next)} />;
  };
  /** m and k never hide behind an equation that lacks them. */
  const slot = relation === "system" ? undefined : heldSlot[relation];
  const heldOmega = heldId === "w";
  /** A held ω stays: m then carries k with it, within what k can be. A held a or vmax cannot survive a new ω. */
  const massBounds: [number, number] = heldOmega
    ? [Math.max(MASS.min, STIFFNESS.min / (w * w)), Math.min(MASS.max, STIFFNESS.max / (w * w))]
    : [MASS.min, MASS.max];
  const massBlocked = (relation === "accel" || relation === "vmax") && slot === "y";
  const plain = (id: "m") => (
    <ParamSlider key={id} q={id} name={name(id)} label={`${name(id)} ${id}`} value={now[id]} min={massBounds[0]} max={massBounds[1]}
      step={INFO[id].step} text={show(id)} disabled={massBlocked}
      onChange={(next) => onChange(heldOmega ? { m: next, k: next * w * w } : { m: next })} />
  );
  /** What holding this quantity forces the others to do, said where the hold is. */
  const consequence = relation === "system" ? null
    : slot === "y" && (relation === "force" || relation === "accel") ? tr(`固定 ${INFO[heldId].sym} 時改其他量，x 必須跟著改：滑塊改放到新位置、由靜止起算，A 也隨之改變。`, `With ${INFO[heldId].sym} held, a change elsewhere must move x: the block is placed anew at rest, and A changes with it.`)
    : slot === "y" ? tr(`固定 ${INFO[heldId].sym} 時改其他量，A 或另一個參數必須跟著改：是重新配置，不是運動過程。`, `With ${INFO[heldId].sym} held, a change elsewhere must change A or a parameter: a reconfiguration, not motion.`)
    : null;

  const n = (id: Id) => fmt(now[id], INFO[id].digits);
  const r = (id: Id) => Number(n(id));
  const subst = (id: Id, rounded: number, text: string) => (
    <p className="sx-subst" data-testid={`eq-${id}`}><b>{typeset(show(id))}</b> {sign(now[id], rounded, INFO[id].digits)} {typeset(text)}</p>
  );
  return (
    <div className="sx-equation" role="group" aria-label={relationName(relation, tr)}>
      {relation === "force" && <>
        <p className="sx-formula-main">{sym("F")}<i>=</i><i>−</i>{sym("k")}{sym("x")}</p>
        {subst("F", -r("k") * r("x"), `−(${n("k")} N/m) × (${n("x")} m)`)}
      </>}
      {relation === "system" && <>
        <p className="sx-formula-main">{sym("T")}<i>=</i>2π<Root><Frac top={sym("m")} bottom={sym("k")} /></Root></p>
        <p className="sx-formula-main">{sym("w")}<i>=</i><Root><Frac top={sym("k")} bottom={sym("m")} /></Root></p>
        <p className="sx-formula-main">{sym("f")}<i>=</i><Frac top="1" bottom={sym("T")} /></p>
        <p className="sx-subst" data-testid="eq-T"><b>{typeset(show("T"))}</b> ≈ {typeset(`2π √(${n("m")} kg / ${n("k")} N/m)`)}　{typeset(`ω = ${show("w")}`)}　{typeset(`f = ${show("f")}`)}</p>
      </>}
      {relation === "accel" && <>
        <p className="sx-formula-main">{sym("a")}<i>=</i><i>−</i>{sym("w")}<sup>2</sup>{sym("x")}</p>
        {subst("a", -(r("w") ** 2) * r("x"), `−(${n("w")} rad/s)² × (${n("x")} m)`)}
      </>}
      {relation === "vmax" && <>
        <p className="sx-formula-main">{sym("vmax", "v")}<sub>max</sub><i>=</i>{sym("w")}{sym("A")}</p>
        {subst("vmax", r("w") * r("A"), `${n("w")} rad/s × ${n("A")} m`)}
      </>}
      {relation === "energy" && <>
        <p className="sx-formula-main">{sym("E")}<i>=</i><Frac top="1" bottom="2" />{sym("k")}{sym("A")}<sup>2</sup></p>
        {subst("E", 0.5 * r("k") * r("A") ** 2, `½ × ${n("k")} N/m × (${n("A")} m)²`)}
      </>}
      {relation === "system" && (["m", "k", "w", "T", "f"] as const).map(slider)}
      {relation !== "system" && Object.values(PRODUCTS[relation].ids).reverse().map((id) => slider(id))}
      {(relation === "accel" || relation === "vmax") && <>{plain("m")}<p className="sx-muted">{heldOmega ? tr("固定 ω 時改 m，k 會一起改（k = mω²）。", "With ω held, k changes with m (k = mω²).") : massBlocked ? tr("解除固定後才能改 m。", "Release the hold to change m.") : tr("改 ω 是在固定 m 下改變 k。", "ω is changed through k, with m fixed.")}</p></>}
      {relation === "energy" && plain("m")}
      {consequence && <p className="sx-muted" data-testid="consequence">{consequence}</p>}
      {note && <p className="sx-muted">{note}</p>}
    </div>
  );
}
