"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { AMPLITUDE_MAX, MASS, STIFFNESS, angularFrequency } from "@/lib/science/springOscillator";
import {
  CONCEPT_RATES, CONCEPT_T_MAX, conceptState, place, seek, setAmplitude, setPhase, setSystem, type Concept,
} from "@/models/spring-concept";
import { A_SCALES, TABS, V_SCALES, type Tab } from "@/models/spring-oscillator-serialization";
import ConceptFigure, { PERIOD_PRESETS } from "./ConceptFigure";
import Equation, { type Change } from "./Equations";
import Graph, { type Series } from "./Graph";
import { Term } from "./ported/explain";
import { useT, type Pick } from "@/components/circular-motion/explore/locale";
import { ParamSlider, fmt } from "./ported/parts";
import { SecondaryNav, SubView, Preset, useSecondary } from "./ported/secondary";
import { typed, typeset } from "./ported/typeset";
import { angleText, useAngleUnit } from "./settings";
import { Q } from "./visual";
import { GLOSSARY, type TermId } from "./glossary";

const tabName = (tab: Tab, tr: Pick) => ({
  displacement: tr("位移・振幅・相位", "Displacement"), force: tr("彈力・彈力常數", "Force and k"), period: tr("週期・頻率", "Period"),
  motion: tr("速度・加速度", "Velocity, acceleration"), energy: tr("能量", "Energy"),
})[tab];

interface Def { terms: TermId[]; definition: string; relation: string; derived: string }
const definitions = (tr: Pick): Record<Tab, Def> => ({
  displacement: {
    terms: ["displacement", "amplitude", "phaseConstant", "referenceCircle"],
    definition: tr("位移 x：滑塊相對平衡位置的有向位置（m）。振幅 A：離平衡位置的最大距離（m）。相位 θ：目前位於一次往復中的哪裡（rad）。", "Displacement x: signed position from equilibrium (m). Amplitude A: greatest distance from equilibrium (m). Phase θ: where in the cycle the motion is (rad)."),
    relation: tr("本模型：x = A cos θ，θ = ωt + φ。", "In this model: x = A cos θ, θ = ωt + φ."),
    derived: tr("由目前狀態：A = √(x² + (v/ω)²)。參考圓上的點投影到軌道上就是滑塊位置。", "From the present state: A = √(x² + (v/ω)²). The point on the reference circle projects onto the block."),
  },
  force: {
    terms: ["force", "springConstant", "equilibrium"],
    definition: tr("彈力 F：彈簧作用在滑塊上的力（N）。彈力常數 k：每伸長或壓縮 1 m 所需的力（N/m）。", "Restoring force F: the spring's force on the block (N). Spring constant k: force needed per metre of stretch or compression (N/m)."),
    relation: tr("虎克定律：F = −kx。負號表示力指向平衡位置。", "Hooke's law: F = −kx. The sign says the force points to equilibrium."),
    derived: tr("F–x 圖是過原點、斜率 −k 的直線。k 是彈簧的性質，不隨 x 改變。", "The F–x graph is a line through the origin with slope −k. k belongs to the spring and does not change with x."),
  },
  period: {
    terms: ["period", "frequency", "angularFrequency"],
    definition: tr("週期 T：完成一次往復的時間（s）。頻率 f：每秒往復次數（Hz）。角頻率 ω：相位每秒增加的角度（rad/s）。", "Period T: time for one cycle (s). Frequency f: cycles per second (Hz). Angular frequency ω: phase gained per second (rad/s)."),
    relation: tr("定義上的關係：f = 1/T，ω = 2πf。", "By definition: f = 1/T, ω = 2πf."),
    derived: tr("由 mẍ = −kx 導出：ω = √(k/m)，T = 2π√(m/k)。與振幅無關。", "Derived from mẍ = −kx: ω = √(k/m), T = 2π√(m/k). Independent of the amplitude."),
  },
  motion: {
    terms: ["velocity", "acceleration", "shm"],
    definition: tr("速度 v：位移的變化率（m/s）。加速度 a：速度的變化率（m/s²）。平均速度 = Δx/Δt。", "Velocity v: rate of change of displacement (m/s). Acceleration a: rate of change of velocity (m/s²). Average velocity = Δx/Δt."),
    relation: tr("簡諧運動：a = −ω²x。", "Simple harmonic motion: a = −ω²x."),
    derived: tr("v = −ωA sin θ；平衡位置速率最大，vmax = ωA；端點加速度量值最大。", "v = −ωA sin θ; speed is greatest at equilibrium, vmax = ωA; acceleration is greatest at the ends."),
  },
  energy: {
    terms: ["kinetic", "potential"],
    definition: tr("動能 K：因運動而有的能量。彈力位能 U：彈簧形變儲存的能量。總能量 E = K + U（J）。", "Kinetic energy K: energy of motion. Elastic potential energy U: energy stored by deforming the spring. Total E = K + U (J)."),
    relation: tr("K = ½mv²，U = ½kx²。", "K = ½mv², U = ½kx²."),
    derived: tr("無摩擦時 E = ½kA² 固定。固定 x 與 A 而改 m：U、E、K 不變，v 改變；改 k：U、E、K 都改變。", "Without friction E = ½kA² is constant. With x and A fixed, changing m leaves U, E, K and changes v; changing k changes U, E and K."),
  },
});

