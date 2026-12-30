"use client";

import { useMemo, useState } from "react";
import { GLOSSARY } from "@/components/banked-turn/glossary";
import { Forces, Limits, Lockable, Quantity, useHolds, type Change } from "@/components/banked-turn/Panels";
import { Analysis, Compare } from "@/components/banked-turn/Secondary";
import SpeedBand from "@/components/banked-turn/SpeedBand";
import BankStage from "@/components/banked-turn/Stage";
import { situation } from "@/components/banked-turn/text";
import PeriodicShell from "@/components/periodic/PeriodicShell";
import TimeBar, { usePlayLoop } from "@/components/periodic/TimeBar";
import { Note, Term } from "@/components/periodic/explain";
import { SecondaryNav, SubView, useSecondary } from "@/components/spring-oscillator/ported/secondary";
import type { Locale } from "@/lib/i18n";
import { BANK_MODEL_VERSION } from "@/lib/science/bankedTurn";
import { DEFAULT_SETUP, RATES, START, STEP_SECONDS, advance, evaluate, initialSetups, withSetup, type Clock, type Setup } from "@/models/banked-turn";
import { DEFAULT_LAYERS, LAYERS, decodeBankShare, encodeBankShare, type Layer, type Tab } from "@/models/banked-turn-serialization";

const REFERENCES = [
  ["OpenStax, University Physics Volume 1, §6.3 Centripetal Force (banked curves)", "https://openstax.org/books/university-physics-volume-1/pages/6-3-centripetal-force"],
  ["Wikipedia, Banked turn (speed limits with friction)", "https://en.wikipedia.org/wiki/Banked_turn"],
] as const;

type Relation = "forces" | "design" | "accel" | "range";
const RELATION_OF: Record<Tab, Relation> = { accel: "accel", design: "design", friction: "forces", range: "range" };
const TERM_OF: Record<Relation, [string, [string, string]]> = {
  forces: ["bank", ["傾角", "Bank angle"]], design: ["bank", ["傾角", "Bank angle"]], accel: ["accel", ["向心加速度", "Centripetal acceleration"]], range: ["mu", ["靜摩擦係數", "Static friction coefficient"]],
};
/** Explanations shown with "Explain", one per relation. */
const RELATION_NOTE: Record<Relation, [string, string]> = {
  forces: ["慢慢把車速從 v₀ 調低再調高：摩擦力先沿坡向上、歸零、再沿坡向下。", "Move the speed below and above v₀: friction points up the slope, vanishes, then points down."],
  design: ["以 v₀ 行駛時只需要正向力和重力，摩擦力為零；合力就是正向力的水平分量。", "At v₀ only the normal force and gravity are needed and friction is zero; the resultant is the horizontal part of N."],
  accel: ["固定半徑時，車速加倍，加速度變成四倍。換固定加速度試試：半徑越大，可以開得越快。", "With the radius held, twice the speed means four times the acceleration. Hold the acceleration instead: a wider curve allows a higher speed."],
  range: ["摩擦把單一的理想車速撐成一段區間。太慢一樣守不住。", "Friction stretches the single design speed into an interval. Too slow fails as well."],
};

