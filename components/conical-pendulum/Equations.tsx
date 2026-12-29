"use client";

import { useState, type ReactNode } from "react";
import { GRAVITY, solveConical, type Setup } from "@/lib/science/conicalPendulum";
import { DEFAULT_HELD, RELATIONS, lengthHeld, rangeOf, solveFor, type Relation, type Var } from "@/models/conical-relations";
import { useT } from "@/components/circular-motion/explore/locale";
import { Term } from "@/components/periodic/explain";
import { useTrend } from "@/components/spring-oscillator/ported/operation";
import { Frac, ParamSlider, Sym, fmt, sign } from "@/components/spring-oscillator/ported/parts";
import { DEG, INFO, numbers, show, type Q } from "./quantities";
import { S } from "./Symbol";

export const RELATION_IDS = Object.keys(RELATIONS) as Relation[];
export const relationName = (r: Relation, tr: <T>(zh: T, en: T) => T) => ({
  rate: tr("角速度", "Angular speed"), period: tr("週期", "Period"), radius: tr("半徑", "Radius"), tension: tr("力的分量", "Forces"),
})[r];

/** A radical that grows with what it covers. */
export const Root = ({ children }: { children: ReactNode }) => (
  <span className="sx-root" role="group" aria-label="√">
    <svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden><path d="M0.5 62 L3 56 L6 98 L10 0.5" vectorEffect="non-scaling-stroke" /></svg>
    <span>{children}</span>
  </span>
);

const toModel = (v: Var, x: number) => (v === "theta" ? x * DEG : x);
const toScreen = (v: Var, x: number) => (v === "theta" ? x / DEG : x);

/** One quantity on its slider, with the other quantity of the relation held. */
export function QuantitySlider({ id, setup, held, onSetup, lockable, onHold, locked }: {
  id: Var; setup: Setup; held: Var; onSetup: (s: Setup) => void; lockable?: boolean; onHold?: () => void; locked?: boolean;
}) {
  const tr = useT();
  const info = INFO[id as Q];
  const value = numbers(solveConical(setup))[id as Q];
  const name = tr(...info.name);
  const raw = locked ? null : rangeOf(setup, held, id);
  // A hanging bob has no period; its thumb waits at the long-period end, which is where the cone closes.
  const shown = value ?? (id === "T" && raw ? toScreen(id, raw[1]) : 0);
  const [lo, hi] = raw ? [toScreen(id, raw[0]), toScreen(id, raw[1])] : [shown, shown];
  return <ParamSlider q={info.q} name={name} label={`${name} ${info.sym}${info.sub ? `_${info.sub}` : ""}`}
    term={<span><Term k={info.term}>{name}</Term> <S id={id as Q} /></span>}
    value={shown} min={lo} max={hi} step={info.step} text={show(id as Q, value)} held={locked} disabled={!locked && (raw === null || hi - lo < 1e-9)}
    onHold={lockable ? onHold : undefined} onChange={(x) => onSetup(solveFor(setup, held, id, toModel(id, x)))} />;
}

/** A relation of the model to read and to hold, with the sliders of its quantities. One held quantity, shared by
 *  the symbol in the formula and the lock beside the slider. */