function DefinitionCard({ tab }: { tab: Tab }) {
  const tr = useT();
  const d = definitions(tr)[tab];
  return typeset(
    <section className="sx-card" aria-label={tr("物理量定義", "Definitions")}>
      <p className="sx-kind">{tr("定義", "Definition")}</p><p>{d.definition}</p>
      <p className="sx-kind">{tr("模型關係式", "Model relation")}</p><p>{d.relation}</p>
      <details><summary>{tr("導出", "Derived")}</summary><p>{d.derived}</p></details>
      <p className="sx-terms">{d.terms.map((t) => <Term key={t} k={t}><TermName id={t} /></Term>)}</p>
    </section>
  );
}
function TermName({ id }: { id: TermId }) {
  const tr = useT();
  return <>{tr(GLOSSARY["zh-TW"][id].name, GLOSSARY.en[id].name)}</>;
}

interface Props {
  concept: Concept; setConcept: Dispatch<SetStateAction<Concept>>; tab: Tab; setTab: (t: Tab) => void;
  playing: boolean; setPlaying: (p: boolean) => void; scales: { v: number; a: number }; setScales: (s: { v: number; a: number }) => void;
}

export default function Concepts({ concept, setConcept, tab, setTab, playing, setPlaying, scales, setScales }: Props) {
  const tr = useT();
  const unit = useAngleUnit();
  const [rate, setRate] = useState(1);
  const [dt, setDt] = useState(0);
  const [observing, setObserving] = useState(false);
  const [motion, setMotion] = useState<"vmax" | "accel">("vmax");
  const secondary = useSecondary();
  const s = conceptState(concept);

  useEffect(() => {
    if (!playing) return;
    let frame = 0, previous: number | null = null;
    const loop = (now: number) => {
      const elapsed = previous === null ? 0 : Math.min(0.05, (now - previous) / 1000);
      previous = now;
      setConcept((c) => {
        const t = conceptState(c).t + elapsed * rate;
        if (t >= CONCEPT_T_MAX) setPlaying(false);
        return seek(c, t);
      });
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const hidden = () => { if (document.hidden) setPlaying(false); };
    document.addEventListener("visibilitychange", hidden);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", hidden); };
  }, [playing, rate, setConcept, setPlaying]);

  const onPlace = (x: number) => { setPlaying(false); setConcept((c) => place(c, x)); };
  const apply = (change: Change) => {
    setConcept((c) => {
      let next = setSystem(c, change);
      if (change.x !== undefined) next = place(next, change.x);
      if (change.A !== undefined) next = setAmplitude(next, change.A);
      return next;
    });
    if (change.x !== undefined) setPlaying(false);
  };
  const scrub = (t: number) => { setPlaying(false); setConcept((c) => seek(c, t)); };
  const toggle = () => { if (!playing && s.t >= CONCEPT_T_MAX - 1e-6) setConcept((c) => seek(c, 0)); setPlaying(!playing); };

  const value = { m: concept.m, k: concept.k, x: s.x, A: concept.A };
  const time = (
    <section className="sx-card sx-time sx-timectl" aria-label={tr("時間", "Time")}>
      <div className="sx-transport">
        <button type="button" className="sx-btn" aria-label={tr("重設時間", "Reset time")} onClick={() => scrub(0)}><RotateCcw size={18} aria-hidden /></button>
        <button type="button" className="sx-btn" aria-label={tr("後退 0.1 秒", "Back 0.1 s")} onClick={() => scrub(s.t - 0.1)}><ChevronLeft size={18} aria-hidden /></button>
        <button type="button" className="sx-btn sx-play" onClick={toggle}>{playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}{playing ? tr("暫停", "Pause") : tr("播放", "Play")}</button>
        <button type="button" className="sx-btn" aria-label={tr("前進 0.1 秒", "Forward 0.1 s")} onClick={() => scrub(s.t + 0.1)}><ChevronRight size={18} aria-hidden /></button>
        <label className="sx-rate">{tr("倍率", "Speed")}<select aria-label={tr("播放倍率", "Playback speed")} value={rate} onChange={(e) => setRate(Number(e.target.value))}>{CONCEPT_RATES.map((r) => <option key={r} value={r}>{r}×</option>)}</select></label>
      </div>
      <div className="sx-track-row">
        <span>{tr("時間", "Time")} t</span>
        <input data-param type="range" min={0} max={CONCEPT_T_MAX} step={0.01} value={s.t} aria-label={tr("時間 t", "Time t")} aria-valuetext={`${fmt(s.t)} s`} onChange={(e) => scrub(Number(e.target.value))} />
        <b data-testid="clock-t">{fmt(s.t)} s</b>
      </div>
      {tab === "motion" && <details open={observing} onToggle={(e) => { const open = e.currentTarget.open; setObserving(open); if (!open) setDt(0); else if (!dt) setDt(0.2); }}>
        <summary>{tr("觀察時間間隔", "Observation interval")} Δt</summary>
        <div className="sx-track-row"><span>Δt</span><input data-param type="range" min={0} max={2} step={0.01} value={dt} aria-label={tr("時間間隔 Δt", "Time interval Δt")} onChange={(e) => setDt(Number(e.target.value))} /><b>{fmt(dt)} s</b></div>
        {dt > 0 && <p data-testid="average">{typeset(`Δx = ${fmt(s.x - concept.A * Math.cos(concept.theta - s.w * dt), 3)} m　${tr("平均速度", "average velocity")} Δx/Δt = ${fmt((s.x - concept.A * Math.cos(concept.theta - s.w * dt)) / dt, 3)} m/s　${tr("瞬時", "instantaneous")} v = ${fmt(s.v, 3)} m/s`)}</p>}
      </details>}
    </section>
  );

  const controls = (
    <section className="sx-card" aria-label={tr("方程式與控制", "Equation and controls")}>
      {tab === "displacement" && <div className="sx-equation">
        <p className="sx-formula-main"><span><var className="sx-sym">x</var> = <var className="sx-sym">A</var> cos(<var className="sx-sym">ω</var><var className="sx-sym">t</var> + <var className="sx-sym">φ</var>)</span></p>
        <p className="sx-subst" data-testid="eq-x"><b>{typeset(`${fmt(s.x, 3)} m`)}</b> {concept.A > 0 && <>≈ {typeset(`${fmt(concept.A, 3)} m × cos(${angleText(concept.theta, unit)})`)}</>}</p>
        <ParamSlider q="x" name={tr("位移", "displacement")} label={tr("位移 x", "Displacement x")} value={s.x} min={-AMPLITUDE_MAX} max={AMPLITUDE_MAX} step={0.001} text={`${fmt(s.x, 3)} m`} onChange={onPlace} />
        <ParamSlider q="A" name={tr("振幅", "amplitude")} label={tr("振幅 A", "Amplitude A")} value={concept.A} min={0} max={AMPLITUDE_MAX} step={0.001} text={`${fmt(concept.A, 3)} m`} onChange={(A) => apply({ A })} />
        <ParamSlider q="phase" name={tr("相位常數", "phase constant")} label={tr("相位常數 φ", "Phase constant φ")} value={concept.phi} min={-Math.PI} max={Math.PI} step={0.01} text={concept.A > 0 ? angleText(concept.phi, unit) : "—"} onChange={(phi) => setConcept((c) => setPhase(c, phi))} />
      </div>}
      {tab === "force" && <Equation relation="force" value={value} onChange={apply} />}
      {tab === "period" && <Equation relation="system" value={value} onChange={apply} />}
      {tab === "motion" && <>
        <div className="sx-seg" role="group" aria-label={tr("關係式", "Relation")}>
          <button type="button" aria-pressed={motion === "vmax"} onClick={() => setMotion("vmax")}>{tr("最大速率", "Top speed")}</button>
          <button type="button" aria-pressed={motion === "accel"} onClick={() => setMotion("accel")}>{tr("加速度", "Acceleration")}</button>
        </div>
        <Equation key={motion} relation={motion} value={value} onChange={apply} />
      </>}
      {tab === "energy" && <Equation relation="energy" value={value} onChange={apply} />}
      <dl className="sx-now">
        {(tab === "energy" ? [["x", s.x, "m"], ["v", s.v, "m/s"], ["K", s.K, "J"], ["U", s.U, "J"]] : [["x", s.x, "m"], ["v", s.v, "m/s"], ["a", s.a, "m/s²"], ["F", s.F, "N"]]).map(([name, v, u]) => (
          <div key={name as string}><dt>{typeset(<span>{name as string}</span>)}</dt><dd data-testid={`now-${name}`}>{fmt(v as number, 3)} {u as string}</dd></div>
        ))}
      </dl>
      <p className="sx-muted" data-testid="reconfigure">{tr("拖動滑塊或改 x：以該位置由靜止重新起算（A、φ、t 重設）。改 m、k：換成另一個系統，保留目前的 x、A 與 t，φ 隨之改變。都不是運動過程。", "Dragging the block or changing x restarts from rest there (A, φ and t reset). Changing m or k switches to another system, keeping x, A and t, so φ changes. Neither is motion.")}</p>
    </section>
  );

  if (secondary.panel) {
    return (
      <SubView panel={secondary.panel} subject={tabName(tab, tr)} close={secondary.close} time={time}
        state={typeset(<span>m = {fmt(concept.m)} kg, k = {fmt(concept.k, 1)} N/m, A = {fmt(concept.A, 3)} m</span>)}
        controls={<>
          <ParamSlider q="m" name={tr("質量", "mass")} label={tr("質量 m", "Mass m")} value={concept.m} min={MASS.min} max={MASS.max} step={0.01} text={`${fmt(concept.m)} kg`} onChange={(m) => apply({ m })} />
          <ParamSlider q="k" name={tr("彈力常數", "spring constant")} label={tr("彈力常數 k", "Spring constant k")} value={concept.k} min={STIFFNESS.min} max={STIFFNESS.max} step={0.1} text={`${fmt(concept.k, 1)} N/m`} onChange={(k) => apply({ k })} />
          <ParamSlider q="A" name={tr("振幅", "amplitude")} label={tr("振幅 A", "Amplitude A")} value={concept.A} min={0} max={AMPLITUDE_MAX} step={0.001} text={`${fmt(concept.A, 3)} m`} onChange={(A) => apply({ A })} />
        </>}>
        {secondary.panel === "compare"
          ? <Compare tab={tab} concept={concept} />
          : <Analysis tab={tab} concept={concept} scales={scales} setScales={setScales} />}
      </SubView>
    );
  }

  return (
    <>
      <div className="sx-seg sx-concepts" role="group" aria-label={tr("物理量", "Quantities")}>
        {TABS.map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{tabName(t, tr)}</button>)}
      </div>
      <div className="sx-grid">
        <div className="sx-main">
          <ConceptFigure tab={tab} concept={concept} dt={observing ? dt : 0} onPlace={onPlace} />
          {time}
        </div>
        <aside className="sx-side">
          <SecondaryNav panels={["compare", "analysis"]} open={(p) => { setPlaying(false); secondary.open(p); }} />
          {controls}
          <DefinitionCard tab={tab} />
        </aside>
      </div>
    </>
  );
}

