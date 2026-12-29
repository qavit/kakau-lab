"use client";

import type { Dispatch, KeyboardEvent, SetStateAction } from "react";
import { ANGLE, criticalOmega, solveConical } from "@/lib/science/conicalPendulum";
import { RATES, rewind, setAngle, setPhase, setPlaying, step, tick, type Experiment } from "@/models/conical-pendulum";
import type { Layer } from "@/models/conical-serialization";
import TimeBar, { usePlayLoop } from "@/components/periodic/TimeBar";
import { useT } from "@/components/circular-motion/explore/locale";
import PendulumStage from "./PendulumStage";
import { DEG, INFO, numbers, show, type Q } from "./quantities";
import { S } from "./Symbol";

export type SetExperiment = Dispatch<SetStateAction<Experiment>>;

export function Readouts({ experiment, items }: { experiment: Experiment; items: Q[] }) {
  const tr = useT();
  const n = numbers(solveConical(experiment.setup));
  return (
    <dl className="sx-now cp-now">
      {items.map((id) => <div key={id} data-q={INFO[id].q}><dt>{tr(...INFO[id].name)} <S id={id} /></dt><dd data-testid={`value-${id}`}>{show(id, n[id])}</dd></div>)}
    </dl>
  );
}

/** Said in words whenever there is no cone: never a still picture passed off as a steady circle. */
export function HangingNotice({ experiment }: { experiment: Experiment }) {
  const tr = useT();
  const s = solveConical(experiment.setup);
  if (s.kind !== "hanging") return <p className="cp-state" role="status" />;
  const wc = criticalOmega(s.length).toFixed(2);
  return (
    <p className="cp-state is-hanging" role="status" data-testid="hanging">
      {s.omega === null
        ? tr(`θ = 0：擺球垂下靜止。這是臨界的極限（ω → √(g/L) = ${wc} rad/s），不是在轉。`, `θ = 0: the bob hangs at rest. This is the critical limit (ω → √(g/L) = ${wc} rad/s), not a turning motion.`)
        : tr(`ω = ${s.omega.toFixed(2)} rad/s 不超過臨界值 √(g/L) = ${wc} rad/s：沒有這個角速度的圓錐運動，擺球垂下靜止。`, `ω = ${s.omega.toFixed(2)} rad/s does not exceed √(g/L) = ${wc} rad/s: no cone has this angular speed, so the bob hangs at rest.`)}
    </p>
  );
}

/** The stage, the bob's keyboard handle and the time control. */
export function Playground({ id, experiment, setExperiment, layers }: {
  id: string; experiment: Experiment; setExperiment: SetExperiment; layers: Layer[];
}) {
  const tr = useT();
  const s = solveConical(experiment.setup);
  const hanging = s.kind === "hanging";
  usePlayLoop(experiment.playing, (elapsed) => setExperiment((e) => tick(e, elapsed)), () => setExperiment((e) => setPlaying(e, false)));

  const drag = (theta: number, phase: number | null) => setExperiment((e) => {
    const next = setAngle(e, theta);
    return phase === null ? { ...next, playing: false } : setPhase(next, phase);
  });
  const dragStart = () => {
    const before = experiment;
    setExperiment((e) => setPlaying(e, false));
    return () => setExperiment(before);
  };
  const keys = (event: KeyboardEvent) => {
    const by = (event.shiftKey ? 5 : 1) * DEG;
    const target = { ArrowRight: s.theta + by, ArrowUp: s.theta + by, ArrowLeft: s.theta - by, ArrowDown: s.theta - by, Home: ANGLE.min, End: ANGLE.max }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setExperiment((e) => setAngle(e, target));
  };

  const time = (
    <fieldset className="cp-time" disabled={hanging}>
      <TimeBar playing={experiment.playing} onPlay={(playing) => setExperiment((e) => setPlaying(e, playing))} t={experiment.time}
        onStep={(direction) => setExperiment((e) => step(e, direction))} stepSize="T/24" canStepBack onRestart={() => setExperiment(rewind)}
        rate={experiment.rate} rates={RATES} onRate={(rate) => setExperiment((e) => ({ ...e, rate }))} />
    </fieldset>
  );
  return (
    <>
      <PendulumStage id={id} rigs={[{ solution: s, phase: experiment.phase }]} layers={layers} onDrag={drag} onDragStart={dragStart} bar={time} />
      <HangingNotice experiment={experiment} />
      <div className="cp-bob-key sx-focusable" role="slider" tabIndex={0} aria-label={tr("擺球（擺角）", "Bob (cone angle)")}
        aria-valuemin={0} aria-valuemax={80} aria-valuenow={Number((s.theta / DEG).toFixed(1))} aria-valuetext={show("theta", s.theta / DEG)} onKeyDown={keys}>
        <span>{tr("拖曳擺球，或在此按方向鍵", "Drag the bob, or use arrow keys here")}</span><b><S id="theta" /> {show("theta", s.theta / DEG)}</b>
      </div>
      {time}
    </>
  );
}
