"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eraser, Pause, Play, RotateCcw, StepForward } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import SpringStage from "@/components/spring/SpringStage";
import StripChart from "@/components/spring/StripChart";
import { springCopy } from "@/components/spring/copy";
import { localizedPath, type Locale } from "@/lib/i18n";
import { MASS, STIFFNESS, period } from "@/lib/science/springOscillator";
import {
  RATES, amplitudeNow, clearTrace, createExperiment, drag, grab, read, release, setPlaying, setRate, setSystem,
  stepForward, tick,
} from "@/models/spring-oscillator";

export default function SpringLab({ locale = "zh-TW" }: { locale?: Locale }) {
  const copy = springCopy[locale];
  const [experiment, setExperiment] = useState(() => createExperiment());
  const { playing, t } = experiment;

  useEffect(() => {
    if (!playing) return;
    let frame = 0, previous = performance.now();
    const loop = (now: number) => {
      const elapsed = (now - previous) / 1000;
      previous = now;
      setExperiment((e) => tick(e, elapsed));
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const hidden = () => { if (document.hidden) setExperiment((e) => setPlaying(e, false)); };
    document.addEventListener("visibilitychange", hidden);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", hidden); };
  }, [playing]);

  const oscillator = experiment.oscillators[0];
  const { id, m, k, limited } = oscillator;
  const { x, v } = read(oscillator, t);
  const amplitude = amplitudeNow(oscillator, t);
  const status = v === null ? (playing ? "" : copy.paused) : limited ? copy.limited : amplitude === 0 ? copy.atRest : "";
  const readings: [string, string][] = [
    [copy.time, `${t.toFixed(2)} s`],
    [copy.position, `${x.toFixed(3)} m`],
    [copy.velocity, v === null ? copy.held : `${v.toFixed(2)} m/s`],
    [copy.amplitude, amplitude === null ? copy.held : `${amplitude.toFixed(3)} m`],
    [copy.period, `${period(oscillator).toFixed(2)} s`],
  ];

  return (
    <main className="lab-shell spring-lab lab-c2" lang={locale === "en" ? "en" : "zh-Hant"}>
      <div className="topbar">
        <div className="spring-identity">
          <Link href={localizedPath(locale, "/")} className="lab-brand" aria-label={copy.catalog}><KakauLabMark /></Link>
          <div><div className="eyebrow">{copy.eyebrow}</div><h1><span className="live-dot" />{copy.title}</h1></div>
        </div>
        <div className="header-actions">
          <button onClick={() => setExperiment(createExperiment())}><RotateCcw size={16} />{copy.reset}</button>
          <ThemeToggle locale={locale} />
        </div>
      </div>

      <section className="spring-card">
        <SpringStage
          experiment={experiment}
          oscillator={oscillator}
          copy={copy}
          onGrab={(value) => setExperiment((e) => grab(e, id, value))}
          onDrag={(value) => setExperiment((e) => drag(e, id, value))}
          onRelease={(velocity) => setExperiment((e) => release(e, id, velocity))}
        />
        <div className="spring-controls">
          <button className="spring-play" onClick={() => setExperiment((e) => setPlaying(e, !e.playing))}>
            {playing ? <Pause size={18} /> : <Play size={18} />}{playing ? copy.pause : copy.play}
          </button>
          <button onClick={() => setExperiment(stepForward)}><StepForward size={18} />{copy.step}</button>
          <div className="spring-rates" role="group" aria-label={copy.rate}>
            {RATES.map((rate) => (
              <button key={rate} aria-pressed={experiment.rate === rate} onClick={() => setExperiment((e) => setRate(e, rate))}>{rate}×</button>
            ))}
          </div>
          <button onClick={() => setExperiment(clearTrace)}><Eraser size={18} />{copy.clear}</button>
        </div>
        <p className="spring-status" role="status">{status}</p>
        <StripChart experiment={experiment} copy={copy} />
      </section>

      <dl className="spring-readings">
        {readings.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      </dl>
      <div className="spring-parameters">
        <label><span>{copy.mass}<output>{m.toFixed(2)} kg</output></span>
          <input type="range" {...MASS} value={m} onChange={(event) => { const value = Number(event.target.value); setExperiment((e) => setSystem(e, id, { m: value })); }} /></label>
        <label><span>{copy.stiffness}<output>{k} N/m</output></span>
          <input type="range" {...STIFFNESS} value={k} onChange={(event) => { const value = Number(event.target.value); setExperiment((e) => setSystem(e, id, { k: value })); }} /></label>
      </div>
      <p className="spring-note">{copy.hint}</p>
      <p className="spring-note">{copy.limits}</p>
    </main>
  );
}
