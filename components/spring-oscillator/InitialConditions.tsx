"use client";

import { useState } from "react";
import { amplitude, angularFrequency, period, phaseConstant } from "@/lib/science/springOscillator";
import { isAllowed, type Oscillator } from "@/models/spring-oscillator";
import type { SpringCopy } from "./copy";
import { angleText, useAngleUnit } from "./settings";

export default function InitialConditions({ oscillator, copy, onApply }: { oscillator: Oscillator; copy: SpringCopy; onApply: (x: number, v: number) => void }) {
  const [draft, setDraft] = useState<{ x: string; v: string } | null>(null);
  const [refused, setRefused] = useState(false);
  const unit = useAngleUnit();
  const { start } = oscillator;
  const x = draft?.x ?? (start.x * 100).toFixed(1);
  const v = draft?.v ?? start.v.toFixed(2);
  const phi = phaseConstant(oscillator, start);
  const energy = 0.5 * oscillator.k * amplitude(oscillator, start) ** 2;
  return (
    <details className="spring-initial">
      <summary>{copy.initial} {copy.names[oscillator.id]}</summary>
      <form onSubmit={(event) => {
        event.preventDefault();
        // untouched fields keep the exact stored value rather than its rounding
        const nextX = draft && x !== (start.x * 100).toFixed(1) ? Number(x) / 100 : start.x;
        const nextV = draft && v !== start.v.toFixed(2) ? Number(v) : start.v;
        const ok = x.trim() !== "" && v.trim() !== "" && isAllowed(oscillator, nextX, nextV);
        setRefused(!ok);
        if (ok) { onApply(nextX, nextV); setDraft(null); }
      }}>
        <label>{copy.x0}<input type="number" step="any" value={x} onChange={(e) => setDraft({ x: e.target.value, v })} /></label>
        <label>{copy.v0}<input type="number" step="any" value={v} onChange={(e) => setDraft({ x, v: e.target.value })} /></label>
        <button type="submit">{copy.apply}</button>
      </form>
      {refused && <p className="spring-refused" role="alert">{copy.refused}</p>}
      <p>
        {copy.startOfMotion}：A = {amplitude(oscillator, start).toFixed(3)} m · φ = {phi === null ? "—" : angleText(phi, unit)} ·
        ω = {angularFrequency(oscillator).toFixed(2)} rad/s · T = {period(oscillator).toFixed(2)} s · E = {energy.toFixed(3)} J
      </p>
    </details>
  );
}
