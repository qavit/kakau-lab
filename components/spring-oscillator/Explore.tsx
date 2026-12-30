"use client";

import { useEffect, useRef, useState, type Dispatch, type KeyboardEvent, type SetStateAction } from "react";
import { Eraser, Pause, Play, Plus, Rows3, Ruler, StepForward, Trash2, Volume2, VolumeX } from "lucide-react";
import { MASS, STIFFNESS, period, zeroCrossings } from "@/lib/science/springOscillator";
import { createMetronome, type AudioLike } from "@/models/spring-metronome";
import {
  MAX_OSCILLATORS, RATES, addOscillator, amplitudeNow, applyInitial, clearTrace, drag, grab, positionAt, read, release,
  removeOscillator, restartAll, setPlaying, setRate, setSystem, stateAt, stepForward, tick, type Experiment, type Oscillator,
} from "@/models/spring-oscillator";
import { A_SCALES, LAYERS, TABS, V_SCALES, type Layer, type Tab } from "@/models/spring-oscillator-serialization";
import InitialConditions from "./InitialConditions";
import ReferenceCircle, { circleHeight } from "./ReferenceCircle";
import SpringStage, { ROW_HEIGHT, VECTOR_SCALE } from "./SpringStage";
import StripChart, { PAPER_SPEED, paperSpan } from "./StripChart";
import TimeGraphs from "./TimeGraphs";
import Equation, { RELATIONS, relationName, type Change, type Relation } from "./Equations";
import { Compare, DefinitionCard, ForceEnergyGraphs, Table } from "./Concepts";
import type { Concept } from "@/models/spring-concept";
import { springCopy } from "./copy";
import type { Marks } from "./measure";
import { Glyph, useWidth } from "./shared";
import { Note, Term } from "./ported/explain";
import { useLocale, useT } from "@/components/circular-motion/explore/locale";
import { fmt } from "./ported/parts";
import { SecondaryNav, SubView, useSecondary } from "./ported/secondary";
import { typeset } from "./ported/typeset";
import Viewer from "./ported/viewer";

const FULL_ENERGY = 0.5 * STIFFNESS.max * 0.2 ** 2; // J

const TAB_OF: Record<Relation, Tab> = { force: "force", system: "period", accel: "motion", vmax: "motion", energy: "energy" };

interface Props {
  experiment: Experiment; setExperiment: Dispatch<SetStateAction<Experiment>>;
  layers: Layer[]; setLayers: (l: Layer[]) => void; scales: { v: number; a: number }; setScales: (s: { v: number; a: number }) => void;
  notice: string; setNotice: (n: string) => void;
  initialRelation?: Relation;
}

