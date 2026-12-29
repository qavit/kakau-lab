"use client";

/* Definitions, single-quantity comparisons and graphs, shown inside the workspace and its secondary views. */
import { useState } from "react";
import { conceptState, type Concept } from "@/models/spring-concept";
import type { Tab } from "@/models/spring-oscillator-serialization";
import Graph, { type Series } from "./Graph";
import { Term } from "./ported/explain";
import { useT, type Pick } from "@/components/circular-motion/explore/locale";
import { fmt } from "./ported/parts";
import { Preset } from "./ported/secondary";
import { typed, typeset } from "./ported/typeset";
import { Q } from "./visual";
import { GLOSSARY, type TermId } from "./glossary";

/** The period comparison keeps two fixed oscillators beside the reader's own. */
const PERIOD_PRESETS = [{ m: 0.1, k: 12 }, { m: 0.4, k: 3 }] as const;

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

/** Definition, model relation and derivation of one group of quantities. */
export function DefinitionCard({ tab }: { tab: Tab }) {
  const tr = useT();
  const d = definitions(tr)[tab];
  return typeset(
    <section className="sx-definition" aria-label={tr("物理量定義", "Definitions")}>
      <p className="sx-kind">{tr("定義", "Definition")}</p><p>{d.definition}</p>
      <p className="sx-kind">{tr("模型關係式", "Model relation")}</p><p>{d.relation}</p>
      <p className="sx-kind">{tr("導出", "Derived")}</p><p>{d.derived}</p>
      <p className="sx-terms">{d.terms.map((t) => <Term key={t} k={t}><TermName id={t} /></Term>)}</p>
    </section>
  );
}
function TermName({ id }: { id: TermId }) {
  const tr = useT();
  return <>{tr(GLOSSARY["zh-TW"][id].name, GLOSSARY.en[id].name)}</>;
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

function SingleCompare({ tab, concept }: { tab: Tab; concept: Concept }) {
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
    <Table caption={tr("同一時刻", "Same instant")} columns={[{ q: "phase", label: "φ (rad)" }, { q: "x", label: "x (m)", digits: 3 }, { q: "v", label: "v (m/s)", digits: 3 }]}
      rows={[concept.phi, 0, Math.PI / 2, Math.PI].map((phi, i) => { const r = at({ phi, theta: concept.theta - concept.phi + phi }); return { name: i ? tr("例示", "Fixed") : current, values: [phi, r.x, r.v] }; })} /></>;
  const amplitudes = [concept.A, 0.05, 0.1, 0.2];
  return <><Preset>A = 0.05, 0.10, 0.20 m</Preset>
    {tab === "motion"
      ? <Table caption={tr("同一 m、k：週期相同，最大值與 A 成正比", "Same m and k: same period, maxima proportional to A")} columns={[{ q: "A", label: "A (m)", digits: 3 }, { q: "T", label: "T (s)", digits: 3 }, { q: "v", label: "vmax (m/s)", digits: 3 }, { q: "a", label: "amax (m/s²)" }]}
        rows={amplitudes.map((A, i) => ({ name: i ? tr("例示", "Fixed") : current, values: [A, s.T, s.w * A, s.w * s.w * A] }))} />
      : <Table caption={tr("同一 k：總能量與 A² 成正比，與 m 無關", "Same k: total energy goes as A², whatever m is")} columns={[{ q: "A", label: "A (m)", digits: 3 }, { q: "E", label: "E (J)", digits: 3 }, { q: "v", label: "vmax (m/s)", digits: 3 }]}
        rows={amplitudes.map((A, i) => ({ name: i ? tr("例示", "Fixed") : current, values: [A, 0.5 * concept.k * A * A, s.w * A] }))} />}</>;
}
export const Compare = typed(SingleCompare);

/** Graphs of the force and the energies over the next six seconds of one motion. */
export function ForceEnergyGraphs({ concept }: { concept: Concept }) {
  const tr = useT();
  const s = conceptState(concept);
  const [full, setFull] = useState(0.8);
  const x: [number, number] = [0, 6];
  const phase = (at: number) => s.w * at + concept.phi;
  const K: Series = { q: "K", label: "K (J)", color: Q.kinetic, at: (at) => s.E * Math.sin(phase(at)) ** 2 };
  const U: Series = { q: "U", label: "U (J)", color: Q.potential, dash: "7 4", at: (at) => s.E * Math.cos(phase(at)) ** 2 };
  const E: Series = { q: "E", label: "E (J)", color: Q.neutral, dash: "2 4", at: () => s.E };
  const t = tr("由目前狀態起 t (s)", "t from now (s)");
  return (
    <>
      <div className="sx-transport"><label className="sx-rate">E {tr("刻度", "scale")}<select value={full} onChange={(e) => setFull(Number(e.target.value))}>{[0.2, 0.8].map((o) => <option key={o} value={o}>0–{o} J</option>)}</select></label></div>
      <div className="sx-graph-grid">
        <Graph series={[{ q: "F", label: "F (N)", color: Q.force, at: (at) => -concept.k * concept.A * Math.cos(phase(at)) }]} x={x} y={[-8, 8]} xLabel={t} yLabel="F (N)" cursor={0} />
        <Graph series={[K, U, E]} x={x} y={[0, full]} xLabel={t} yLabel="E (J)" cursor={0} />
        <Graph series={[{ ...K, at: (at) => (Math.abs(at) > concept.A + 1e-9 ? NaN : Math.max(0, s.E - 0.5 * concept.k * at * at)) }, { ...U, at: (at) => 0.5 * concept.k * at * at }, E]} x={[-0.2, 0.2]} y={[0, full]} xLabel="x (m)" yLabel="E (J)" />
      </div>
      <p className="sx-muted">{typeset(tr(`U–x 與 E 相交處 x = ±A = ±${fmt(concept.A, 3)} m 是折返點；振子到不了 |x| > A，該處沒有 K。`, `U meets E at x = ±A = ±${fmt(concept.A, 3)} m, the turning points; the oscillator never reaches |x| > A, so there is no K there.`))}</p>
    </>
  );
}
