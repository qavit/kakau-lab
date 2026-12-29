"use client";

import { useState } from "react";
import { useT } from "@/components/circular-motion/explore/locale";
import { useTrend } from "@/components/spring-oscillator/ported/operation";
import { Frac, ParamSlider, Sym, fmt, sign } from "@/components/spring-oscillator/ported/parts";
import { typeset } from "@/components/spring-oscillator/ported/typeset";
import { DISK } from "@/lib/science/rotatingDisk";
import { centripetalRange, criticalRange, criticalW, solveCentripetal, solveCritical, type Bounds, type Centripetal, type Critical } from "@/models/rotating-disk-relations";

export type Change = Partial<{ w: number; r: number; mu: number }>;
export const Root = ({ children }: { children: React.ReactNode }) => (
  <span className="sx-root" role="group" aria-label="√">
    <svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden><path d="M0.5 62 L3 56 L6 98 L10 0.5" vectorEffect="non-scaling-stroke" /></svg>
    <span>{children}</span>
  </span>
);

interface Info { sym: string; q: string; name: string; unit: string; step: number; digits: number }

function Slider({ info, value, range, held, locked, onHold, onChange }: { info: Info; value: number; range: Bounds | null; held: boolean; locked?: boolean; onHold: () => void; onChange: (v: number) => void }) {
  const [lo, hi] = range ?? [value, value];
  return <ParamSlider q={info.q} name={info.name} label={`${info.name} ${info.sym}`} value={value} min={lo} max={hi} step={info.step}
    text={`${fmt(value, info.digits)} ${info.unit}`} held={held} disabled={locked || (!held && range === null)} onHold={onHold} onChange={onChange} />;
}

/** a = ω²r. ω is the magnitude of the target speed; its sign (the sense of rotation) is kept by the caller. */
export function CentripetalEquation({ w, r, lockR, onChange }: { w: number; r: number; lockR: boolean; onChange: (c: Change) => void }) {
  const tr = useT();
  const [chosen, setHeld] = useState<keyof Centripetal>("r");
  const held = lockR ? "r" : chosen; // a puck that is sliding or gone is not moved by an equation
  const now: Centripetal = { w, r, a: w * w * r };
  const trend = useTrend({ ...now });
  const info: Record<keyof Centripetal, Info> = {
    a: { sym: "a", q: "a", name: tr("穩定轉動的向心加速度", "Steady centripetal acceleration"), unit: "m/s²", step: 0.01, digits: 2 },
    w: { sym: "ω", q: "w", name: tr("目標／穩定角速度", "Target (steady) angular velocity"), unit: "rad/s", step: 0.01, digits: 2 },
    r: { sym: "r", q: "R", name: tr("離轉軸距離", "Distance from axle"), unit: "m", step: 0.005, digits: 3 },
  };
  const sym = (id: keyof Centripetal) => <Sym q={info[id].q} name={info[id].name} trend={trend[id]} held={held === id} onHold={() => setHeld(id)}>{info[id].sym}</Sym>;
  const set = (id: keyof Centripetal, v: number) => {
    const next = solveCentripetal(now, held, id, v);
    if (next) onChange({ ...(next.w !== now.w ? { w: next.w } : {}), ...(next.r !== now.r ? { r: next.r } : {}) });
  };
  const W = Number(fmt(w, 2)), R = Number(fmt(r, 3));
  return (
    <div className="sx-equation" role="group" aria-label={tr("向心加速度關係", "Centripetal relation")}>
      <p className="sx-formula-main">{sym("a")}<i>=</i>{sym("w")}<sup>2</sup>{sym("r")}</p>
      <p className="sx-subst" data-testid="eq-a"><b>{typeset(`${fmt(now.a, 2)} m/s²`)}</b> {sign(now.a, W * W * R, 2)} {typeset(`(${fmt(w, 2)} rad/s)² × ${fmt(r, 3)} m`)}</p>
      {(["a", "w", "r"] as const).map((id) => <Slider key={id} info={info[id]} value={now[id]} range={centripetalRange(now, held, id)} held={held === id} locked={lockR && id === "r"} onHold={() => setHeld(id)} onChange={(v) => set(id, v)} />)}
    </div>
  );
}

/** ωc = √(μs g / r): where a puck starts to slip in steady rotation. */
export function CriticalEquation({ r, mu, lockR, onChange }: { r: number; mu: number; lockR: boolean; onChange: (c: Change) => void }) {
  const tr = useT();
  const [chosen, setHeld] = useState<keyof Critical>("mu");
  const held = lockR ? "r" : chosen;
  const radius = Math.max(r, 0.02);
  const now: Critical = { r: radius, mu, w: criticalW(mu, radius) };
  const trend = useTrend({ ...now });
  const info: Record<keyof Critical, Info> = {
    w: { sym: "ω", q: "w", name: tr("臨界角速度", "Critical angular velocity"), unit: "rad/s", step: 0.01, digits: 2 },
    mu: { sym: "μ", q: "mu", name: tr("靜摩擦係數", "Static friction coefficient"), unit: "", step: 0.01, digits: 2 },
    r: { sym: "r", q: "R", name: tr("離轉軸距離", "Distance from axle"), unit: "m", step: 0.005, digits: 3 },
  };
  const sym = (id: keyof Critical, text = info[id].sym) => <Sym q={info[id].q} name={info[id].name} trend={trend[id]} held={held === id} onHold={() => setHeld(id)}>{text}</Sym>;
  const set = (id: keyof Critical, v: number) => {
    const next = solveCritical(now, held, id, v);
    if (next) onChange({ ...(next.r !== now.r ? { r: next.r } : {}), ...(next.mu !== now.mu ? { mu: next.mu } : {}) });
  };
  return (
    <div className="sx-equation" role="group" aria-label={tr("臨界角速度關係", "Critical speed relation")}>
      <p className="sx-formula-main">{sym("w")}<sub>c</sub><i>=</i><Root><Frac top={<>{sym("mu")}<sub>s</sub><i>g</i></>} bottom={sym("r")} /></Root></p>
      <p className="sx-subst" data-testid="eq-wc"><b>{typeset(`${fmt(now.w, 2)} rad/s`)}</b> ≈ {typeset(`√(${fmt(mu, 2)} × ${DISK.g.toFixed(2)} m/s² / ${fmt(radius, 3)} m)`)}</p>
      {(["w", "mu", "r"] as const).map((id) => <Slider key={id} info={info[id]} value={now[id]} range={criticalRange(now, held, id)} held={held === id} locked={lockR && id === "r"} onHold={() => setHeld(id)} onChange={(v) => set(id, v)} />)}
      <p className="sx-muted">{tr("這是盤等速轉動（α = 0）時的臨界值。拖動 ω 會改 r 或 μs，不是撥盤。", "This is the limit in steady rotation (α = 0). Moving ω here changes r or μs; it does not drive the disk.")}</p>
    </div>
  );
}
