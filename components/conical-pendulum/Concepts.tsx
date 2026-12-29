"use client";

import { criticalOmega, solveConical } from "@/lib/science/conicalPendulum";
import { withSetup, type Experiment } from "@/models/conical-pendulum";
import { lengthHeld, type Var } from "@/models/conical-relations";
import { CONCEPTS, type Concept, type Layer } from "@/models/conical-serialization";
import { useT } from "@/components/circular-motion/explore/locale";
import { Note, Term } from "@/components/periodic/explain";
import { Frac } from "@/components/spring-oscillator/ported/parts";
import { QuantitySlider, Root } from "./Equations";
import { Playground, Readouts, type SetExperiment } from "./shared";
import { show, type Q } from "./quantities";
import { S } from "./Symbol";

/** One concept a page, one quantity to change; the rest is held as said. */
const PAGES: Record<Concept, { name: [string, string]; layers: Layer[]; slider: Var; held: Var; values: Q[] }> = {
  geometry: { name: ["擺角・半徑・深度", "Angle and radius"], layers: ["cone", "orbit", "radius", "length", "angle"], slider: "theta", held: "L", values: ["theta", "R", "h"] },
  forces: { name: ["張力・重力・合力", "Forces"], layers: ["tension", "weight", "net", "components", "angle"], slider: "theta", held: "L", values: ["FT", "mg", "Fnet"] },
  rate: { name: ["角速度與臨界", "Angular speed"], layers: ["orbit", "cone", "angle"], slider: "w", held: "L", values: ["w", "theta", "h"] },
  period: { name: ["週期", "Period"], layers: ["orbit", "radius", "length"], slider: "L", held: "theta", values: ["T", "h", "w"] },
  motion: { name: ["速度・向心加速度", "Velocity and acceleration"], layers: ["orbit", "radius", "velocity", "acceleration"], slider: "theta", held: "L", values: ["v", "a", "R"] },
};

export default function Concepts({ experiment, setExperiment, concept, setConcept }: {
  experiment: Experiment; setExperiment: SetExperiment; concept: Concept; setConcept: (c: Concept) => void;
}) {
  const tr = useT();
  const page = PAGES[concept];
  const s = solveConical(experiment.setup);
  return (
    <>
      <div className="sx-seg sx-concepts" role="group" aria-label={tr("物理量", "Quantity")}>
        {CONCEPTS.map((c) => <button key={c} type="button" aria-pressed={c === concept} onClick={() => setConcept(c)}>{tr(...PAGES[c].name)}</button>)}
      </div>
      <div className="sx-grid">
        <div className="sx-main">
          <Playground id="conical-concept" experiment={experiment} setExperiment={setExperiment} layers={page.layers} />
        </div>
        <div className="sx-side">
          <div className="sx-card sx-equation">
            {concept === "geometry" && <>
              <p className="sx-formula-main"><S id="R" /><i>=</i><S id="L" /><span>sin</span><S id="theta" /></p>
              <p className="sx-formula-main"><S id="h" /><i>=</i><S id="L" /><span>cos</span><S id="theta" /></p>
              <p><Term k="angle">{tr("擺角", "Cone angle")}</Term> · <Term k="radius">{tr("軌道半徑", "Orbit radius")}</Term> · <Term k="depth">{tr("深度", "Depth")}</Term></p>
              <Note>{tr("固定繩長，拉開擺角：半徑變大，軌道面升高。", "With the string fixed, opening the angle widens the circle and raises its plane.")}</Note>
            </>}
            {concept === "forces" && <>
              <p className="sx-formula-main"><S id="FT" /><span>cos</span><S id="theta" /><i>=</i><S id="mg" /></p>
              <p className="sx-formula-main"><S id="FT" /><span>sin</span><S id="theta" /><i>=</i><S id="Fnet" /></p>
              <p><Term k="tension">{tr("張力", "Tension")}</Term> · <Term k="weight">{tr("重力", "Weight")}</Term> · <Term k="net">{tr("合力（向心力）", "Resultant (centripetal)")}</Term></p>
              <Note>{tr("作用在擺球上的力只有張力與重力；合力是兩者的和。", "Only tension and weight act on the bob; the resultant is their sum.")}</Note>
            </>}
            {concept === "rate" && <>
              <p className="sx-formula-main"><S id="w" /><sup>2</sup><S id="h" /><i>=</i><var>g</var></p>
              <p><Term k="omega">{tr("角速度", "Angular speed")}</Term> · <Term k="critical">{tr("臨界角速度", "Critical value")}</Term> √(<var>g</var>/<S id="L" />) = <b data-testid="critical">{show("w", criticalOmega(s.length))}</b></p>
              <Note>{tr("把角速度降到臨界值以下：沒有圓錐運動，擺球垂下。", "Take the angular speed below the critical value: there is no cone and the bob hangs.")}</Note>
            </>}
            {concept === "period" && <>
              <p className="sx-formula-main"><S id="T" /><i>=</i>2π<Root><Frac top={<S id="h" />} bottom={<var>g</var>} /></Root></p>
              <p><Term k="period">{tr("週期", "Period")}</Term> · <Term k="depth">{tr("深度", "Depth")}</Term></p>
              <Note>{tr("固定擺角改繩長：繩越長、軌道面越低，轉一圈越久。質量不出現在式子裡。", "At a fixed angle a longer string puts the circle lower and each turn takes longer. Mass does not appear.")}</Note>
            </>}
            {concept === "motion" && <>
              <p className="sx-formula-main"><S id="v" /><i>=</i><S id="w" /><S id="R" /></p>
              <p className="sx-formula-main"><S id="a" /><i>=</i><S id="w" /><sup>2</sup><S id="R" /></p>
              <p><Term k="speed">{tr("速率", "Speed")}</Term> · <Term k="acceleration">{tr("向心加速度", "Centripetal acceleration")}</Term></p>
              <Note>{tr("速率不變，方向一直在變；加速度指向圓心。", "The speed is constant but the direction keeps changing; the acceleration points to the centre.")}</Note>
            </>}
            <QuantitySlider id={page.slider} setup={experiment.setup} held={page.slider === "L" ? lengthHeld(experiment.setup) : page.held} onSetup={(setup) => setExperiment((e) => withSetup(e, setup))} />
          </div>
          <Readouts experiment={experiment} items={page.values} />
        </div>
      </div>
    </>
  );
}