export default function Explore({ experiment, setExperiment, layers, setLayers, scales, setScales, notice, setNotice, initialRelation = "force" }: Props) {
  const locale = useLocale();
  const tr = useT();
  const copy = springCopy[locale];
  const [marks, setMarks] = useState<Marks | null>(null);
  const [sound, setSound] = useState(false);
  const [paper, setPaper] = useState(true);
  const [picked, setPicked] = useState(0);
  const [relation, setRelation] = useState<Relation>(initialRelation);
  const [coached, setCoached] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const audio = useRef<{ context: AudioContext; metronome: ReturnType<typeof createMetronome> } | null>(null);
  const [ref, width] = useWidth<HTMLDivElement>();
  const secondary = useSecondary();
  const { playing, t, oscillators } = experiment;
  const selected = oscillators.find((o) => o.id === picked) ?? oscillators[0];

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
  }, [playing, setExperiment]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => { setReducedMotion(query.matches); if (query.matches) setExperiment((e) => setPlaying(e, false)); };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [setExperiment]);

  useEffect(() => {
    if (sound) audio.current?.metronome.sync(experiment);
    else audio.current?.metronome.stop();
  }, [experiment, sound]);
  useEffect(() => () => {
    const open = audio.current;
    audio.current = null;
    open?.metronome.stop();
    void open?.context.close();
  }, []);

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

  /** An equation rewrites the selected oscillator. Changing x or A is a new starting condition, not natural motion. */
  const equate = (next: Change) => {
    const id = selected.id;
    change((e) => {
      let out = next.m !== undefined || next.k !== undefined ? setSystem(e, id, { m: next.m, k: next.k }, true) : e;
      if (next.x !== undefined) out = applyInitial(setPlaying(out, false), id, next.x, 0);
      if (next.A !== undefined) {
        const o = out.oscillators.find((item) => item.id === id)!;
        const { x, v } = read(o, out.t);
        const A = amplitudeNow(o, out.t);
        if (A !== null) out = A < 1e-9 ? applyInitial(out, id, next.A, 0) : applyInitial(out, id, (x * next.A) / A, ((v ?? 0) * next.A) / A);
      }
      return out;
    });
  };
  const quantities = { m: selected.m, k: selected.k, x: read(selected, t).x, A: amplitudeNow(selected, t) ?? Math.abs(read(selected, t).x) };

  /** The selected oscillator as one motion starting now, for the single-quantity views. */
  const now = ((): Concept => {
    const { x, v } = read(selected, t);
    const A = amplitudeNow(selected, t) ?? Math.abs(x);
    const theta = Math.atan2(-(v ?? 0) / Math.sqrt(selected.k / selected.m), x);
    return { m: selected.m, k: selected.k, A, theta, phi: theta };
  })();

  const rows = oscillators.length * ROW_HEIGHT;
  const circle = layers.includes("circle") ? circleHeight(width, experiment) : 0;
  const height = rows + circle + (paper ? paperSpan(width) * PAPER_SPEED + 6 : 0);
  const scene = (withPaper: boolean) => (
    <div ref={ref}>
      <Viewer className="sx-stage sx-scene" box={[0, 0, width, withPaper ? height : rows + circle]} label={copy.stage}>
        {oscillators.map((o, i) => (
          <SpringStage key={o.id} top={i * ROW_HEIGHT} width={width} experiment={experiment} oscillator={o} copy={copy} layers={layers} flash={flash(o)}
            coach={!coached && i === 0 ? tr("抓住滑塊拉開，放手就動", "Pull a block and let go") : undefined}
            onSelect={() => setPicked(o.id)}
            onGrab={(x) => { setCoached(true); change((e) => grab(e, o.id, x)); }}
            onDrag={(x) => change((e) => drag(e, o.id, x))}
            onRelease={(velocity) => change((e) => release(e, o.id, velocity))}
            onHold={() => play(false)} />
        ))}
        {circle > 0 && <ReferenceCircle top={rows} width={width} experiment={experiment} />}
        {withPaper && paper && <StripChart top={rows + circle + 6} width={width} experiment={experiment} copy={copy} marks={marks} onMarks={setMarks} />}
      </Viewer>
    </div>
  );

  const transport = (
    <div className="sx-transport spring-controls sx-timectl">
      <button type="button" className="sx-btn sx-play spring-play" onClick={() => play(!playing)}>
        {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}{playing ? copy.pause : copy.play}
      </button>
      <button type="button" className="sx-btn" aria-label={copy.step} title={copy.step} onClick={() => change(stepForward)}><StepForward size={18} aria-hidden /><span>0.1 s</span></button>
      <label className="sx-rate"><select aria-label={copy.rate} value={experiment.rate} onChange={(event) => { const rate = Number(event.target.value); change((e) => setRate(e, rate)); }}>
        {RATES.map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
      </select></label>
      <button type="button" className="sx-btn" aria-label={copy.measure} title={copy.measure} aria-pressed={marks !== null} disabled={playing}
        onClick={() => setMarks(marks ? null : [Math.max(0, t - 1), t])}><Ruler size={18} aria-hidden /><span>Δt</span></button>
      <button type="button" className="sx-btn" aria-label={copy.sound} title={copy.sound} aria-pressed={sound} onClick={toggleSound}>{sound ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}</button>
      <button type="button" className="sx-btn" aria-label={tr("走紙", "Paper strip")} title={tr("走紙", "Paper strip")} aria-pressed={paper} onClick={() => { setPaper(!paper); setMarks(null); }}><Rows3 size={18} aria-hidden /><span>{tr("走紙", "Paper")}</span></button>
      <button type="button" className="sx-btn" aria-label={copy.clear} title={copy.clear} onClick={() => { change(clearTrace); setMarks(null); }}><Eraser size={18} aria-hidden /></button>
      <span className="spring-time">t = {t.toFixed(2)} s</span>
    </div>
  );

  const measure = marks && (
    <div className="spring-measure sx-card">
      <p><strong>Δt = {Math.abs(marks[1] - marks[0]).toFixed(2)} s</strong> <span>{copy.measureHint}</span></p>
      {marks[0] !== marks[1] && oscillators.map((o) => {
        const [a, b] = [positionAt(o, marks[0]), positionAt(o, marks[1])];
        return a === null || b === null ? null : <p key={o.id} data-testid="average">{copy.names[o.id]} {tr("平均速度", "average velocity")} Δx/Δt = {((b - a) / (marks[1] - marks[0])).toFixed(3)} m/s</p>;
      })}
      {marks.map((mark, i) => (
        <label key={i}>{i === 0 ? copy.lineA : copy.lineB}
          <input data-param type="range" min={0} max={t} step={0.01} value={mark} onKeyDown={markKey(i)}
            onChange={(event) => { const next: Marks = [marks[0], marks[1]]; next[i] = Number(event.target.value); setMarks(next); }} />
          <output>{mark.toFixed(2)} s　{oscillators.map((o) => {
            const x = positionAt(o, mark);
            return `${copy.names[o.id]} x = ${x === null ? "—" : `${x.toFixed(3)} m`}`;
          }).join("，")}</output>
        </label>
      ))}
    </div>
  );

  const identity = (o: Oscillator) => <><svg width="16" height="16" aria-hidden="true"><Glyph id={o.id} x={8} y={8} size={5} /></svg>{copy.names[o.id]}</>;

  if (secondary.panel) {
    const analysis = secondary.panel === "analysis";
    return (
      <SubView panel={secondary.panel} subject={tr("彈簧振子", "Spring oscillator")} close={() => { secondary.close(); setMarks(null); }} time={<>{transport}{measure}</>}
        state={oscillators.map((o) => `${copy.names[o.id]} m ${fmt(o.m)} kg, k ${fmt(o.k, 1)} N/m`).join("；")}>
        {analysis ? <>
          <div className="sx-transport">
            <label className="sx-rate">{copy.vScale}<select value={scales.v} onChange={(e) => setScales({ ...scales, v: Number(e.target.value) })}>{V_SCALES.map((s) => <option key={s} value={s}>±{s} m/s</option>)}</select></label>
            <label className="sx-rate">{copy.aScale}<select value={scales.a} onChange={(e) => setScales({ ...scales, a: Number(e.target.value) })}>{A_SCALES.map((s) => <option key={s} value={s}>±{s} m/s²</option>)}</select></label>
          </div>
          <div className="sx-card sx-graphs"><TimeGraphs experiment={experiment} copy={copy} scales={scales} marks={marks} onMarks={setMarks} /></div>
          <details className="sx-card"><summary>{tr("力與能量圖", "Force and energy graphs")}（{copy.names[selected.id]}）</summary><ForceEnergyGraphs concept={now} /></details>
          <details className="sx-card"><summary>{tr("定義與導出", "Definitions and derivations")}</summary>{TABS.map((tab) => <DefinitionCard key={tab} tab={tab} />)}</details>
        </> : <>
          {scene(false)}
          <Table caption={tr("各組的系統參數與大小", "Parameters and sizes of each oscillator")}
            columns={[{ q: "m", label: "m (kg)" }, { q: "k", label: "k (N/m)", digits: 1 }, { q: "T", label: "T (s)", digits: 3 }, { q: "A", label: "A (m)", digits: 3 }, { q: "v", label: "vmax (m/s)", digits: 3 }, { q: "a", label: "amax (m/s²)" }, { q: "E", label: "E (J)", digits: 3 }]}
            rows={oscillators.map((o) => { const A = amplitudeNow(o, t) ?? Math.abs(read(o, t).x); const w = Math.sqrt(o.k / o.m); return { name: identity(o), values: [o.m, o.k, period(o), A, w * A, w * w * A, 0.5 * o.k * A * A] }; })} />
          <details className="sx-card"><summary>{tr("單一量比較", "One quantity at a time")}（{copy.names[selected.id]}）</summary>{TABS.map((tab) => <Compare key={tab} tab={tab} concept={now} />)}</details>
        </>}
      </SubView>
    );
  }

  return (
    <div className="sx-grid">
      <div className="sx-main">
        {scene(true)}
        {transport}
        <p className="spring-status" role="status">{status}</p>
        {measure}
        <div className="sx-transport">
          <button type="button" className="sx-btn" onClick={() => change(restartAll)}>{copy.restart}</button>
          <button type="button" className="sx-btn" disabled={oscillators.length >= MAX_OSCILLATORS} onClick={() => change(addOscillator)}><Plus size={16} aria-hidden />{copy.add}</button>
          {oscillators.length > 1 && <button type="button" className="sx-btn" onClick={() => change((e) => removeOscillator(e, selected.id))}><Trash2 size={16} aria-hidden />{copy.remove} {copy.names[selected.id]}</button>}
        </div>
        <div className="sx-chips" role="group" aria-label={copy.layers}>
          <span className="sx-muted">{copy.layers}</span>
          {LAYERS.map((layer) => (
            <button key={layer} type="button" className="sx-btn" aria-pressed={layers.includes(layer)} onClick={() => setLayers(layers.includes(layer) ? layers.filter((l) => l !== layer) : [...layers, layer])}>{copy[layer]}</button>
          ))}
        </div>
        {layers.some((l) => l === "velocity" || l === "acceleration" || l === "force") && <p className="sx-muted">{copy.vectorScale}：v {VECTOR_SCALE.velocity} px = 1 m/s，a {VECTOR_SCALE.acceleration} px = 1 m/s²，F {VECTOR_SCALE.force} px = 1 N</p>}
        {layers.includes("circle") && <p className="sx-muted">{copy.oblique}</p>}
      </div>

      <aside className="sx-side">
        <SecondaryNav panels={["compare", "analysis"]} open={(p) => { play(false); secondary.open(p); }} />
        <section className="sx-card" aria-label={tr("讀值", "Readings")}>
          <div className="sx-scroll"><table className="sx-table spring-table">
            <thead><tr>
              <th scope="col">{copy.body}</th>
              <th scope="col" data-q="x"><Term k="displacement">{typeset(<span>x (m)</span>)}</Term></th>
              <th scope="col" className="q-v" data-q="v"><Term k="velocity">{typeset(<span>v (m/s)</span>)}</Term></th>
              <th scope="col" className="q-a" data-q="a"><Term k="acceleration">{typeset(<span>a (m/s²)</span>)}</Term></th>
              <th scope="col" data-q="A"><Term k="amplitude">{typeset(<span>A (m)</span>)}</Term></th>
            </tr></thead>
            <tbody>
              {oscillators.map((o) => {
                const { x, v } = read(o, t);
                const a = stateAt(o, t)?.a ?? null;
                const A = amplitudeNow(o, t);
                return (
                  <tr key={o.id} aria-selected={o.id === selected.id}>
                    <th scope="row"><button type="button" className="sx-pick" aria-pressed={o.id === selected.id} aria-label={`${tr("選取振子", "Select oscillator")} ${copy.names[o.id]}`} onClick={() => setPicked(o.id)}>{identity(o)}</button></th>
                    <td>{x.toFixed(3)}</td>
                    <td>{v === null ? copy.held : v.toFixed(2)}</td>
                    <td>{a === null ? "—" : a.toFixed(2)}</td>
                    <td>{A === null ? "—" : A.toFixed(3)}{A === 0 ? ` (${copy.still})` : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
          {layers.includes("energy") && oscillators.map((o) => {
            const { x, v } = read(o, t);
            const K = v === null ? null : 0.5 * o.m * v * v;
            return (
              <dl className="spring-energy" key={o.id} aria-label={`${copy.body} ${copy.names[o.id]}`}>
                {([["K", "kinetic", K], ["U", "potential", 0.5 * o.k * x * x]] as const).map(([symbol, id, value]) => (
                  <div key={symbol} data-q={symbol}>
                    <dt>{copy.names[o.id]} <Term k={id}>{typeset(<span>{symbol}</span>)}</Term></dt>
                    <dd><span className={symbol} style={{ width: `${((value ?? 0) / FULL_ENERGY) * 100}%` }} /></dd>
                    <dd>{value === null ? "—" : `${value.toFixed(3)} J`}</dd>
                  </div>
                ))}
              </dl>
            );
          })}
        </section>

        <section className="sx-card" aria-label={tr("方程式與控制", "Equation and controls")}>
          <p className="sx-who">{copy.body} {identity(selected)}</p>
          <div className="sx-seg sx-relations" role="group" aria-label={tr("關係式", "Relation")}>
            {RELATIONS.map((r) => <button key={r} type="button" aria-pressed={relation === r} onClick={() => setRelation(r)}>{relationName(r, tr)}</button>)}
          </div>
          <Equation relation={relation} value={quantities} onChange={equate} />
          <Note>{tr("改 x：暫停，由該位置靜止起算。改 A：保持目前相位，x、v 依比例縮放。只改 m、k：保留目前的 x 與 A。這些是重新設定，不是自然演化。手持中 A 以「在此放手」計。", "Changing x pauses and starts from rest there. Changing A keeps the phase and scales x and v. Changing only m or k keeps x and A. These are new settings, not natural motion. While held, A means “if released here”.")}</Note>
          <details><summary>{tr("定義與導出", "Definition and derivation")}</summary><DefinitionCard tab={TAB_OF[relation]} /></details>
          {relation !== "system" && <details>
            <summary>{copy.mass}、{copy.stiffness}</summary>
            {(["m", "k"] as const).map((q) => (
              <label key={q} className="sx-plain">{q === "m" ? copy.mass : copy.stiffness} {q} = {fmt(selected[q], q === "m" ? 2 : 1)} {q === "m" ? "kg" : "N/m"}
                <input data-param type="range" {...(q === "m" ? MASS : STIFFNESS)} value={selected[q]} aria-label={`${q === "m" ? copy.mass : copy.stiffness} ${q} ${copy.names[selected.id]}`} onChange={(e) => { const value = Number(e.target.value); change((ex) => setSystem(ex, selected.id, { [q]: value })); }} /></label>
            ))}
          </details>}
          <InitialConditions key={selected.id} oscillator={selected} copy={copy} onApply={(x0, v0) => change((e) => applyInitial(e, selected.id, x0, v0))} />
        </section>
        <Note>{copy.hint}</Note>
      </aside>
    </div>
  );
}
