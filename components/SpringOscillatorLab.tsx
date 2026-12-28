"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { BookOpen, Eraser, Pause, Play, Plus, RotateCcw, Ruler, Share2, StepForward, Trash2, Volume2, VolumeX } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import InitialConditions from "@/components/spring-oscillator/InitialConditions";
import SpringStage, { VECTOR_SCALE } from "@/components/spring-oscillator/SpringStage";
import StripChart from "@/components/spring-oscillator/StripChart";
import TimeGraphs from "@/components/spring-oscillator/TimeGraphs";
import { springCopy } from "@/components/spring-oscillator/copy";
import { GLOSSARY, TERMS, type TermId } from "@/components/spring-oscillator/glossary";
import type { Marks } from "@/components/spring-oscillator/measure";
import { Glyph, useWidth } from "@/components/spring-oscillator/shared";
import { localizedPath, type Locale } from "@/lib/i18n";
import { MASS, STIFFNESS, period, zeroCrossings } from "@/lib/science/springOscillator";
import { createMetronome, type AudioLike } from "@/models/spring-metronome";
import {
  MAX_OSCILLATORS, RATES, addOscillator, amplitudeNow, applyInitial, clearTrace, createExperiment, drag, experimentFrom,
  grab, positionAt, read, release, removeOscillator, restartAll, setPlaying, setRate, setSystem, stateAt, stepForward, tick,
  type Experiment, type Oscillator,
} from "@/models/spring-oscillator";
import { A_SCALES, LAYERS, V_SCALES, decodeSpringShare, encodeSpringShare, type Layer } from "@/models/spring-oscillator-serialization";

const FULL_ENERGY = 0.5 * STIFFNESS.max * 0.2 ** 2; // J

