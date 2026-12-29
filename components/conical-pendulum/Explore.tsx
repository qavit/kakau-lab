"use client";

import { useState } from "react";
import { solveConical } from "@/lib/science/conicalPendulum";
import { withSetup, type Experiment } from "@/models/conical-pendulum";
import { LAYERS, type Layer } from "@/models/conical-serialization";
import { useT } from "@/components/circular-motion/explore/locale";
import { Note, Term } from "@/components/periodic/explain";
import { criticalOmega } from "@/lib/science/conicalPendulum";
import { show } from "./quantities";
import { SecondaryNav, type Panel } from "@/components/spring-oscillator/ported/secondary";
import Equation, { RELATION_IDS, relationName } from "./Equations";
import { Playground, Readouts, type SetExperiment } from "./shared";
import type { Relation } from "@/models/conical-relations";

export const layerName = (l: Layer, tr: <T>(zh: T, en: T) => T) => ({
  tension: tr("張力", "Tension"), weight: tr("重力", "Weight"), net: tr("合力", "Resultant"), components: tr("分量", "Components"),
  velocity: tr("速度", "Velocity"), acceleration: tr("加速度", "Acceleration"), cone: tr("圓錐面", "Cone"), orbit: tr("軌道", "Orbit"),
  radius: tr("半徑・深度", "R and h"), length: tr("繩長", "Length"), angle: tr("擺角", "Angle"),
})[l];

/** Explanations shown with "Explain", one per relation. */
const RELATION_NOTE: Record<Relation, [string, string]> = {
  rate: ["把角速度降到臨界值以下：沒有圓錐運動，擺球垂下。", "Take the angular speed below the critical value: there is no cone and the bob hangs."],
  period: ["固定擺角改繩長：繩越長、軌道面越低，轉一圈越久。質量不出現在式子裡。", "At a fixed angle a longer string puts the circle lower and each turn takes longer. Mass does not appear."],
  radius: ["固定繩長，拉開擺角：半徑變大，軌道面升高。", "With the string fixed, opening the angle widens the circle and raises its plane."],
  tension: ["作用在擺球上的力只有張力與重力；合力是兩者的和。", "Only tension and weight act on the bob; the resultant is their sum."],
};

export default function Explore({ experiment, setExperiment, layers, setLayers, relation, setRelation, open }: {
  experiment: Experiment; setExperiment: SetExperiment; layers: Layer[]; setLayers: (l: Layer[]) => void;
  relation: Relation; setRelation: (r: Relation) => void; open: (p: Panel) => void;
}) {
  const tr = useT();
  const [more, setMore] = useState(false);
  const toggle = (l: Layer) => setLayers(layers.includes(l) ? layers.filter((x) => x !== l) : [...layers, l]);
  const hanging = solveConical(experiment.setup).kind === "hanging";
  return (
    <div className="sx-grid">
      <div className="sx-main">
        <Playground id="conical" experiment={experiment} setExperiment={setExperiment} layers={layers} />
        <div className="cp-layers" role="group" aria-label={tr("顯示項目", "Shown in the scene")}>
          {LAYERS.map((l) => <button key={l} type="button" className="sx-btn" aria-pressed={layers.includes(l)} onClick={() => toggle(l)}>{layerName(l, tr)}</button>)}
        </div>
        <Note>{tr("力向量共用同一比例，彼此可比較（張力太長時一起縮短）；速度、加速度各自示意，不能和力比長短。合力以虛線表示，不是第三個力。改任何量是換到另一個穩態，不是過渡過程。", "Force arrows share one scale and can be compared (all shorten together when the tension would run long); velocity and acceleration are each on their own scale. The dashed arrow is the resultant, not a third force. Changing a quantity jumps to another steady state; no transition is modelled.")}</Note>
      </div>
      <div className="sx-side">
        <div className="sx-card">
          <div className="sx-seg sx-lenses" role="group" aria-label={tr("關係式", "Relation")}>
            {RELATION_IDS.map((r) => <button key={r} type="button" aria-pressed={relation === r} onClick={() => setRelation(r)}>{relationName(r, tr)}</button>)}
          </div>
          <Equation relation={relation} setup={experiment.setup} onSetup={(setup) => setExperiment((e) => withSetup(e, setup))} />
          <Note>
            <Term k="critical">{tr("臨界角速度", "Critical angular speed")}</Term> · <Term k="tension">{tr("張力", "Tension")}</Term> · <Term k="net">{tr("合力", "Resultant")}</Term>
          </Note>
          <Note>{tr(...RELATION_NOTE[relation])}{relation === "rate" && <> <Term k="critical">√(g/L)</Term> = <b data-testid="critical">{show("w", criticalOmega(solveConical(experiment.setup).length))}</b></>}</Note>
        </div>
        <button type="button" className="sx-btn cp-more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? tr("收合讀值", "Fewer readings") : tr("全部讀值", "All readings")}</button>
        <Readouts experiment={experiment} items={more ? ["theta", "w", "T", "R", "h", "v", "a", "FT", "mg", "Fnet"] : hanging ? ["theta", "FT", "mg", "Fnet"] : ["theta", "w", "T", "FT"]} />
        <SecondaryNav panels={["compare", "analysis"]} open={open} />
      </div>
    </div>
  );
}
