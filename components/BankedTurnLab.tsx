"use client";

import { useMemo, useState } from "react";
import { GLOSSARY } from "@/components/banked-turn/glossary";
import { Forces, Limits, Lockable, Quantity, useHolds, type Change } from "@/components/banked-turn/Panels";
import { Analysis, Compare } from "@/components/banked-turn/Secondary";
import SpeedBand from "@/components/banked-turn/SpeedBand";
import BankStage from "@/components/banked-turn/Stage";
import { kN, ms, situation } from "@/components/banked-turn/text";
import PeriodicShell from "@/components/periodic/PeriodicShell";
import TimeBar, { usePlayLoop } from "@/components/periodic/TimeBar";
import { Note, Term } from "@/components/periodic/explain";
import { SecondaryNav, SubView, useSecondary } from "@/components/spring-oscillator/ported/secondary";
import type { Locale } from "@/lib/i18n";
import { BANK_MODEL_VERSION } from "@/lib/science/bankedTurn";
import { DEFAULT_SETUP, RATES, START, STEP_SECONDS, advance, designed, evaluate, initialSetups, withSetup, type Clock, type Setup } from "@/models/banked-turn";
import { DEFAULT_LAYERS, LAYERS, TABS, decodeBankShare, encodeBankShare, type Layer, type Mode, type Tab } from "@/models/banked-turn-serialization";

const REFERENCES = [
  ["OpenStax, University Physics Volume 1, §6.3 Centripetal Force (banked curves)", "https://openstax.org/books/university-physics-volume-1/pages/6-3-centripetal-force"],
  ["Wikipedia, Banked turn (speed limits with friction)", "https://en.wikipedia.org/wiki/Banked_turn"],
] as const;

type Relation = "forces" | "design" | "accel" | "range";