export default function BankedTurnLab({ locale = "zh-TW", share }: { locale?: Locale; share?: string | string[] }) {
  const tr = <T,>(zh: T, en: T) => (locale === "en" ? en : zh);
  const shared = useMemo(() => (typeof share === "string" ? decodeBankShare(share) : null), [share]);
  // A link made on one of the former quantity pages opens that page's setup on the matching relation.
  const legacy = shared?.mode === "concepts" ? shared.tab : null;
  const [relation, setRelation] = useState<Relation>(legacy ? RELATION_OF[legacy] : "forces");
  const [setup, setSetup] = useState<Setup>(() => initialSetups(shared)[shared?.mode ?? "explore"]);
  const [layers, setLayers] = useState<Layer[]>(shared?.layers ?? DEFAULT_LAYERS);
  const [clock, setClock] = useState<Clock>(START);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [holds, setHolds] = useHolds();
  const { panel, open, close } = useSecondary();

  const state = evaluate(setup);
  const change: Change = (patch) => {
    const next = withSetup(setup, patch);
    if (!evaluate(next).feasible) setPlaying(false);
    setSetup(next);
  };
  const step = (seconds: number) => { setPlaying(false); setClock((c) => advance(c, setup, seconds)); };
  usePlayLoop(playing && state.feasible, (elapsed) => setClock((c) => advance(c, setup, Math.min(0.1, elapsed) * rate)), () => setPlaying(false));
  const reset = () => {
    setSetup(DEFAULT_SETUP); setRelation("forces");
    setLayers(DEFAULT_LAYERS); setClock(START); setPlaying(false); setRate(1); setHolds({ design: "u", accel: "u" }); close();
  };

  const running = playing && state.feasible;
  const time = (
    <>
      {/* nothing to play while the circle cannot be maintained: every time control is disabled with it */}
      <fieldset className="bank-time" disabled={!state.feasible} aria-label={tr("時間控制", "Time controls")}>
        <TimeBar playing={running} onPlay={(p) => setPlaying(p && state.feasible)} t={clock.t} onStep={(d) => step(d * STEP_SECONDS)} stepSize={`${STEP_SECONDS} s`} canStepBack
          onRestart={() => { setPlaying(false); setClock(START); }} rate={rate} rates={RATES} onRate={setRate} />
      </fieldset>
      {!state.feasible && <p className="sx-muted" data-testid="no-play">{setup.v === 0 ? tr("車速為零，沒有圓周運動可播放。", "The speed is zero: there is no circular motion to play.") : tr("無法維持圓周運動，播放已停用。", "The circle cannot be maintained; playback is off.")}</p>}
    </>
  );

  const layerName: Record<Layer, string> = { forces: tr("受力", "Forces"), components: tr("水平／鉛直分量", "Components"), velocity: tr("速度", "Velocity"), acceleration: tr("加速度", "Acceleration") };
  const layerToggles = (
    <div className="sx-chips bank-layers" role="group" aria-label={tr("圖層", "Layers")}>
      {LAYERS.map((l) => <button key={l} type="button" className="sx-btn" aria-pressed={layers.includes(l)} onClick={() => setLayers(layers.includes(l) ? layers.filter((x) => x !== l) : [...layers, l])}>{layerName[l]}</button>)}
    </div>
  );
  const q = (id: "r" | "theta" | "v" | "mu" | "m") => <Quantity key={id} id={id} setup={setup} onChange={change} />;
  const toDesign = <button type="button" className="sx-btn" onClick={() => change({ v: state.designSpeed })}>{tr("車速設為理想車速 v₀", "Drive at the design speed v₀")}</button>;
  const lockable = (which: "design" | "accel") => <Lockable relation={which} setup={setup} onChange={change} holds={holds} setHolds={setHolds} />;

  const relationName: Record<Relation, string> = { forces: tr("受力", "Forces"), design: tr("理想車速", "Design speed"), accel: tr("加速度", "Acceleration"), range: tr("速率範圍", "Speed range") };
  const explore = (
    <>
      <div className="sx-seg sx-relations" role="group" aria-label={tr("關係式", "Relation")}>
        {(Object.keys(relationName) as Relation[]).map((key) => <button key={key} type="button" aria-pressed={relation === key} onClick={() => setRelation(key)}>{relationName[key]}</button>)}
      </div>
      {relation === "forces" && <><Forces setup={setup} state={state} />{(["v", "theta", "r", "mu", "m"] as const).map(q)}</>}
      {relation === "design" && <>{lockable("design")}{q("v")}{toDesign}{q("mu")}{q("m")}</>}
      {relation === "accel" && <>{lockable("accel")}{q("theta")}{q("mu")}{q("m")}</>}
      {relation === "range" && <><Limits setup={setup} state={state} />{(["v", "mu", "theta", "r", "m"] as const).map(q)}{toDesign}</>}
      <p><Term k="normal">{tr("正向力", "Normal force")}</Term>　<Term k="friction">{tr("靜摩擦力", "Static friction")}</Term>　<Term k="design">{tr("理想車速", "Design speed")}</Term>　<Term k={TERM_OF[relation][0]}>{tr(...TERM_OF[relation][1])}</Term></p>
      <Note>{tr(...RELATION_NOTE[relation])}</Note>
      <Note>{tr("拖曳 3D 路面上的圓點可以改傾角與半徑；拖曳速率帶上的 v 改車速。N、f 由這五個量決定，所以它們不能被固定。", "Drag the dots on the 3D road to change bank angle and radius; drag v on the speed band to change speed. N and f follow from the five inputs, so they cannot be held.")}</Note>
    </>
  );

  const stateLine = tr(`r = ${setup.r.toFixed(0)} m、θ = ${setup.theta.toFixed(1)}°、v = ${setup.v.toFixed(1)} m/s、μs = ${setup.mu.toFixed(2)}`, `r = ${setup.r.toFixed(0)} m, θ = ${setup.theta.toFixed(1)}°, v = ${setup.v.toFixed(1)} m/s, μs = ${setup.mu.toFixed(2)}`);

  return (
    <PeriodicShell locale={locale} path="/banked-turn" className="bank-lab" title={tr("傾斜彎道", "Banked curve")}
      encode={() => encodeBankShare({ setup, mode: "explore", tab: "accel", layers })} badShare={share !== undefined && !shared} onReset={reset} glossary={GLOSSARY}
      theory={{
        version: BANK_MODEL_VERSION, references: REFERENCES,
        paragraphs: [
          tr("模型：車輛視為質點，沿半徑 r 的水平圓、在傾角 θ（外側較高）的路面上定速行駛；只考慮橫向靜摩擦力，g = 9.80665 m/s²。", "Model: the vehicle is a point mass in steady motion on a horizontal circle of radius r, on a road banked by θ with the outer edge higher. Only lateral static friction is included; g = 9.80665 m/s²."),
          tr("N sin θ − f cos θ = m v²/r，N cos θ + f sin θ = m g；f 沿坡向上為正，可維持的條件是 |f| ≤ μs N。", "N sin θ − f cos θ = m v²/r and N cos θ + f sin θ = m g; f is positive up the slope and the circle holds while |f| ≤ μs N."),
          tr("不含：車輛動力學、翻覆、輪胎形變與側偏、縱向摩擦與阻力、空氣下壓力、打滑後的運動。超出可行範圍時只表示「無法維持」，不模擬滑行軌跡。結果不是道路設計或行車安全依據。", "Not included: vehicle dynamics, rollover, tyre deformation and slip angle, longitudinal friction and drag, downforce, and anything after a slide begins. Outside the feasible range the page only says the circle cannot be maintained. Not a basis for road design or driving."),
          tr("3D 畫面中傾角與受力方向是真實角度；半徑以壓縮比例顯示，路寬與車身放大，力的箭頭以同一比例尺自動縮放。", "In the 3D view angles and force directions are true; the radius is drawn on a compressed scale, road width and car are enlarged, and the force arrows share one scale that adjusts itself."),
        ],
      }}>
      {panel ? (
        <SubView panel={panel} subject={tr("傾斜彎道", "Banked curve")} state={stateLine} close={close} controls={<>{(["v", "r", "theta", "mu"] as const).map(q)}</>}>
          {panel === "compare" ? <Compare setup={setup} /> : <Analysis setup={setup} />}
        </SubView>
      ) : (
        <>
          <div className="sx-grid">
            <div className="sx-main">
              <BankStage setup={setup} state={state} phase={clock.phase} layers={layers} onChange={change} bar={time} />
              <p className={`bank-situation${state.feasible ? "" : " is-out"}`} role="status" data-testid="situation" data-kind={state.kind}>{situation(state, setup.theta, tr)}</p>
              <p className="sx-muted bank-note" data-testid="scale-note">{tr("示意圖：角度與力的方向正確；彎道半徑經過壓縮，路寬與車身放大。", "Schematic: angles and force directions are true; the radius is compressed, road width and car are enlarged.")}</p>
              {time}
              <SpeedBand v={setup.v} state={state} label={tr("可行速率帶", "Feasible speed band")} onSpeed={(v) => change({ v })} />
              {layerToggles}
            </div>
            <div className="sx-side">
              <div className="sx-card">{explore}</div>
              <SecondaryNav panels={["compare", "analysis"]} open={(p) => { setPlaying(false); open(p); }} />
            </div>
          </div>
        </>
      )}
    </PeriodicShell>
  );
}
