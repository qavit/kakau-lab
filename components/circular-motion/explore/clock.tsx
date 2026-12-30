"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Flag, Pause, Play, RotateCcw, Timer } from "lucide-react";
import { CLOCK, initialClock, seek, setEnd, setFollow, setStart, type Clock } from "@/models/circular-motion-clock";
import { Term } from "./explain";
import { fmt, fold } from "./shared";
import { typed } from "./typeset";
import { angleText, useAngleUnit } from "./settings";
import { useT } from "./locale";

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribe = (notify: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/** One clock shared by every concept figure, so bodies being compared always show the same instant. */
export function useClock() {
  const [clock, setClock] = useState<Clock>(initialClock);
  const [choice, setPlaying] = useState<boolean | null>(null);
  const [rate, setRate] = useState(1);
  const reduced = useSyncExternalStore(subscribe, () => window.matchMedia(REDUCED).matches, () => true);
  const playing = (choice ?? !reduced) && clock.t < CLOCK.max;
  useEffect(() => {
    if (!playing) return;
    let last: number | null = null;
    let id = requestAnimationFrame(function tick(now) {
      const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      setClock((c) => seek(c, c.t + dt * rate));
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, rate]);
  return {
    ...clock, playing, rate, setRate,
    toggle: () => { if (!playing && clock.t >= CLOCK.max) setClock((c) => seek(c, 0)); setPlaying(!playing); },
    /** Scrubbing and stepping pause, so the reader decides which instant to look at. */
    scrub: (t: number) => { setPlaying(false); setClock((c) => seek(c, t)); },
    reset: () => { setPlaying(false); setClock({ ...initialClock, t: 0, t2: 0 }); },
    start: (t1: number) => setClock((c) => setStart(c, t1)),
    end: (t2: number) => setClock((c) => setEnd(c, t2)),
    follow: clock.follow,
    setFollow: (on: boolean) => setClock((c) => setFollow(c, on)),
  };
}
export type ClockApi = ReturnType<typeof useClock>;

function Track({ label, value, onChange }: { label: string; value: number; onChange: (t: number) => void }) {
  const tr = useT();
  return <input data-param type="range" min={0} max={CLOCK.max} step={CLOCK.step} value={value} aria-label={label} aria-valuetext={tr(`${fmt(value, 1)} 秒`, `${fmt(value, 1)} seconds`)} onChange={(e) => onChange(Number(e.target.value))} />;
}

/** `observe` off: the figure defines its own interval from the cursor, so the t₁–t₂ window is not offered. */
function TimeControlsView({ clock, motion, observe = true }: { clock: ClockApi; motion: { radius: number; omega: number }; observe?: boolean }) {
  const unit = useAngleUnit();
  const { t, t1, t2 } = clock;
  const tr = useT();
  return (
    <section className="ex-card ex-time ex-timectl" aria-label={tr("時間", "Time")}>
      <div className="ex-transport">
        <button type="button" className="ex-btn" aria-label={tr("重設時間", "Reset time")} onClick={clock.reset}><RotateCcw size={18} aria-hidden /></button>
        <button type="button" className="ex-btn" aria-label={tr("後退 0.1 秒", "Back 0.1 s")} onClick={() => clock.scrub(t - CLOCK.step)}><ChevronLeft size={18} aria-hidden /></button>
        <button type="button" className="ex-btn ex-play" onClick={clock.toggle}>{clock.playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}{clock.playing ? tr("暫停", "Pause") : tr("播放", "Play")}</button>
        <button type="button" className="ex-btn" aria-label={tr("前進 0.1 秒", "Forward 0.1 s")} onClick={() => clock.scrub(t + CLOCK.step)}><ChevronRight size={18} aria-hidden /></button>
        <label className="ex-rate"><Term k="rate">{tr("播放倍率", "Speed")}</Term>
          <select aria-label={tr("播放倍率", "Playback speed")} value={clock.rate} onChange={(e) => clock.setRate(Number(e.target.value))}>{CLOCK.rates.map((r) => <option key={r} value={r}>{r}×</option>)}</select>
        </label>
      </div>
      <div className="ex-track-row"><span><Term k="t">{tr("時間 t", "Time t")}</Term></span><Track label={tr("時間 t", "Time t")} value={t} onChange={clock.scrub} /><b data-testid="clock-t">{fmt(t, 1)} s</b></div>
      {observe && <details className="ex-window">
        <summary data-testid="dt"><Timer size={16} aria-hidden /><span>{tr("觀察區間", "Interval")} {fmt(t1, 1)} → {fmt(t2, 1)} s{tr("，", ", ")}Δt = <b>{fmt(t2 - t1, 1)} s</b>{tr("（點開設定起訖）", " (open to set start and end)")}</span></summary>
        <div className="ex-track-row"><span>{tr("起點", "Start")} t₁</span><Track label={tr("觀察起點 t₁", "Interval start t₁")} value={t1} onChange={clock.start} /><b>{fmt(t1, 1)} s</b></div>
      <div className="ex-track-row"><span>{tr("終點", "End")} t₂</span><Track label={tr("觀察終點 t₂", "Interval end t₂")} value={t2} onChange={clock.end} /><b>{fmt(t2, 1)} s</b></div>
      <div className="ex-transport">
        <span className="ex-interval"><Term k="dt">{tr("時間間隔 Δt", "Time interval Δt")}</Term> = t₂ − t₁</span>
        <button type="button" className="ex-btn" onClick={() => clock.start(t)}><Flag size={16} aria-hidden />{tr("起點＝現在", "Start = now")}</button>
        <label className="ex-check"><input type="checkbox" checked={clock.follow} onChange={(e) => clock.setFollow(e.target.checked)} />{tr("終點跟著時間走", "End follows time")}</label>
      </div>
      </details>}
      <dl className="ex-now" data-testid="now">
        <div><dt><Term k="theta">{tr("角位置 θ(t)", "Angular position θ(t)")}</Term></dt><dd>{angleText(fold(motion.omega * t), unit)}</dd></div>
        <div><dt><Term k="dtheta">{tr("累積角位移（自 t = 0）", "Angular displacement since t = 0")}</Term></dt><dd>{angleText(motion.omega * t, unit)}</dd></div>
        <div><dt><Term k="path">{tr("累積路程（自 t = 0）", "Distance travelled since t = 0")}</Term></dt><dd>{fmt(motion.radius * Math.abs(motion.omega) * t)} m<small className="ex-unit"> R = {fmt(motion.radius)} m</small></dd></div>
      </dl>
    </section>
  );
}

export const TimeControls = typed(TimeControlsView);
