"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, Maximize2, Minimize2, Pause, Play, RotateCcw, Share2, StepBack, StepForward } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import LabInfoDialog from "@/components/overlays/LabInfoDialog";
import { MathProvider } from "@/components/math/MathJax";
import CompareView from "@/components/circular-motion/CompareView";
import MotionView from "@/components/circular-motion/MotionView";
import TheoryNotes from "@/components/circular-motion/TheoryNotes";
import { ucmCopy, type UcmCopy } from "@/components/circular-motion/copy";
import { localizedPath, supportedLocales, type Locale } from "@/lib/i18n";
import { UCM_LIMITS, compareInstants, magnitude, ucmKinematics, ucmPeriod } from "@/lib/science/circularMotion";
import * as M from "@/models/circular-motion";
import { decodeUcmShare, encodeUcmShare, type UcmShareInput } from "@/models/circular-motion-serialization";
import * as L from "@/models/circular-motion-learning";

const fmt = (value: number, digits = 2) => (Object.is(value, -0) ? 0 : value).toFixed(digits);
const DT_EXP = { min: Math.log10(M.UCM_DT.min), max: Math.log10(M.UCM_DT.max) };

export default function CircularMotionLab({ share, locale, basePath = "/circular-motion" }: { share: UcmShareInput; locale: Locale; basePath?: string }) {
  const copy = ucmCopy[locale];
  const initial = useMemo(() => decodeUcmShare(share), [share]);
  const [state, setState] = useState<M.UcmState>(initial.state);
  const [layers, setLayers] = useState<M.UcmLayers>(initial.layers);
  const [session, setSession] = useState<L.UcmSession | null>(null);
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  const [theoryOpen, setTheoryOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [toast, setToast] = useState<string | null>(initial.error ? copy.shareErrors[initial.error] : null);
  const rafRef = useRef<number | null>(null);
  const shellRef = useRef<HTMLElement>(null);
  useEffect(() => { shellRef.current?.setAttribute("data-interactive", "true"); }, []);

  const evidence = L.evidencePolicy(session);
  const setup = M.setupOf(state);
  const kin = ucmKinematics(setup, state.time);
  const period = ucmPeriod(setup);
  const comparison = evidence.allowComparison ? compareInstants(setup, state.t1, state.dt) : null;

  // Playback: one animation loop while playing; the clock itself is the model's advanceClock.
  useEffect(() => {
    if (!state.playing) return;
    let last = performance.now();
    const tick = (now: number) => {
      const seconds = Math.min((now - last) / 1000, 0.1);
      last = now;
      setState((s) => M.advanceClock(s, seconds));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current !== null) cancelAnimationFrame(rafRef.current); };
  }, [state.playing]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !theoryOpen) setExpanded(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [expanded, theoryOpen]);

  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 6000); return () => window.clearTimeout(id); }, [toast]);

  const patch = useCallback((fn: (s: M.UcmState) => M.UcmState) => setState((s) => fn(s)), []);
  const setAngle = (theta: number) => patch((s) => ({ ...s, theta0: theta - s.omega * s.time }));

  const startTask = () => {
    setSession(L.newSession());
    setState(L.activityState());
    setLayers({ ...M.DEFAULT_LAYERS });
  };
  const leaveTask = () => { setSession(null); setLeaveConfirm(false); setState((s) => M.resetExperiment(s)); };
  const requestLeave = () => { if (session && session.phase !== "predict") setLeaveConfirm(true); else leaveTask(); };

  const updateDt = (dt: number) => {
    patch((s) => M.setCompare(s, { dt }));
    if (session?.phase === "observe") setSession((cur) => (cur ? L.observeCompare(cur, dt) : cur));
  };

  const shareHref = (target: Locale) => {
    const path = localizedPath(target, basePath);
    return `${path}?s=${encodeURIComponent(encodeUcmShare(state, layers))}`;
  };
  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(new URL(shareHref(locale), window.location.origin).toString());
      setToast(copy.actions.copied);
    } catch { setToast(copy.actions.shareFailed); }
  };

  const speedMode = state.driveMode === "fixed-speed";
  const speed = M.speedOf(setup);
  const summary = state.playing ? "" : copy.readout.summary(fmt(state.time), fmt(((kin.theta * 180) / Math.PI % 360 + 360) % 360, 0), fmt(kin.speed), fmt(kin.centripetal));
  const dtExp = Math.log10(state.dt);

  const slider = (id: string, label: string, value: number, min: number, max: number, step: number, unit: string, onChange: (v: number) => void, text?: string) => (
    <div className="ucm-field">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{text ?? fmt(value)} {unit}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );

  const guidedPanel = session && (
    <section className="ucm-card ucm-guided" aria-labelledby="ucm-guided-title">
      <h2 id="ucm-guided-title">{copy.guided.title}</h2>
      <ol className="ucm-steps" aria-label={copy.guided.title}>
        {(["predict", "observe", "explain", "complete"] as const).map((phase, i) => (
          <li key={phase} aria-current={session.phase === phase ? "step" : undefined} className={session.phase === phase ? "active" : ""}><span>{i + 1}</span>{copy.guided.steps[phase]}</li>
        ))}
      </ol>
      {session.phase === "predict" && <PredictBlock copy={copy} onCommit={(choice) => setSession((cur) => (cur ? L.commitPrediction(cur, choice) : cur))} />}
      {session.phase === "observe" && (
        <div className="ucm-block">
          <p className="ucm-question">{copy.guided.observeQ}</p>
          <p role="status">{session.smallestDt === null ? copy.guided.observeNone : copy.guided.observeHint(`${fmt(session.smallestDt, 3)} s`)}</p>
          <div className="ucm-row">
            <button disabled={!L.canLeaveObserve(session)} onClick={() => setSession((cur) => (cur ? L.toExplain(cur) : cur))}>{copy.guided.toExplain}</button>
            <button onClick={() => setSession((cur) => (cur ? L.backToPredict(cur) : cur))}>{copy.guided.back}</button>
          </div>
        </div>
      )}
      {session.phase === "explain" && (
        <div className="ucm-block">
          <p className="ucm-question">{copy.guided.explainQ}</p>
          {session.explanation && session.explanation !== L.CORRECT_EXPLANATION && <p role="alert" className="ucm-wrong">{copy.guided.wrong}</p>}
          <div className="ucm-choices">
            {L.EXPLANATION_CHOICES.map((choice) => <button key={choice} onClick={() => setSession((cur) => (cur ? L.chooseExplanation(cur, choice) : cur))}>{copy.guided.explainChoices[choice]}</button>)}
          </div>
        </div>
      )}
      {session.phase === "complete" && (
        <div className="ucm-block">
          <p className="ucm-question">{copy.guided.doneTitle}</p>
          <p>{L.predictionWasCorrect(session) ? copy.guided.doneRight : copy.guided.doneWrong}</p>
          <p>{copy.guided.doneText}</p>
          <div className="ucm-row">
            <button onClick={startTask}>{copy.guided.again}</button>
            <button onClick={leaveTask}>{copy.guided.toFree}</button>
          </div>
        </div>
      )}
    </section>
  );

  return (
    <MathProvider>
      <main ref={shellRef} className={`lab-shell ucm-lab ucm-c2 lab-c2${expanded ? " is-expanded" : ""}`} lang={locale === "en" ? "en" : "zh-Hant"}>
        <div className="topbar ucm-topbar" inert={expanded}>
          <div className="ucm-identity">
            <Link href={localizedPath(locale, "/")} className="lab-brand" aria-label={copy.catalog}><KakauLabMark /></Link>
            <div><div className="eyebrow">{copy.eyebrow}</div><h1>{copy.title}</h1></div>
          </div>
          <div className="ucm-segmented" role="group" aria-label={copy.modes.nav}>
            <button aria-pressed={!session} className={!session ? "active" : ""} onClick={() => { if (session) requestLeave(); }}>{copy.modes.free}</button>
            <button aria-pressed={Boolean(session)} className={session ? "active" : ""} onClick={() => { if (!session) startTask(); }}>{copy.modes.tasks}</button>
          </div>
          <div className="header-actions">
            <button className="ucm-icon" aria-label={copy.actions.theory} title={copy.actions.theory} aria-haspopup="dialog" onClick={() => setTheoryOpen(true)}><BookOpen size={18} /></button>
            <button className="ucm-icon" aria-label={evidence.allowShare ? copy.actions.share : copy.actions.shareLocked} title={evidence.allowShare ? copy.actions.share : copy.actions.shareLocked} disabled={!evidence.allowShare} onClick={copyShare}><Share2 size={18} /></button>
            <nav className="ucm-lang" aria-label={copy.language}>
              {supportedLocales.map((target) => target === locale
                ? <span key={target} aria-current="true" lang={target === "en" ? "en" : "zh-Hant"}>{target === "en" ? "EN" : "ZH"}</span>
                : <Link key={target} href={shareHref(target)} hrefLang={target === "en" ? "en" : "zh-Hant"} lang={target === "en" ? "en" : "zh-Hant"} aria-label={copy.languages[target]}>{target === "en" ? "EN" : "ZH"}</Link>)}
            </nav>
            <ThemeToggle locale={locale} />
          </div>
        </div>

        {toast && <p className="ucm-toast" role="status">{toast}</p>}
        {leaveConfirm && (
          <div className="ucm-leave" role="alertdialog" aria-label={copy.guided.leaveTitle} aria-describedby="ucm-leave-text" onKeyDown={(e) => { if (e.key === "Escape") setLeaveConfirm(false); }}>
            <p id="ucm-leave-text">{copy.guided.leaveText}</p>
            <button autoFocus onClick={() => setLeaveConfirm(false)}>{copy.guided.keepGoing}</button>
            <button onClick={leaveTask}>{copy.guided.leave}</button>
          </div>
        )}

        <div className="ucm-grid">
          <div className="ucm-col ucm-col-main">
          <section className="viewport-card ucm-stagecard" aria-label={copy.view.label}>
            <button className="ucm-expand" aria-pressed={expanded} aria-label={expanded ? copy.actions.collapse : copy.actions.expand} title={expanded ? copy.actions.collapse : copy.actions.expand} onClick={() => setExpanded((v) => !v)}>
              {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
            <MotionView setup={setup} time={state.time} layers={layers} showAcceleration={evidence.showAcceleration} comparison={comparison} copy={copy} onAngle={setAngle} />
          </section>

          <div className="ucm-dock" role="group" aria-label={copy.transport.label} inert={expanded}>
            <button aria-label={copy.transport.reset} title={copy.transport.reset} onClick={() => patch(M.resetExperiment)}><RotateCcw size={18} /></button>
            <button aria-label={copy.transport.back} title={copy.transport.back} onClick={() => patch((s) => M.setTime({ ...s, playing: false }, s.time - 0.1))}><StepBack size={18} /></button>
            <button className="ucm-play" aria-label={state.playing ? copy.transport.pause : copy.transport.play} title={state.playing ? copy.transport.pause : copy.transport.play} onClick={() => patch((s) => (s.time >= M.UCM_TIME_MAX ? { ...s, time: 0, playing: true } : { ...s, playing: !s.playing }))}>
              {state.playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button aria-label={copy.transport.forward} title={copy.transport.forward} onClick={() => patch((s) => M.setTime({ ...s, playing: false }, s.time + 0.1))}><StepForward size={18} /></button>
            <div className="ucm-field ucm-time">
              <label htmlFor="ucm-time">{copy.transport.time}</label>
              <output htmlFor="ucm-time">{fmt(state.time)} s</output>
              <input id="ucm-time" type="range" min={0} max={M.UCM_TIME_MAX} step={0.01} value={state.time} onChange={(e) => patch((s) => M.setTime({ ...s, playing: false }, Number(e.target.value)))} />
            </div>
            <label className="ucm-rate"><span className="ucm-sr-only">{copy.transport.rate}</span>
              <select aria-label={copy.transport.rate} value={state.rate} onChange={(e) => patch((s) => ({ ...s, rate: Number(e.target.value) }))}>{M.UCM_RATES.map((r) => <option key={r} value={r}>{r}×</option>)}</select>
            </label>
          </div>
          {state.time >= M.UCM_TIME_MAX && <p className="ucm-note" role="status">{copy.transport.end}</p>}
            {comparison && (
              <section className="ucm-card ucm-compare" aria-labelledby="ucm-compare-title" inert={expanded}>
                <h2 id="ucm-compare-title">{copy.compare.title}</h2>
                <p className="ucm-help">{copy.compare.intro}</p>
                {slider("ucm-t1", copy.compare.t1, state.t1, 0, M.UCM_TIME_MAX, 0.05, "s", (v) => patch((s) => M.setCompare(s, { t1: v })))}
                {slider("ucm-dt", copy.compare.dt, dtExp, DT_EXP.min, DT_EXP.max, 0.01, "s", (v) => updateDt(Math.pow(10, v)), fmt(state.dt, state.dt < 0.1 ? 3 : 2))}
                <div className="ucm-row">
                  <span>{copy.compare.t2} = {fmt(comparison.t2)} s</span>
                  <span className="ucm-row">
                    {([["atHalf", 0.5], ["atPeriod", 1]] as const).map(([key, factor]) => {
                      const target = period === null ? null : period * factor;
                      const ok = target !== null && target >= M.UCM_DT.min && target <= M.UCM_DT.max;
                      return <button key={key} disabled={!ok} title={ok ? undefined : copy.compare.atOutOfRange} onClick={() => ok && updateDt(target)}>{copy.compare[key]}</button>;
                    })}
                  </span>
                </div>
                <CompareView comparison={comparison} copy={copy} />
                <dl className="ucm-readouts">
                  <div><dt>{copy.compare.turn}</dt><dd>{fmt((Math.abs(comparison.turnAngle) * 180) / Math.PI, 1)}°</dd></div>
                  <div><dt>|Δv|</dt><dd>{fmt(magnitude(comparison.dv))} m/s</dd></div>
                  <div><dt>{copy.compare.avg}</dt><dd>{fmt(magnitude(comparison.averageAcceleration))} m/s²</dd></div>
                  {evidence.showAcceleration && <div><dt>{copy.compare.inst}</dt><dd>{fmt(magnitude(comparison.accelerationAtT1))} m/s²</dd></div>}
                  {evidence.showAcceleration && <div><dt>{copy.compare.angle}</dt><dd>{comparison.directionErrorRad === null ? "—" : `${fmt((comparison.directionErrorRad * 180) / Math.PI, 1)}${copy.compare.degrees}`}</dd></div>}
                </dl>
                {comparison.velocitiesCoincide ? <p role="status" className="ucm-warn">{copy.compare.coincide}</p> : comparison.fullTurnOrMore && <p role="status" className="ucm-warn">{copy.compare.fullTurn}</p>}
                {evidence.showAcceleration && <p className="ucm-help">{copy.compare.limitNote} {copy.compare.mid}</p>}
              </section>
            )}
          </div>
          <div className="ucm-col ucm-side" inert={expanded}>
            {guidedPanel}
            <section className="ucm-card ucm-controls" aria-labelledby="ucm-controls-title">
              <h2 id="ucm-controls-title">{copy.controls.title}</h2>
              <fieldset className="ucm-fieldset" disabled={Boolean(session)}>
                <legend>{copy.controls.drive}</legend>
                <div className="ucm-segmented small" role="group" aria-label={copy.controls.drive}>
                  <button aria-pressed={!speedMode} className={!speedMode ? "active" : ""} onClick={() => patch((s) => M.setDriveMode(s, "fixed-omega"))}>{copy.controls.fixedOmega}</button>
                  <button aria-pressed={speedMode} className={speedMode ? "active" : ""} onClick={() => patch((s) => M.setDriveMode(s, "fixed-speed"))}>{copy.controls.fixedSpeed}</button>
                </div>
                <p className="ucm-help">{speedMode ? copy.controls.driveHelpSpeed : copy.controls.driveHelpOmega}</p>
                {slider("ucm-radius", copy.controls.radius, state.radius, Math.ceil(M.minRadius(state) * 10 - 1e-9) / 10, UCM_LIMITS.radius.max, 0.1, copy.controls.unitM, (v) => patch((s) => M.setRadius(s, v)))}
                {speedMode
                  ? slider("ucm-speed", copy.controls.speed, speed, UCM_LIMITS.speed.min, Math.min(UCM_LIMITS.speed.max, UCM_LIMITS.omega.max * state.radius), 0.1, copy.controls.unitMs, (v) => patch((s) => M.setSpeed(s, v)))
                  : slider("ucm-omega", copy.controls.omega, Math.abs(state.omega), 0, UCM_LIMITS.omega.max, 0.1, copy.controls.unitRad, (v) => patch((s) => M.setOmega(s, Math.sign(s.omega || 1) * v)), `${state.omega < 0 ? "−" : ""}${fmt(Math.abs(state.omega))}`)}
                <div className="ucm-row">
                  <span>{copy.controls.direction}：{state.omega === 0 ? "—" : state.omega > 0 ? copy.controls.ccw : copy.controls.cw}</span>
                  <button onClick={() => patch(M.reverseDirection)}>{copy.controls.reverse}</button>
                </div>
              </fieldset>
              <fieldset className="ucm-fieldset ucm-layers">
                <legend>{copy.layers.title}</legend>
                {(Object.keys(M.DEFAULT_LAYERS) as (keyof M.UcmLayers)[]).map((key) => {
                  const locked = key === "acceleration" && !evidence.showAcceleration;
                  return (
                    <label key={key} className={locked ? "locked" : ""}>
                      <input type="checkbox" checked={layers[key]} disabled={locked} onChange={(e) => setLayers((cur) => ({ ...cur, [key]: e.target.checked }))} />
                      {copy.layers[key]}
                    </label>
                  );
                })}
              </fieldset>
            </section>

            <section className="ucm-card ucm-readcard" aria-labelledby="ucm-readout-title">
              <h2 id="ucm-readout-title">{copy.readout.title}</h2>
              <dl className="ucm-readouts">
                <div><dt>{copy.readout.theta}</dt><dd>{fmt(((kin.theta * 180) / Math.PI % 360 + 360) % 360, 1)}°</dd></div>
                <div><dt>{copy.readout.speed}</dt><dd>{fmt(kin.speed)} m/s</dd></div>
                <div><dt>{copy.readout.centripetal}</dt><dd>{evidence.showAcceleration ? `${fmt(kin.centripetal)} m/s²` : "—"}</dd></div>
                <div><dt>{copy.readout.period}</dt><dd>{period === null ? copy.readout.noPeriod : `${fmt(period)} s`}</dd></div>
                <div><dt>ω</dt><dd>{fmt(state.omega)} rad/s</dd></div>
                <div><dt>R</dt><dd>{fmt(state.radius)} m</dd></div>
              </dl>
              <p className="ucm-sr-only" aria-live="polite">{summary}</p>
            </section>

          </div>
        </div>


        {theoryOpen && <LabInfoDialog title={copy.theory.title} onClose={() => setTheoryOpen(false)} closeLabel={copy.theory.close}><TheoryNotes copy={copy} /></LabInfoDialog>}
      </main>
    </MathProvider>
  );
}

function PredictBlock({ copy, onCommit }: { copy: UcmCopy; onCommit: (c: L.AccelerationChoice) => void }) {
  const [choice, setChoice] = useState<L.AccelerationChoice | null>(null);
  return (
    <div className="ucm-block">
      <p className="ucm-question">{copy.guided.predictQ}</p>
      <p className="ucm-help">{copy.guided.predictHint}</p>
      <div className="ucm-choices" role="radiogroup" aria-label={copy.guided.predictQ}>
        {L.PREDICTION_CHOICES.map((c) => <button key={c} role="radio" aria-checked={choice === c} className={choice === c ? "active" : ""} onClick={() => setChoice(c)}>{copy.guided.choices[c]}</button>)}
      </div>
      <button disabled={!choice} onClick={() => choice && onCommit(choice)}>{copy.guided.commit}</button>
    </div>
  );
}