/** One quantity per column; the bar under a number is its share of that column's largest size. */
export function Table({ caption, columns, rows }: { caption: string; columns: { q: string; label: string; digits?: number }[]; rows: { name: React.ReactNode; values: number[] }[] }) {
  const max = columns.map((_, i) => Math.max(...rows.map((r) => Math.abs(r.values[i])), 1e-12));
  return (
    <div className="sx-scroll"><table className="sx-table">
      <caption>{typeset(<span>{caption}</span>)}</caption>
      <thead><tr><td />{columns.map((c) => <th key={c.label} scope="col" className={`q-${c.q}`} data-q={c.q}>{typeset(<span>{c.label}</span>)}</th>)}</tr></thead>
      <tbody>
        {rows.map((row, j) => <tr key={j}><th scope="row">{row.name}</th>
          {row.values.map((v, i) => <td key={i}>{fmt(v, columns[i].digits ?? 2)}<span className="sx-mag" aria-hidden><i className={`q-${columns[i].q}`} style={{ width: `${(Math.abs(v) / max[i]) * 100}%` }} /></span></td>)}
        </tr>)}
      </tbody>
    </table></div>
  );
}

function CompareView({ tab, concept }: { tab: Tab; concept: Concept }) {
  const tr = useT();
  const s = conceptState(concept);
  const current = tr("目前", "Current");
  const at = (over: Partial<Concept>) => conceptState({ ...concept, ...over });
  if (tab === "force") return <><Preset>k = 4, 12, 36 N/m</Preset>
    <Table caption={tr(`同一位移 x = ${fmt(s.x, 3)} m`, `Same displacement x = ${fmt(s.x, 3)} m`)} columns={[{ q: "k", label: "k (N/m)", digits: 1 }, { q: "F", label: "F (N)" }]}
      rows={[concept.k, 4, 12, 36].map((k, i) => ({ name: i ? `k = ${k}` : current, values: [k, -k * s.x] }))} /></>;
  if (tab === "period") return <><Preset>(0.1 kg, 12 N/m), (0.4 kg, 3 N/m)</Preset>
    <Table caption={tr("同一振幅下的週期", "Periods at one amplitude")} columns={[{ q: "m", label: "m (kg)" }, { q: "k", label: "k (N/m)", digits: 1 }, { q: "T", label: "T (s)", digits: 3 }, { q: "T", label: "f (Hz)", digits: 3 }, { q: "w", label: "ω (rad/s)" }]}
      rows={[{ m: concept.m, k: concept.k }, ...PERIOD_PRESETS].map((o, i) => { const r = at(o); return { name: i ? tr("例示", "Fixed") : current, values: [o.m, o.k, r.T, r.f, r.w] }; })} /></>;
  if (tab === "displacement") return <><Preset>φ = 0, π/2, π</Preset>
    <Table caption={tr(`同一時刻 t = ${fmt(s.t)} s`, `Same instant t = ${fmt(s.t)} s`)} columns={[{ q: "phase", label: "φ (rad)" }, { q: "x", label: "x (m)", digits: 3 }, { q: "v", label: "v (m/s)", digits: 3 }]}
      rows={[concept.phi, 0, Math.PI / 2, Math.PI].map((phi, i) => { const r = at({ phi, theta: concept.theta - concept.phi + phi }); return { name: i ? tr("例示", "Fixed") : current, values: [phi, r.x, r.v] }; })} /></>;
  const amplitudes = [concept.A, 0.05, 0.1, 0.2];
  return <><Preset>A = 0.05, 0.10, 0.20 m</Preset>
    {tab === "motion"
      ? <Table caption={tr("同一 m、k：週期相同，最大值與 A 成正比", "Same m and k: same period, maxima proportional to A")} columns={[{ q: "A", label: "A (m)", digits: 3 }, { q: "T", label: "T (s)", digits: 3 }, { q: "v", label: "vmax (m/s)", digits: 3 }, { q: "a", label: "amax (m/s²)" }]}
        rows={amplitudes.map((A, i) => ({ name: i ? tr("例示", "Fixed") : current, values: [A, s.T, s.w * A, s.w * s.w * A] }))} />
      : <Table caption={tr("同一 k：總能量與 A² 成正比，與 m 無關", "Same k: total energy goes as A², whatever m is")} columns={[{ q: "A", label: "A (m)", digits: 3 }, { q: "E", label: "E (J)", digits: 3 }, { q: "v", label: "vmax (m/s)", digits: 3 }]}
        rows={amplitudes.map((A, i) => ({ name: i ? tr("例示", "Fixed") : current, values: [A, 0.5 * concept.k * A * A, s.w * A] }))} />}</>;
}
const Compare = typed(CompareView);

