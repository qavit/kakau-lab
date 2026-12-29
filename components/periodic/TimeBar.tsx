"use client";

// Time control under the stage, in the order of the other labs: restart, back, play/pause, step, rate, scrubber.
import { useEffect, useRef, type ReactNode } from "react";
import { Pause, Play, SkipBack, StepBack, StepForward } from "lucide-react";
import { useT } from "@/components/circular-motion/explore/locale";

export interface TimeBarProps {
  playing: boolean;
  onPlay: (playing: boolean) => void;
  /** Simulation time, s. */
  t: number;
  /** +1 or −1 step; "back" is shown only if `canStepBack`. */
  onStep: (direction: 1 | -1) => void;
  stepSize?: string;
  canStepBack?: boolean;
  onRestart?: () => void;
  rate: number;
  rates: readonly number[];
  onRate: (rate: number) => void;
  scrub?: { min: number; max: number; step: number; value: number; onChange: (value: number) => void };
  children?: ReactNode;
}

export default function TimeBar(p: TimeBarProps) {
  const tr = useT();
  const button = (name: string, onClick: () => void, content: ReactNode) => <button type="button" className="sx-btn" aria-label={name} title={name} onClick={onClick}>{content}</button>;
  return (
    <div className="sx-time">
      <div className="sx-transport sx-timectl">
        {p.onRestart && button(tr("回到起點", "Back to start"), p.onRestart, <SkipBack size={18} aria-hidden />)}
        {p.canStepBack && button(tr("後退一步", "Step back"), () => p.onStep(-1), <StepBack size={18} aria-hidden />)}
        <button type="button" className="sx-btn sx-play" onClick={() => p.onPlay(!p.playing)}>
          {p.playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}{p.playing ? tr("暫停", "Pause") : tr("播放", "Play")}
        </button>
        {button(tr("前進一步", "Step forward"), () => p.onStep(1), <><StepForward size={18} aria-hidden />{p.stepSize && <span>{p.stepSize}</span>}</>)}
        <label className="sx-rate"><select aria-label={tr("播放倍率", "Playback rate")} value={p.rate} onChange={(e) => p.onRate(Number(e.target.value))}>
          {p.rates.map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
        </select></label>
        {p.children}
        <span data-testid="time">t = {p.t.toFixed(2)} s</span>
      </div>
      {p.scrub && <input type="range" aria-label={tr("時間軸", "Timeline")} min={p.scrub.min} max={p.scrub.max} step={p.scrub.step} value={p.scrub.value} onChange={(e) => p.scrub!.onChange(Number(e.target.value))} style={{ width: "100%", minHeight: "2.75rem" }} />}
    </div>
  );
}

/** While `playing`, calls `tick` with the wall-clock seconds since the last frame; scale by the rate and advance the
 *  model deterministically there (and cap long gaps). Pauses when the page is hidden. */
export function usePlayLoop(playing: boolean, tick: (elapsed: number) => void, pause: () => void) {
  const latest = useRef({ tick, pause });
  useEffect(() => { latest.current = { tick, pause }; });
  useEffect(() => {
    if (!playing) return;
    let frame = 0, previous = performance.now();
    const loop = (now: number) => {
      const elapsed = Math.max(0, (now - previous) / 1000);
      previous = now;
      latest.current.tick(elapsed);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const hidden = () => { if (document.hidden) latest.current.pause(); };
    document.addEventListener("visibilitychange", hidden);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", hidden); };
  }, [playing]);
}