export default function SpringOscillatorLab({ locale = "zh-TW", share }: { locale?: Locale; share?: string | string[] }) {
  const copy = springCopy[locale];
  const glossary = GLOSSARY[locale];
  const shared = useMemo(() => (typeof share === "string" ? decodeSpringShare(share) : null), [share]);
  const [experiment, setExperiment] = useState(() => (shared ? experimentFrom(shared.osc) : createExperiment()));
  const [layers, setLayers] = useState<Layer[]>(shared?.layers ?? []);
  const [scales, setScales] = useState(shared?.scales ?? { v: 1, a: 5 });
  const [marks, setMarks] = useState<Marks | null>(null);
  const [notice, setNotice] = useState<string>(share !== undefined && !shared ? copy.badShare : "");
  const [explaining, setExplaining] = useState(false);
  const [term, setTerm] = useState<TermId | null>(null);
  const [sound, setSound] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const audio = useRef<{ context: AudioContext; metronome: ReturnType<typeof createMetronome> } | null>(null);
  const [ref, width] = useWidth<HTMLDivElement>();
  const { playing, t, oscillators } = experiment;

  const change = (update: (e: Experiment) => Experiment) => { setNotice(""); setExperiment(update); };
  const play = (next: boolean) => { if (next) setMarks(null); change((e) => setPlaying(e, next)); };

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
    const hidden = () => {
      if (!document.hidden) return;
      audio.current?.metronome.stop();
      setExperiment((e) => setPlaying(e, false));
    };
    document.addEventListener("visibilitychange", hidden);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", hidden); };
  }, [playing]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => { setReducedMotion(query.matches); if (query.matches) setExperiment((e) => setPlaying(e, false)); };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (sound) audio.current?.metronome.sync(experiment);
    else audio.current?.metronome.stop();
  }, [experiment, sound]);
  useEffect(() => () => { audio.current?.metronome.stop(); void audio.current?.context.close(); }, []);

  const toggleSound = () => {
    if (!sound) {
      if (!audio.current) {
        const context = new AudioContext();
        audio.current = { context, metronome: createMetronome(context as unknown as AudioLike) };
      }
      void audio.current.context.resume();
    }
    setSound(!sound);
  };

  const shareLink = async () => {
    const code = encodeSpringShare({
      osc: oscillators.map((o) => ({ m: o.m, k: o.k, x0: o.start.x, v0: o.start.v })),
      layers, scales,
    });
    const url = `${location.origin}${localizedPath(locale, "/spring-oscillator")}?s=${code}`;
    history.replaceState(null, "", url);
    try { await navigator.clipboard.writeText(url); setNotice(copy.shared); } catch { setNotice(copy.copyFailed); }
  };

  /** A physics term: plain text, or a button that opens its card while explanation mode is on. */
  const Word = (id: TermId, children?: ReactNode) => explaining
    ? <button type="button" className="spring-term" onClick={() => setTerm(id)}>{children ?? glossary[id].name}</button>
    : <>{children ?? glossary[id].name}</>;

  const flash = (o: Oscillator) => {
    const piece = o.pieces[o.pieces.length - 1];
    return sound && playing && !reducedMotion && piece.kind === "free"
      && zeroCrossings(piece, piece, Math.max(0, t - piece.t0 - 0.1), t - piece.t0).length > 0;
  };

  const limited = oscillators.filter((o) => o.limited).map((o) => `${copy.names[o.id]}：${copy.limited}`).join(" ");
  const status = notice || limited || (!playing && oscillators.some((o) => read(o, t).v === null) ? copy.paused : "");

  const markKey = (i: number) => (event: KeyboardEvent) => {
    if (!event.shiftKey || !marks || !event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const sign = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : -1;
    const next: Marks = [marks[0], marks[1]];
    next[i] = Math.max(0, Math.min(t, next[i] + sign * 0.1));
    setMarks(next);
  };

  return (
    <main className="lab-shell spring-lab lab-c2" lang={locale === "en" ? "en" : "zh-Hant"}>
      <div className="topbar">
        <div className="spring-identity">
          <Link href={localizedPath(locale, "/")} className="lab-brand" aria-label={copy.catalog}><KakauLabMark /></Link>
          <div><div className="eyebrow">{copy.eyebrow}</div><h1><span className="live-dot" />{copy.title}</h1></div>
        </div>
        <div className="header-actions">
          <button aria-pressed={explaining} onClick={() => { setExplaining(!explaining); setTerm(null); }}><BookOpen size={16} />{copy.explain}</button>
          <button onClick={() => void shareLink()}><Share2 size={16} />{copy.share}</button>
          <button onClick={() => { change(() => createExperiment()); setMarks(null); }}><RotateCcw size={16} />{copy.reset}</button>
          <ThemeToggle locale={locale} />
        </div>
      </div>

      <section className="spring-card">
        <div ref={ref}>
          {oscillators.map((o) => (
            <SpringStage
              key={o.id}
              width={width}
              experiment={experiment}
              oscillator={o}
              copy={copy}
              layers={layers}
              flash={flash(o)}
              onGrab={(x) => change((e) => grab(e, o.id, x))}
              onDrag={(x) => change((e) => drag(e, o.id, x))}
              onRelease={(velocity) => change((e) => release(e, o.id, velocity))}
              onHold={() => play(false)}
            />
          ))}
          <div className="spring-controls">
            <button className="spring-play" onClick={() => play(!playing)}>
              {playing ? <Pause size={18} /> : <Play size={18} />}{playing ? copy.pause : copy.play}
            </button>
            <button aria-label={copy.step} title={copy.step} onClick={() => change(stepForward)}><StepForward size={18} /><span>0.1 s</span></button>
            <select aria-label={copy.rate} value={experiment.rate} onChange={(event) => { const rate = Number(event.target.value); change((e) => setRate(e, rate)); }}>
              {RATES.map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
            </select>
            <button aria-label={copy.measure} title={copy.measure} aria-pressed={marks !== null} disabled={playing}
              onClick={() => setMarks(marks ? null : [Math.max(0, t - 1), t])}><Ruler size={18} /><span>Δt</span></button>
            <button aria-label={copy.sound} title={copy.sound} aria-pressed={sound} onClick={toggleSound}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
            <button aria-label={copy.clear} title={copy.clear} onClick={() => { change(clearTrace); setMarks(null); }}><Eraser size={18} /></button>
          </div>
          <StripChart width={width} experiment={experiment} copy={copy} marks={marks} onMarks={setMarks} />
        </div>
        <p className="spring-status" role="status">{status}</p>

        {marks && (
          <div className="spring-measure">
            <p><strong>Δt = {Math.abs(marks[1] - marks[0]).toFixed(2)} s</strong> <span>{copy.measureHint}</span></p>
            {marks.map((mark, i) => (
              <label key={i}>{i === 0 ? copy.lineA : copy.lineB}
                <input type="range" min={0} max={t} step={0.01} value={mark} onKeyDown={markKey(i)}
                  onChange={(event) => { const next: Marks = [marks[0], marks[1]]; next[i] = Number(event.target.value); setMarks(next); }} />
                <output>{mark.toFixed(2)} s　{oscillators.map((o) => {
                  const x = positionAt(o, mark);
                  return `${copy.names[o.id]} x = ${x === null ? "—" : `${x.toFixed(3)} m`}`;
                }).join("，")}</output>
              </label>
            ))}
          </div>
        )}
      </section>

      <div className="spring-bodies">
        <button onClick={() => change(restartAll)}>{copy.restart}</button>
        <button disabled={oscillators.length >= MAX_OSCILLATORS} onClick={() => change(addOscillator)}><Plus size={16} />{copy.add}</button>
      </div>

      <div className="spring-table-wrap">
        <table className="spring-table">
          <caption><span className="spring-time">{copy.time} t = {t.toFixed(2)} s</span></caption>
          <thead><tr>
            <th scope="col">{copy.body}</th>
            <th scope="col">{Word("displacement")} x (m)</th>
            <th scope="col">{Word("velocity")} v (m/s)</th>
            <th scope="col">{Word("acceleration")} a (m/s²)</th>
            <th scope="col">{Word("amplitude")} A (m)</th>
            <th scope="col">{Word("period")} T (s)</th>
          </tr></thead>
          <tbody>
            {oscillators.map((o) => {
              const { x, v } = read(o, t);
              const a = stateAt(o, t)?.a ?? null;
              const A = amplitudeNow(o, t);
              return (
                <tr key={o.id}>
                  <th scope="row"><svg width="16" height="16" aria-hidden="true"><Glyph id={o.id} x={8} y={8} size={5} /></svg>{copy.names[o.id]}</th>
                  <td>{x.toFixed(3)}</td>
                  <td>{v === null ? copy.held : v.toFixed(2)}</td>
                  <td>{a === null ? "—" : a.toFixed(2)}</td>
                  <td>{A === null ? "—" : A.toFixed(3)}</td>
                  <td>{period(o).toFixed(2)}{A === 0 ? ` (${copy.still})` : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="spring-bodies-grid">
        {oscillators.map((o) => {
          const { x, v } = read(o, t);
          const K = v === null ? null : 0.5 * o.m * v * v;
          const U = 0.5 * o.k * x * x;
          return (
            <fieldset key={o.id}>
              <legend>{copy.body} {copy.names[o.id]}</legend>
              <label><span>{copy.mass} m<output>{o.m.toFixed(2)} kg</output></span>
                <input type="range" {...MASS} value={o.m} onChange={(event) => { const m = Number(event.target.value); change((e) => setSystem(e, o.id, { m })); }} /></label>
              <label><span>{copy.stiffness} k<output>{o.k} N/m</output></span>
                <input type="range" {...STIFFNESS} value={o.k} onChange={(event) => { const k = Number(event.target.value); change((e) => setSystem(e, o.id, { k })); }} /></label>
              {layers.includes("energy") && (
                <dl className="spring-energy">
                  {([["K", "kinetic", K], ["U", "potential", U]] as const).map(([symbol, id, value]) => (
                    <div key={symbol}>
                      <dt>{Word(id)} {symbol}</dt>
                      <dd><span className={symbol} style={{ width: `${((value ?? 0) / FULL_ENERGY) * 100}%` }} /></dd>
                      <dd>{value === null ? "—" : `${value.toFixed(3)} J`}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <InitialConditions oscillator={o} copy={copy} onApply={(x0, v0) => change((e) => applyInitial(e, o.id, x0, v0))} />
              {oscillators.length > 1 && <button onClick={() => change((e) => removeOscillator(e, o.id))}><Trash2 size={16} />{copy.remove} {copy.names[o.id]}</button>}
            </fieldset>
          );
        })}
      </div>

      <details className="spring-section">
        <summary>{copy.layers}</summary>
        <div className="spring-layers">
          {LAYERS.map((layer) => (
            <label key={layer}><input type="checkbox" checked={layers.includes(layer)}
              onChange={() => setLayers(layers.includes(layer) ? layers.filter((l) => l !== layer) : [...layers, layer])} />{copy[layer]}</label>
          ))}
        </div>
        <p className="spring-note">{copy.vectorScale}：v {VECTOR_SCALE.velocity} px = 1 m/s，a {VECTOR_SCALE.acceleration} px = 1 m/s²，F {VECTOR_SCALE.force} px = 1 N</p>
        {layers.includes("circle") && <p className="spring-note">{copy.oblique}</p>}
      </details>

      <details className="spring-section">
        <summary>{copy.graphs}</summary>
        <div className="spring-scales">
          <label>{copy.vScale}<select value={scales.v} onChange={(e) => setScales({ ...scales, v: Number(e.target.value) })}>{V_SCALES.map((s) => <option key={s} value={s}>±{s} m/s</option>)}</select></label>
          <label>{copy.aScale}<select value={scales.a} onChange={(e) => setScales({ ...scales, a: Number(e.target.value) })}>{A_SCALES.map((s) => <option key={s} value={s}>±{s} m/s²</option>)}</select></label>
        </div>
        <TimeGraphs experiment={experiment} copy={copy} scales={scales} marks={marks} onMarks={setMarks} />
      </details>

      <details className="spring-section">
        <summary>{copy.theory}</summary>
        {copy.theoryText.map((text) => <p key={text}>{text}</p>)}
      </details>

      {explaining && (
        <nav className="spring-glossary" aria-label={copy.explain}>
          {TERMS.map((id) => <button key={id} type="button" className="spring-term" onClick={() => setTerm(id)}>{glossary[id].name}</button>)}
        </nav>
      )}
      {explaining && term && (
        <aside className="spring-card-term" aria-live="polite">
          <h2>{glossary[term].name}{glossary[term].symbol && <> <i>{glossary[term].symbol}</i></>}{glossary[term].unit && <small> ({glossary[term].unit})</small>}</h2>
          <p>{glossary[term].plain}</p>
          {glossary[term].eq && <p className="eq">{glossary[term].eq}</p>}
          {glossary[term].note && <p>{glossary[term].note}</p>}
          <button onClick={() => setTerm(null)}>{copy.close}</button>
        </aside>
      )}
      <p className="spring-note">{copy.hint}</p>
    </main>
  );
}