function Analysis({ tab, concept, scales, setScales }: { tab: Tab; concept: Concept; scales: { v: number; a: number }; setScales: (s: { v: number; a: number }) => void }) {
  const tr = useT();
  const s = conceptState(concept);
  const [full, setFull] = useState(0.8);
  const start = Math.min(CONCEPT_T_MAX - 6, Math.floor(s.t / 6) * 6);
  const x: [number, number] = [start, start + 6];
  const phase = (t: number) => s.w * t + concept.phi;
  const xt = (o: { m: number; k: number }) => (t: number) => concept.A * Math.cos(angularFrequency(o) * t + concept.phi);
  const pos: Series = { q: "x", label: "x (m)", color: Q.neutral, at: xt(concept) };
  const vel: Series = { q: "v", label: "v (m/s)", color: Q.velocity, at: (t) => -concept.A * s.w * Math.sin(phase(t)) };
  const acc: Series = { q: "a", label: "a (m/s²)", color: Q.acceleration, dash: "7 4", at: (t) => -concept.A * s.w * s.w * Math.cos(phase(t)) };
  const K: Series = { q: "K", label: "K (J)", color: Q.kinetic, at: (t) => s.E * Math.sin(phase(t)) ** 2 };
  const U: Series = { q: "U", label: "U (J)", color: Q.potential, dash: "7 4", at: (t) => s.E * Math.cos(phase(t)) ** 2 };
  const E: Series = { q: "E", label: "E (J)", color: Q.neutral, dash: "2 4", at: () => s.E };
  const t = tr("t (s)", "t (s)");
  const scale = (key: "v" | "a", options: readonly number[], unit: string) => (
    <label className="sx-rate">{key} {tr("刻度", "scale")}<select value={scales[key]} onChange={(e) => setScales({ ...scales, [key]: Number(e.target.value) })}>{options.map((o) => <option key={o} value={o}>±{o} {unit}</option>)}</select></label>
  );
  const derivation = {
    displacement: [tr("x = A cos(ωt + φ) 是 mẍ = −kx 的解。φ 由起始條件決定：cos φ = x₀/A，sin φ = −v₀/(ωA)。", "x = A cos(ωt + φ) solves mẍ = −kx. The starting conditions fix φ: cos φ = x₀/A, sin φ = −v₀/(ωA).")],
    force: [tr("合力只有彈力，所以 ma = F = −kx。同一時刻 F–t 與 x–t 反相。", "The net force is the spring force, so ma = F = −kx. F–t and x–t are in antiphase.")],
    period: [tr("把 x = A cos(ωt) 代入 mẍ = −kx 得 mω² = k，因此 ω = √(k/m)、T = 2π/ω。A 在兩邊消去。", "Putting x = A cos(ωt) into mẍ = −kx gives mω² = k, so ω = √(k/m) and T = 2π/ω. A cancels.")],
    motion: [tr("v = dx/dt = −ωA sin(ωt + φ)；a = dv/dt = −ω²x。v 比 x 超前四分之一週期。", "v = dx/dt = −ωA sin(ωt + φ); a = dv/dt = −ω²x. v leads x by a quarter period.")],
    energy: [tr("K + U = ½mω²A² sin²θ + ½kA² cos²θ = ½kA²。K 與 U 的週期是 T/2。", "K + U = ½mω²A² sin²θ + ½kA² cos²θ = ½kA². K and U repeat every T/2.")],
  }[tab];
  return (
    <>
      {tab === "motion" && <div className="sx-transport">{scale("v", V_SCALES, "m/s")}{scale("a", A_SCALES, "m/s²")}</div>}
      {tab === "energy" && <div className="sx-transport"><label className="sx-rate">E {tr("刻度", "scale")}<select value={full} onChange={(e) => setFull(Number(e.target.value))}>{[0.2, 0.8].map((o) => <option key={o} value={o}>0–{o} J</option>)}</select></label></div>}
      <div className="sx-graph-grid">
      {tab === "period"
        ? <Graph series={[pos, ...PERIOD_PRESETS.map((o, i) => ({ q: "x", label: `${tr("例示", "fixed")} ${o.m} kg, ${o.k} N/m`, color: Q.guide, dash: i ? "2 4" : "9 5", at: xt(o) }))]} x={x} y={[-0.2, 0.2]} xLabel={t} yLabel="x (m)" cursor={s.t} />
        : tab !== "energy" && <Graph series={[pos]} x={x} y={[-0.2, 0.2]} xLabel={t} yLabel="x (m)" cursor={s.t} />}
      {tab === "force" && <Graph series={[{ q: "F", label: "F (N)", color: Q.force, at: (at) => -concept.k * pos.at(at) }]} x={x} y={[-8, 8]} xLabel={t} yLabel="F (N)" cursor={s.t} />}
      {tab === "motion" && <>
        <Graph series={[vel]} x={x} y={[-scales.v, scales.v]} xLabel={t} yLabel="v (m/s)" cursor={s.t} />
        <Graph series={[acc]} x={x} y={[-scales.a, scales.a]} xLabel={t} yLabel="a (m/s²)" cursor={s.t} />
      </>}
      {tab === "energy" && <>
        <Graph series={[K, U, E]} x={x} y={[0, full]} xLabel={t} yLabel="E (J)" cursor={s.t} />
        <Graph series={[{ ...K, at: (at) => (Math.abs(at) > concept.A + 1e-9 ? NaN : Math.max(0, s.E - 0.5 * concept.k * at * at)) }, { ...U, at: (at) => 0.5 * concept.k * at * at }, E]} x={[-0.2, 0.2]} y={[0, full]} xLabel="x (m)" yLabel="E (J)" />
        <p className="sx-muted">{typeset(tr(`U–x 與 E 相交處 x = ±A = ±${fmt(concept.A, 3)} m 是折返點；振子到不了 |x| > A，該處沒有 K。`, `U meets E at x = ±A = ±${fmt(concept.A, 3)} m, the turning points; the oscillator never reaches |x| > A, so there is no K there.`))}</p>
      </>}
      </div>
      {typeset(<section className="sx-card"><p className="sx-kind">{tr("導出", "Derivation")}</p>{derivation.map((d) => <p key={d}>{d}</p>)}</section>)}
    </>
  );
}
