"use client";

import { useMemo, useState } from "react";
import PeriodicShell from "@/components/periodic/PeriodicShell";
import { SecondaryNav, SubView, useSecondary } from "@/components/spring-oscillator/ported/secondary";
import { CONICAL_MODEL_VERSION, solveConical, type Setup } from "@/lib/science/conicalPendulum";
import type { Locale } from "@/lib/i18n";
import { DEFAULT_SETUP, createExperiment } from "@/models/conical-pendulum";
import type { Relation } from "@/models/conical-relations";
import { DEFAULT_LAYERS, decodeConicalShare, encodeConicalShare, type Concept, type Layer, type Mode } from "@/models/conical-serialization";
import Analysis from "./conical-pendulum/Analysis";
import Compare, { type Group } from "./conical-pendulum/Compare";
import Concepts from "./conical-pendulum/Concepts";
import Explore from "./conical-pendulum/Explore";
import { GLOSSARY } from "./conical-pendulum/glossary";
import { numbers, show } from "./conical-pendulum/quantities";

const REFERENCES = [
  ["OpenStax, University Physics Volume 1, §6.3 Centripetal Force", "https://openstax.org/books/university-physics-volume-1/pages/6-3-centripetal-force"],
  ["Wikipedia, Conical pendulum", "https://en.wikipedia.org/wiki/Conical_pendulum"],
] as const;

export default function ConicalPendulumLab({ locale = "zh-TW", share }: { locale?: Locale; share?: string | string[] }) {
  const tr = <T,>(zh: T, en: T) => (locale === "en" ? en : zh);
  const shared = useMemo(() => (typeof share === "string" ? decodeConicalShare(share) : null), [share]);
  const [experiment, setExperiment] = useState(() => createExperiment(shared?.setup));
  const [layers, setLayers] = useState<Layer[]>(shared?.layers ?? DEFAULT_LAYERS);
  const [mode, setMode] = useState<Mode>(shared?.mode ?? "explore");
  const [concept, setConcept] = useState<Concept>(shared?.concept ?? "geometry");
  const [relation, setRelation] = useState<Relation>("rate");
  const [reference, setReference] = useState<Setup>(shared?.setup ?? DEFAULT_SETUP);
  const [group, setGroup] = useState<Group>("omega");
  const [generation, setGeneration] = useState(0);
  const { panel, open, close } = useSecondary();

  const pause = () => setExperiment((e) => (e.playing ? { ...e, playing: false } : e));
  const reset = () => {
    setExperiment(createExperiment()); setLayers(DEFAULT_LAYERS); setConcept("geometry"); setRelation("rate");
    setReference(DEFAULT_SETUP); setGroup("omega"); close(); setGeneration(generation + 1);
  };
  const n = numbers(solveConical(experiment.setup));

  return (
    <PeriodicShell locale={locale} path="/conical-pendulum" className="cp" title={tr("圓錐擺", "Conical pendulum")}
      mode={mode} onMode={(next) => { pause(); close(); setMode(next); }} badShare={share !== undefined && !shared}
      encode={() => encodeConicalShare({ setup: experiment.setup, layers, mode, concept })} onReset={reset} glossary={GLOSSARY}
      theory={{
        version: CONICAL_MODEL_VERSION,
        references: REFERENCES,
        paragraphs: [
          tr("假設：懸點固定在轉軸上；細繩不可伸長、沒有質量；擺球是質點；沒有空氣阻力；g = 9.80665 m/s²。擺球已經在水平圓周上穩定運動。",
            "Assumptions: the support is fixed on the axis; the string is massless and does not stretch; the bob is a point; no air resistance; g = 9.80665 m/s². The bob is already in steady circular motion."),
          tr("鉛直方向 F_T cos θ = mg，水平方向 F_T sin θ = mω²R，R = L sin θ。θ > 0 時 ω² = g / (L cos θ)，週期 T = 2π√(L cos θ / g)。F_T 是張力，T 是週期。",
            "Vertically F_T cos θ = mg; horizontally F_T sin θ = mω²R, with R = L sin θ. For θ > 0, ω² = g / (L cos θ) and the period is T = 2π√(L cos θ / g). F_T is the tension; T is the period."),
          tr("ω 不超過 √(g/L) 時沒有圓錐運動，擺球垂下靜止。θ 趨近 90° 需要無限大的 ω 與張力；本模型限制在 80° 以內。",
            "When ω does not exceed √(g/L) there is no cone and the bob hangs at rest. Reaching 90° would need unlimited ω and tension; this model stops at 80°."),
          tr("限制：這不是一般的球面擺。不模擬起轉過程、非圓形軌道、繩斷或鬆弛、阻力。理想細繩無法帶動擺球，ω 是所選穩態運動的角速度；改任何量是換到另一個穩態。",
            "Limits: this is not the general spherical pendulum. Spin-up, non-circular paths, a slack or broken string and drag are not modelled. An ideal string cannot drive the bob; ω belongs to the chosen steady motion, and changing a quantity moves to another steady state."),
        ],
      }}>
      {panel
        ? <SubView panel={panel} subject={tr("圓錐擺", "Conical pendulum")} close={close}
            state={`L = ${show("L", n.L)}, θ = ${show("theta", n.theta)}, m = ${show("m", n.m)}`}>
            {panel === "compare"
              ? <Compare setup={experiment.setup} reference={reference} pin={() => setReference(experiment.setup)} group={group} setGroup={setGroup} />
              : <Analysis setup={experiment.setup} />}
          </SubView>
        : mode === "concepts"
          ? <><SecondaryNav panels={["compare", "analysis"]} open={(p) => { pause(); open(p); }} />
              <Concepts key={generation} experiment={experiment} setExperiment={setExperiment} concept={concept} setConcept={(c) => { pause(); setConcept(c); }} /></>
          : <Explore key={generation} experiment={experiment} setExperiment={setExperiment} layers={layers} setLayers={setLayers} relation={relation} setRelation={setRelation} open={(p) => { pause(); open(p); }} />}
    </PeriodicShell>
  );
}