export default function BankedTurnLab({ locale = "zh-TW", share }: { locale?: Locale; share?: string | string[] }) {
  const tr = <T,>(zh: T, en: T) => (locale === "en" ? en : zh);
  const shared = useMemo(() => (typeof share === "string" ? decodeBankShare(share) : null), [share]);
  const [mode, setMode] = useState<Mode>(shared?.mode ?? "explore");
  const [tab, setTab] = useState<Tab>(shared?.tab ?? "accel");
  const [relation, setRelation] = useState<Relation>("forces");
  // each mode keeps its own experiment
  const [setups, setSetups] = useState<Record<Mode, Setup>>(() => initialSetups(shared));
  const [layers, setLayers] = useState<Layer[]>(shared?.layers ?? DEFAULT_LAYERS);
  const [clock, setClock] = useState<Clock>(START);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [holds, setHolds] = useHolds();
  const { panel, open, close } = useSecondary();

  const setup = setups[mode];
  const state = evaluate(setup);
  // on the design-speed page the car is always driven at the design speed
  const follows = mode === "concepts" && tab === "design";
  const change: Change = (patch) => {
    const merged = withSetup(setup, patch);
    const next = follows ? designed(merged) : merged;
    if (!evaluate(next).feasible) setPlaying(false);
    setSetups((all) => ({ ...all, [mode]: next }));
  };
  const chooseTab = (next: Tab) => {
    setTab(next);
    setPlaying(false);
    if (next === "design") setSetups((all) => ({ ...all, concepts: designed(all.concepts) }));
  };
  const chooseMode = (next: Mode) => {
    setMode(next);
    setPlaying(false);
    close();
    if (next === "concepts" && tab === "design") setSetups((all) => ({ ...all, concepts: designed(all.concepts) }));
  };
  const step = (seconds: number) => { setPlaying(false); setClock((c) => advance(c, setup, seconds)); };
  usePlayLoop(playing && state.feasible, (elapsed) => setClock((c) => advance(c, setup, Math.min(0.1, elapsed) * rate)), () => setPlaying(false));
  const reset = () => {
    setSetups({ explore: DEFAULT_SETUP, concepts: tab === "design" ? designed(DEFAULT_SETUP) : DEFAULT_SETUP });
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

  const tabName: Record<Tab, string> = { accel: tr("向心加速度", "Acceleration"), design: tr("理想車速", "Design speed"), friction: tr("摩擦力方向", "Friction direction"), range: tr("可行速率", "Speed range") };
  const concept = {
    accel: (
      <>
        {lockable("accel")}
        <p><Term k="accel">{tr("向心加速度", "Centripetal acceleration")}</Term></p>
        <Note>{tr("固定半徑時，車速加倍，加速度變成四倍。換固定加速度試試：半徑越大，可以開得越快。", "With the radius held, twice the speed means four times the acceleration. Hold the acceleration instead: a wider curve allows a higher speed.")}</Note>
      </>
    ),
    design: (
      <>
        {lockable("design")}
        <p><Term k="design">{tr("理想車速", "Design speed")}</Term>　<Term k="bank">{tr("傾角", "Bank angle")}</Term></p>
        <Note>{tr("這一頁的車永遠以 v₀ 行駛：只有正向力和重力，摩擦力為零。合力就是正向力的水平分量。", "Here the car always drives at v₀: only the normal force and gravity act, friction is zero. The resultant is the horizontal part of N.")}</Note>
      </>
    ),
    friction: (
      <>
        {q("v")}{toDesign}
        <dl className="sx-now"><div><dt>{tr("理想車速 v₀", "design speed v₀")}</dt><dd>{ms(state.designSpeed)}</dd></div><div><dt>{setup.theta === 0 ? tr("摩擦力 f（向外為正）", "friction f (outward +)") : tr("摩擦力 f（上坡為正）", "friction f (up-slope +)")}</dt><dd data-testid="friction-value">{kN(state.friction)}{state.feasible ? "" : tr("（所需）", " (required)")}</dd></div></dl>
        <p><Term k="friction">{tr("靜摩擦力", "Static friction")}</Term>　<Term k="normal">{tr("正向力", "Normal force")}</Term></p>
        <Note>{tr("慢慢把車速從 v₀ 調低再調高：摩擦力先沿坡向上、歸零、再沿坡向下。", "Move the speed below and above v₀: friction points up the slope, vanishes, then points down.")}</Note>
      </>
    ),
    range: (
      <>
        <Limits setup={setup} state={state} />
        {q("v")}{q("mu")}{q("theta")}
        <p><Term k="mu">{tr("靜摩擦係數", "Static friction coefficient")}</Term></p>
        <Note>{tr("摩擦把單一的理想車速撐成一段區間。太慢一樣守不住。", "Friction stretches the single design speed into an interval. Too slow fails as well.")}</Note>
      </>
    ),
  };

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
      <p><Term k="normal">{tr("正向力", "Normal force")}</Term>　<Term k="friction">{tr("靜摩擦力", "Static friction")}</Term>　<Term k="design">{tr("理想車速", "Design speed")}</Term></p>
      <Note>{tr("拖曳 3D 路面上的圓點可以改傾角與半徑；拖曳速率帶上的 v 改車速。N、f 由這五個量決定，所以它們不能被固定。", "Drag the dots on the 3D road to change bank angle and radius; drag v on the speed band to change speed. N and f follow from the five inputs, so they cannot be held.")}</Note>
    </>
  );

  const stateLine = tr(`r = ${setup.r.toFixed(0)} m、θ = ${setup.theta.toFixed(1)}°、v = ${setup.v.toFixed(1)} m/s、μs = ${setup.mu.toFixed(2)}`, `r = ${setup.r.toFixed(0)} m, θ = ${setup.theta.toFixed(1)}°, v = ${setup.v.toFixed(1)} m/s, μs = ${setup.mu.toFixed(2)}`);

  return (
    <PeriodicShell locale={locale} path="/banked-turn" className="bank-lab" title={tr("傾斜彎道", "Banked curve")} mode={mode} onMode={chooseMode}
      encode={() => encodeBankShare({ setup, mode, tab, layers })} badShare={share !== undefined && !shared} onReset={reset} glossary={GLOSSARY}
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
          {mode === "concepts" && (
            <div className="sx-seg sx-concepts" role="group" aria-label={tr("物理量", "Quantity")}>
              {TABS.map((key) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => chooseTab(key)}>{tabName[key]}</button>)}
            </div>
          )}
          <div className="sx-grid">
            <div className="sx-main">
              <BankStage setup={setup} state={state} phase={clock.phase} layers={layers} onChange={change} bar={time} />
              <p className={`bank-situation${state.feasible ? "" : " is-out"}`} role="status" data-testid="situation" data-kind={state.kind}>{situation(state, setup.theta, tr)}</p>
              <p className="sx-muted bank-note" data-testid="scale-note">{tr("示意圖：角度與力的方向正確；彎道半徑經過壓縮，路寬與車身放大。", "Schematic: angles and force directions are true; the radius is compressed, road width and car are enlarged.")}</p>
              {time}
              <SpeedBand v={setup.v} state={state} label={tr("可行速率帶", "Feasible speed band")} onSpeed={follows ? undefined : (v) => change({ v })} />
              {layerToggles}
            </div>
            <div className="sx-side">
              <div className="sx-card">{mode === "concepts" ? concept[tab] : explore}</div>
              <SecondaryNav panels={["compare", "analysis"]} open={(p) => { setPlaying(false); open(p); }} />
            </div>
          </div>
        </>
      )}
    </PeriodicShell>
  );
}
