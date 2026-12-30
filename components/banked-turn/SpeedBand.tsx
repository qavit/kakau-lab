"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useT } from "@/components/circular-motion/explore/locale";
import type { BankState } from "@/lib/science/bankedTurn";
import { RANGES } from "@/models/banked-turn";
import { ms, topSpeed } from "./text";

const pct = (v: number) => `${(Math.min(v, RANGES.v.max) / RANGES.v.max) * 100}%`;

/** The speeds this curve can hold, on a fixed 0–60 m/s axis. With `onSpeed` the marker is a slider to drag. */
export default function SpeedBand({ v, state, onSpeed, label }: { v: number; state: BankState; onSpeed?: (v: number) => void; label: string }) {
  const tr = useT();
  const track = useRef<HTMLDivElement>(null);
  const top = state.vMax ?? Infinity;
  const beyond = top > RANGES.v.max;
  const at = (e: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    onSpeed!(Math.round(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * RANGES.v.max * 10) / 10);
  };
  const key = (e: KeyboardEvent) => {
    const big = e.shiftKey ? 5 : 0.5;
    const next = { ArrowLeft: v - big, ArrowDown: v - big, ArrowRight: v + big, ArrowUp: v + big, Home: 0, End: RANGES.v.max }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onSpeed!(Number(Math.min(RANGES.v.max, Math.max(0, next)).toFixed(2)));
  };
  const text = `${tr("可行速率", "Feasible speeds")} ${state.vMin.toFixed(2)} – ${topSpeed(state.vMax, tr)}${tr("；目前 ", "; now ")}${ms(v)}`;
  return (
    <div className="bank-band">
      <div className="bank-band-head"><b>{label}</b><span data-testid="band-text">{text}</span></div>
      <div ref={track} className="bank-track" data-q="v"
        onPointerDown={onSpeed && ((e) => { e.currentTarget.setPointerCapture(e.pointerId); at(e); })}
        onPointerMove={onSpeed && ((e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e); })}>
        {/* a single feasible speed (no friction) still shows as a line */}
        {state.vMin <= RANGES.v.max && <i className="bank-ok" style={{ left: pct(state.vMin), width: `max(2px, calc(${pct(top)} - ${pct(state.vMin)}))` }} />}
        {beyond && <span className="bank-beyond" aria-hidden>→</span>}
        <span className="bank-v0" style={{ left: pct(state.designSpeed) }}><em>v₀</em></span>
        <span className={`bank-now sx-grab${state.feasible ? "" : " is-out"}`} style={{ left: pct(v) }}
          {...(onSpeed ? { role: "slider", tabIndex: 0, "aria-label": tr("車速（速率帶）", "Speed (on the band)"), "aria-valuemin": 0, "aria-valuemax": RANGES.v.max, "aria-valuenow": v, "aria-valuetext": ms(v), onKeyDown: key } : {})}><em>v</em></span>
      </div>
      <div className="bank-scale" aria-hidden>{[0, 10, 20, 30, 40, 50, 60].map((n) => <span key={n}>{n}</span>)}</div>
      {beyond && <p className="sx-muted">{state.vMax === null ? tr("上限：無（此模型）。不含翻覆、輪胎與結構限制。", "No upper limit in this model. Rollover, tyres and structure are not included.") : tr(`v_max = ${state.vMax.toFixed(1)} m/s（超出圖示範圍）`, `v_max = ${state.vMax.toFixed(1)} m/s (beyond the axis)`)}</p>}
    </div>
  );
}