export default function Equation({ relation, setup, onSetup }: { relation: Relation; setup: Setup; onSetup: (s: Setup) => void }) {
  const tr = useT();
  const [heldBy, setHeld] = useState<Record<Relation, Var>>(DEFAULT_HELD);
  const held = heldBy[relation];
  const vars = RELATIONS[relation] as readonly Var[];
  const s = solveConical(setup);
  const n = numbers(s);
  const trend = useTrend({ L: s.length, theta: s.theta, m: s.mass, w: s.omega ?? 0, T: s.period ?? 0, R: s.radius, FT: s.tension });
  const hold = (id: Var) => setHeld((h) => ({ ...h, [relation]: id }));
  const hanging = s.kind === "hanging";

  const sym = (id: Var, sub?: string) => {
    const info = INFO[id as Q];
    return <><Sym q={info.q} name={tr(...info.name)} trend={trend[id]} held={held === id} onHold={() => hold(id)}>{info.sym}</Sym>{sub && <sub>{sub}</sub>}</>;
  };
  const f = (id: Q) => fmt(n[id] ?? 0, INFO[id].digits);
  const r = (id: Q) => Number(f(id));
  // The printed g is the one computed with, so that every "=" line can be checked by hand.
  const G = GRAVITY, g = `${GRAVITY} m/s²`;
  const subst = (id: Q, rounded: number, text: string) => (
    <p className="sx-subst" data-testid={`eq-${id}`}><b>{show(id, n[id])}</b> {n[id] === null ? "" : <>{sign(n[id]!, rounded, INFO[id].digits)} {text}</>}</p>
  );
  const cos = Math.cos(r("theta") * DEG);

  return (
    <div className="sx-equation" role="group" aria-label={relationName(relation, tr)}>
      {relation === "rate" && <>
        <p className="sx-formula-main">{sym("w")}<sup>2</sup><i>=</i><Frac top={<var>g</var>} bottom={<>{sym("L")}cos {sym("theta")}</>} /></p>
        {hanging
          ? <p className="sx-subst" data-testid="eq-w"><b>{show("w", n.w)}</b></p>
          : subst("w", Math.sqrt(G / (r("L") * cos)), `√(${g} ÷ (${f("L")} m × cos ${f("theta")}°))`)}
      </>}
      {relation === "period" && <>
        <p className="sx-formula-main">{sym("T")}<i>=</i>2π<Root><Frac top={<>{sym("L")}cos {sym("theta")}</>} bottom={<var>g</var>} /></Root></p>
        {subst("T", 2 * Math.PI * Math.sqrt((r("L") * cos) / G), `2π √(${f("L")} m × cos ${f("theta")}° ÷ ${g})`)}
      </>}
      {relation === "radius" && <>
        <p className="sx-formula-main">{sym("R")}<i>=</i>{sym("L")}sin {sym("theta")}</p>
        {subst("R", r("L") * Math.sin(r("theta") * DEG), `${f("L")} m × sin ${f("theta")}°`)}
      </>}
      {relation === "tension" && <>
        <p className="sx-formula-main">{sym("FT", "T")}<span>cos</span>{sym("theta")}<i>=</i>{sym("m")}<var>g</var></p>
        <p className="sx-formula-main"><S id="FT" /><span>sin</span><S id="theta" /><i>=</i><S id="m" /><var className="q q-w" data-q="w">ω</var><sup>2</sup><S id="R" /></p>
        {subst("FT", (r("m") * G) / cos, `${f("m")} kg × ${g} ÷ cos ${f("theta")}°`)}
      </>}

      {vars.map((id) => <QuantitySlider key={id} id={id} setup={setup} held={held} onSetup={onSetup} lockable locked={held === id} onHold={() => hold(id)} />)}
      {relation !== "tension"
        ? <QuantitySlider id="m" setup={setup} held="L" onSetup={onSetup} />
        : <QuantitySlider id="L" setup={setup} held={lengthHeld(setup)} onSetup={onSetup} />}
      <p className="sx-muted" data-testid="consequence">
        {relation === "tension"
          ? tr(`固定 ${INFO[held as Q].sym}${INFO[held as Q].sub ?? ""}；改 L 時保持 ${lengthHeld(setup) === "w" ? "ω" : "θ"}。`, `${INFO[held as Q].sym}${INFO[held as Q].sub ?? ""} is held; a change of L keeps ${lengthHeld(setup) === "w" ? "ω" : "θ"}.`)
          : tr(`固定 ${INFO[held as Q].sym}；改 m 只改變力，不改變運動。`, `${INFO[held as Q].sym} is held; m changes the forces, never the motion.`)}
      </p>
    </div>
  );
}
