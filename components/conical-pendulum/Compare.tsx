"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { solveConical, type Setup, type Solution } from "@/lib/science/conicalPendulum";
import { MAX_DT } from "@/models/conical-pendulum";
import { compareOffsets } from "@/models/conical-scales";
import { useT } from "@/components/circular-motion/explore/locale";
import { usePlayLoop } from "@/components/periodic/TimeBar";
import { Preset } from "@/components/spring-oscillator/ported/secondary";
import PendulumStage from "./PendulumStage";
import { DEG, INFO, numbers, show, type Q } from "./quantities";
import { S } from "./Symbol";

const at = (length: number, mass: number, drive: Setup["drive"]): Setup => ({ length, mass, drive });
/** Each group shares something and changes one thing. */
const GROUPS = {
  omega: { name: ["同角速度・不同繩長", "Same ω, other lengths"], shared: ["ω = 4.50 rad/s、m = 0.50 kg", "ω = 4.50 rad/s, m = 0.50 kg"], setups: [0.6, 1, 1.6].map((L) => at(L, 0.5, { kind: "omega", omega: 4.5 })) },
  angle: { name: ["同擺角・不同繩長", "Same θ, other lengths"], shared: ["θ = 40°、m = 0.50 kg", "θ = 40°, m = 0.50 kg"], setups: [0.5, 1, 1.8].map((L) => at(L, 0.5, { kind: "angle", theta: 40 * DEG })) },
  mass: { name: ["同繩長同擺角・不同質量", "Same L and θ, other masses"], shared: ["L = 1.00 m、θ = 40°", "L = 1.00 m, θ = 40°"], setups: [0.2, 0.5, 1.5].map((m) => at(1, m, { kind: "angle", theta: 40 * DEG })) },
  own: { name: ["目前與固定參考", "Current and pinned"], shared: null, setups: [] as Setup[] },
} as const;
export type Group = keyof typeof GROUPS;
const COLORS = ["var(--st-ink)", "var(--st-angle)", "var(--st-h)"];
const ROWS: Q[] = ["L", "m", "theta", "w", "T", "R", "h", "FT"];

export default function Compare({ setup, reference, pin, group, setGroup }: {
  setup: Setup; reference: Setup; pin: () => void; group: Group; setGroup: (g: Group) => void;
}) {
  const tr = useT();
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  usePlayLoop(playing, (elapsed) => setTime((t) => t + Math.min(elapsed, MAX_DT) * 0.5), () => setPlaying(false));
  const chosen = GROUPS[group];
  const solutions: Solution[] = (group === "own" ? [reference, setup] : chosen.setups).map(solveConical);
  const offsets = compareOffsets(solutions);
  const names = group === "own" ? [tr("參考", "Pinned"), tr("目前", "Current")] : [tr("甲", "A"), tr("乙", "B"), tr("丙", "C")];
  return (
    <>
      <div className="sx-seg" role="group" aria-label={tr("比較方式", "Comparison")}>
        {(Object.keys(GROUPS) as Group[]).map((g) => <button key={g} type="button" aria-pressed={g === group} onClick={() => { setGroup(g); setTime(0); }}>{tr<string>(GROUPS[g].name[0], GROUPS[g].name[1])}</button>)}
      </div>
      <p>
        {chosen.shared ? <>{tr("共用：", "Shared: ")}{tr<string>(chosen.shared[0], chosen.shared[1])}<Preset>{tr("不跟隨目前模型", "not following the current model")}</Preset></>
          : <>{tr("跟隨目前模型，和固定的參考並列。", "The current model beside a pinned reference.")} <button type="button" className="sx-btn" onClick={pin}>{tr("固定目前為參考", "Pin the current setup")}</button></>}
      </p>
      <PendulumStage id="conical-compare" initialView="side" layers={["orbit", "length"]} tags={names}
        rigs={solutions.map((solution, i) => ({ solution, phase: offsets[i] + (solution.omega ?? 0) * time, color: COLORS[i] }))} />
      {offsets.some(Boolean) && <p className="sx-muted" data-testid="offset-note">{tr("形狀相同的擺會重疊，這裡把方位角錯開 120° 只為看清。", "Pendulums of the same shape would overlap, so they are set 120° apart to be seen.")}</p>}
      <div className="sx-transport sx-timectl">
        <button type="button" className="sx-btn sx-play" onClick={() => setPlaying(!playing)}>{playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}{playing ? tr("暫停", "Pause") : tr("播放", "Play")}</button>
        <span>t = {time.toFixed(2)} s · 0.5×</span>
      </div>
      <div className="cp-scroll" tabIndex={0} role="region" aria-label={tr("比較數值", "Compared values")}>
        <table className="sx-table" data-testid="compare-table">
          <thead><tr><th scope="col">{tr("物理量", "Quantity")}</th>{solutions.map((_, i) => <th key={i} scope="col">{names[i]}</th>)}</tr></thead>
          <tbody>
            {ROWS.map((id) => <tr key={id}><th scope="row">{tr(...INFO[id].name)} <S id={id} /></th>{solutions.map((s, i) => <td key={i}>{show(id, numbers(s)[id])}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </>
  );
}
