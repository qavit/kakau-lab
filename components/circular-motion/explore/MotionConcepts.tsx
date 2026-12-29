"use client";

import { useState, type ReactNode } from "react";
import { interval } from "@/models/circular-motion-clock";
import { compareInstants, magnitude, ucmKinematics, type Vec2 } from "@/lib/science/circularMotion";
import type { ClockApi } from "./clock";
import { C, Definition, Fraction, Radius, Sweep } from "./concept-parts";
import { Mark, Note, Term } from "./explain";
import Viewer, { ClockBar } from "./viewer";
import { Slider, Vector, fmt } from "./shared";
import { Q } from "./visual";
import { typed } from "./typeset";
import { rateText, useAngleUnit } from "./settings";
import { MotionEquation, MotionSliders, applyTo, sign, type Motion } from "./equation";
import type { UcmVar } from "@/models/ucm-relations";
import Link from "next/link";
import { advancedHref } from "./advanced";
import { Preset, SecondaryNav, SubView, useSecondary } from "./secondary";
import { useT } from "./locale";

/* Every arrow of one kind is drawn with one fixed number of stage units per unit of the quantity, chosen so the
 * largest reachable value still fits. Nothing rescales while the reader changes a value. */
const V = 0.35; // per m/s, position stage and speed comparisons (v ≤ 9 m/s)
const VD = 0.6; // per m/s, velocity diagram (v ≤ 6 m/s)
const AD = 0.3; // per m/s², acceleration figures (a ≤ 12 m/s²)
const SPEED_LIMITS = { x: [0.5, 3], yMax: 3 } as const;
const ACC_LIMITS = { x: [0.5, 3], yMax: 2 } as const;

const tip = (from: Vec2, v: Vec2, s: number): [number, number] => [from[0] + v[0] * s, from[1] + v[1] * s];
const Dot = ({ at }: { at: Vec2 }) => <circle cx={at[0]} cy={-at[1]} r={0.2} fill={Q.radius} />;
const Ring = ({ r }: { r: number }) => <circle cx={0} cy={0} r={r} fill="none" stroke={Q.guide} strokeWidth={0.04} strokeDasharray="0.18 0.14" />;

function SpeedView({ clock, motion, setMotion, time }: { clock: ClockApi; motion: Motion; setMotion: (m: Motion) => void; time: ReactNode }) {
  const unit = useAngleUnit();
  const [held, setHeld] = useState<UcmVar>("R");
  const { panel, open, close } = useSecondary();
  const tr = useT();
  const { radius: R, omega: w } = motion;
  const { t, t1, t2 } = clock;
  const i = interval(w, R, t1, t2);
  const now = ucmKinematics({ radius: R, omega: w, theta0: 0 }, t);
  const head = tip(now.position, now.velocity, V);
  const sliders = <MotionSliders motion={motion} vars={["R", "v", "w"]} held={held} setHeld={setHeld} limits={SPEED_LIMITS} onSet={(q, value) => setMotion(applyTo(motion, q, value, held, SPEED_LIMITS))} />;
  if (panel) return (
    <SubView panel={panel} subject={tr("切線速率與速度", "Speed and velocity")} close={close} state={<>R = {fmt(R)} m{tr("，", ", ")}ω = {rateText(w, unit)}{tr("，", ", ")}v = {fmt(now.speed)} m/s</>} controls={sliders} time={time}>
      <section className="ex-card ex-wide" aria-label={tr("比較：同一半徑，不同速率", "Comparison: same radius, different speeds")}>
        <h2>{tr("同一半徑，不同速率", "Same radius, different speeds")} <Preset>{tr("R = 2 m；v = 1、3、6 m/s", "R = 2 m; v = 1, 3, 6 m/s")}</Preset></h2>
        <div className="ex-three">
          {[1, 3, 6].map((speed) => {
            const k = ucmKinematics({ radius: 2, omega: speed / 2, theta0: 0 }, t);
            return (
              <figure key={speed} className="ex-dial" data-testid={`speed-${speed}`}>
                <svg className="ex-mini-stage" viewBox="-3.6 -3.6 7.2 7.2" role="img" aria-label={tr(`速率 ${speed} 公尺每秒`, `Speed ${speed} metres per second`)}>
                  <Ring r={2} />
                  <Sweep r={2} from={(speed / 2) * Math.max(0, t - 1)} sweep={(speed / 2) * Math.min(1, t)} angle={false} />
                  <Dot at={k.position} />
                  <Vector from={k.position} to={tip(k.position, k.velocity, V)} color={Q.velocity} />
                </svg>
                <figcaption><b>v = {speed} m/s</b><span>{tr(`最近 ${fmt(Math.min(1, t), 1)} s 走 ${fmt(speed * Math.min(1, t), 1)} m`, `${fmt(speed * Math.min(1, t), 1)} m in the last ${fmt(Math.min(1, t), 1)} s`)}</span><span className="ex-bar-m"><i style={{ width: `${(speed * Math.min(1, t) / 6) * 100}%`, background: Q.arc }} /></span></figcaption>
              </figure>
            );
          })}
        </div>
        <Note>{tr("綠弧與綠條是最近 1 s 走過的路程，三格同一比例。", "Green arcs and bars: the distance gone in the last 1 s, on one scale.")}</Note>
      </section>
      <section className="ex-card ex-wide" aria-label={tr("比較：同一角速度，不同半徑", "Comparison: same angular velocity, different radii")}>
        <h2>{tr("同一角速度（目前 ", "Same angular velocity (current ")}ω = {rateText(w, unit)}{tr("），不同半徑", "), different radii")} <Preset>R = {tr("1、2、3", "1, 2, 3")} m</Preset></h2>
        <div className="ex-compare-rad">
          <Viewer className="ex-stage ex-figure" box={[-4.8, -4.8, 9.6, 9.6]} label={tr("三個同心圓上的速度向量，長度與半徑成正比", "Velocity vectors on three concentric circles, each as long as its radius is large")}>
            {[1, 2, 3].map((r) => {
              const k = ucmKinematics({ radius: r, omega: w, theta0: 0 }, t);
              return <g key={r}><Ring r={r} /><Dot at={k.position} /><Vector from={k.position} to={tip(k.position, k.velocity, V)} color={Q.velocity} /></g>;
            })}
            <Radius r={3} angle={w * t} />
          </Viewer>
          <dl className="ex-now">
            {[1, 2, 3].map((r) => <div key={r} data-q="v"><dt>R = {r} m</dt><dd data-testid={`radius-${r}`}>v = {fmt(r * Math.abs(w))} m/s</dd><span className="ex-bar-m" aria-hidden><i style={{ width: `${((r * Math.abs(w)) / 9) * 100}%`, background: Q.velocity }} /></span></div>)}
          </dl>
        </div>
        <Note>{tr("三點始終在同一條半徑上；離圓心越遠，同一時間走得越長。", "The three points stay on one radius; the further out, the longer the path in the same time.")}</Note>
      </section>
    </SubView>
  );
  return (
    <div className="ex-grid">
      <div className="ex-main">
        <Viewer className="ex-stage ex-square ex-single" box={[-4.8, -4.8, 9.6, 9.6]} label={tr("走過的弧與此刻的速度向量", "The arc travelled and the velocity now")} bar={<ClockBar clock={clock} />}>
            <Ring r={R} />
            <Sweep r={R} from={w * t1} sweep={i.dtheta} />
            <Radius r={R} angle={w * t} />
            <Dot at={now.position} />
            <Vector testId="velocity" from={now.position} to={head} color={Q.velocity} label="v" />
            <Mark k="vel" x={head[0] + 0.5} y={-head[1] - 0.4} />
            <Mark k="path" x={-R * 0.75} y={R * 0.75} />
        </Viewer>
        {time}
      </div>
      <aside className="ex-side">
        <SecondaryNav panels={["compare"]} open={open} />
        <Definition
          title={<><Term k="v">{tr("切線速率", "Tangential speed")} <C q="velocity">v</C></Term>{tr("　", "  ")}<Term k="vel">{tr("速度", "Velocity")}</Term>{tr("（m/s）", " (m/s)")}</>}
          defs={<>
            <p><C q="velocity">v</C> = <Fraction top={<C q="arc">Δs</C>} bottom={<C q="time">Δt</C>} />{i.dt > 0
              ? <> = <Fraction top={<C q="arc">{fmt(i.path)} m</C>} bottom={<C q="time">{fmt(i.dt)} s</C>} /> {sign(i.path / i.dt, Number(fmt(i.path)) / Number(fmt(i.dt)))} <b data-testid="ratio">{fmt(i.path / i.dt)} m/s</b></>
              : <span data-testid="ratio">{tr("　Δt = 0 時比值沒有定義", "   The ratio is undefined when Δt = 0")}</span>}</p>
            <p>{tr(<>速度：量值 = <C q="velocity">v</C>，方向沿切線。</>, <>Velocity: magnitude = <C q="velocity">v</C>, direction along the tangent.</>)}</p>
          </>}
          relations={<MotionEquation kind="v" motion={motion} held={held} setHeld={setHeld} />}>
          <Note>{w === 0 ? tr("靜止：速度是零向量，沒有方向。", "At rest: the velocity is the zero vector and has no direction.") : tr("藍色箭頭的長度是速率，方向是此刻的運動方向。速率固定，箭頭方向一直在變。", "The blue arrow’s length is the speed and it points the way the particle is moving now. The speed is constant; the direction keeps changing.")}</Note>
          {sliders}
        </Definition>
      </aside>
    </div>
  );
}

interface AccState extends Motion { dt: number }

function AccelerationView({ clock, state, setState, time }: { clock: ClockApi; state: AccState; setState: (s: AccState) => void; time: ReactNode }) {
  const unit = useAngleUnit();
  const [held, setHeld] = useState<UcmVar>("R");
  const { panel, open, close } = useSecondary();
  const tr = useT();
  const { radius: R, omega: w, dt } = state;
  const { t } = clock;
  const setup = { radius: R, omega: w, theta0: 0 };
  const c = compareInstants(setup, t, dt);
  const k1 = ucmKinematics(setup, t);
  const k2 = ucmKinematics(setup, t + dt);
  const aNow = magnitude(c.accelerationAtT1);
  const aBar = magnitude(c.averageAcceleration);
  const origin: Vec2 = [0, 0];
  const sliders = <MotionSliders motion={state} vars={["R", "v", "w", "a"]} held={held} setHeld={setHeld} limits={ACC_LIMITS} onSet={(q, value) => setState({ ...state, ...applyTo(state, q, value, held, ACC_LIMITS) })} />;
  const interval = <Slider label={tr("時間間隔 Δt（起點是時間軸上的 t）", "Time interval Δt (starting at t on the timeline)")} time value={dt} min={0} max={4} stepBy={0.05} unit="s" onChange={(next) => setState({ ...state, dt: next })} />;
  if (panel) return (
    <SubView panel={panel} subject={tr("加速度", "Acceleration")} close={close} state={<>R = {fmt(R)} m{tr("，", ", ")}ω = {rateText(w, unit)}{tr("，", ", ")}Δt = {fmt(dt)} s{tr("，", ", ")}a = {fmt(aNow)} m/s²</>} controls={<>{sliders}{interval}</>} time={time}>
      {panel === "compare" ? <>
      <AccelerationSizes t={t} title={tr("固定切線速率 v = 3 m/s", "Tangential speed held at v = 3 m/s")} note={tr("半徑越小，速度方向轉得越快，a 越大（a = v²/R）。", "A smaller radius turns the velocity faster, so a is larger (a = v²/R).")} id="same-v" omega={(r) => 3 / r} />
      <AccelerationSizes t={t} title={tr(`固定角速度 ω = ${rateText(1.5, unit)}`, `Angular velocity held at ω = ${rateText(1.5, unit)}`)} note={tr("半徑越大，速率越大，a 越大（a = Rω²）。", "A larger radius means a higher speed, so a is larger (a = Rω²).")} id="same-w" omega={() => 1.5} />
      </> : <>
        <p className="ex-relation">a<sub>{tr("平均", "avg")}</sub> = Δv/Δt{tr("，量值 ", ", magnitude ")}{dt > 0 ? <b data-testid="abar-value">{fmt(aBar)} m/s²</b> : tr("沒有定義（Δt = 0）", "undefined (Δt = 0)")}{tr("；瞬時量值 ", "; instantaneous magnitude ")}<b>{fmt(aNow)} m/s²</b>{tr("。", ".")}</p>
        <div className="ex-pair">
          <figure className="ex-hodo-figure">
            <figcaption><Term k="dv">Δv = v₂ − v₁</Term></figcaption>
            <Viewer className="ex-stage ex-figure" box={[-4.2, -4.2, 8.4, 8.4]} label={tr("速度向量三角形", "Velocity vector triangle")}>
              <Vector from={origin} to={tip(origin, c.v1, VD)} color={Q.velocity} label="v₁" />
              <Vector from={origin} to={tip(origin, c.v2, VD)} color={Q.velocity} dash="0.22 0.12" label="v₂" />
              <Vector from={tip(origin, c.v1, VD)} to={tip(origin, c.v2, VD)} color={Q.dv} />
              <line x1={-3.9} y1={3.8} x2={-3.9 + 2 * VD} y2={3.8} stroke={Q.radius} strokeWidth={0.1} />
              <text className="ex-svg-label" x={-3.9} y={3.5} fill={Q.radius}>2 m/s</text>
            </Viewer>
          </figure>
          <figure className="ex-hodo-figure">
            <figcaption>{tr(<><Term k="abar">平均</Term>（虛線）與<Term k="a">瞬時</Term>（實線）</>, <><Term k="abar">Average</Term> (dashed) and <Term k="a">instantaneous</Term> (solid)</>)}</figcaption>
            <Viewer className="ex-stage ex-figure" box={[-4.2, -4.2, 8.4, 8.4]} label={tr("平均與瞬時加速度", "Average and instantaneous acceleration")}>
              <circle cx={0} cy={0} r={aNow * AD} fill="none" stroke={Q.guide} strokeWidth={0.04} strokeDasharray="0.18 0.14" />
              <Vector from={origin} to={tip(origin, c.accelerationAtT1, AD)} color={Q.acceleration} />
              <Vector testId="a-bar" from={origin} to={tip(origin, c.averageAcceleration, AD)} color={Q.acceleration} dash="0.22 0.12" />
              <line x1={-3.9} y1={3.8} x2={-3.9 + 5 * AD} y2={3.8} stroke={Q.radius} strokeWidth={0.1} />
              <text className="ex-svg-label" x={-3.9} y={3.5} fill={Q.radius}>5 m/s²</text>
            </Viewer>
          </figure>
        </div>
        <Link className="ex-btn ex-again" href={advancedHref(state, tr("zh-TW", "en"))}>{tr("速度空間、兩時刻推導（進階分析）", "Velocity space and two-instant derivation (advanced)")}</Link>
      </>}
    </SubView>
  );
  return (
    <div className="ex-grid">
      <div className="ex-main">
        <Viewer className="ex-stage ex-square ex-single" box={[-4.8, -4.8, 9.6, 9.6]} label={tr("兩個時刻的位置、速度與此刻的加速度", "Position and velocity at two instants, and the acceleration now")} bar={<ClockBar clock={clock} />}>
            <Ring r={R} />
            <Sweep r={R} from={w * t} sweep={w * dt} />
            <Radius r={R} angle={w * t} />
            <Radius r={R} angle={w * (t + dt)} dash="0.14 0.1" />
            <Dot at={k1.position} />
            <circle cx={k2.position[0]} cy={-k2.position[1]} r={0.2} fill="none" stroke={Q.radius} strokeWidth={0.07} />
            <Vector from={k1.position} to={tip(k1.position, k1.velocity, V)} color={Q.velocity} label="v₁" />
            <Vector from={k2.position} to={tip(k2.position, k2.velocity, V)} color={Q.velocity} dash="0.22 0.12" label="v₂" />
            <Vector testId="a-now" from={k1.position} to={tip(k1.position, k1.acceleration, AD)} color={Q.acceleration} label="a" />
            <Mark k="a" x={-0.5} y={0.5} />
        </Viewer>
        {time}
      </div>
      <aside className="ex-side">
        <SecondaryNav panels={["compare", "analysis"]} open={open} />
        <Definition
          title={<><Term k="abar">{tr("平均加速度", "Average acceleration")}</Term>{tr("　", "  ")}<Term k="a">{tr("瞬時加速度", "Instantaneous acceleration")}</Term>{tr("（m/s²）", " (m/s²)")}</>}
          defs={<>
            <p>a<sub>{tr("平均", "avg")}</sub> = <Fraction top={<Term k="dv">Δv</Term>} bottom={<C q="time">Δt</C>} />{dt > 0
              ? <>{tr("，量值 ", ", magnitude ")}<Fraction top={<>{fmt(magnitude(c.dv))} m/s</>} bottom={<C q="time">{fmt(dt)} s</C>} /> = <b data-testid="abar-value">{fmt(aBar)} m/s²</b></>
              : <span data-testid="abar-value">{tr("　Δt = 0 時沒有定義", "   Undefined when Δt = 0")}</span>}</p>
            <p>{tr(<>a(t) = 當 Δt → 0 時 a<sub>平均</sub> 趨近的向量</>, <>a(t) = the vector that a<sub>avg</sub> approaches as Δt → 0</>)}</p>
          </>}
          relations={<><MotionEquation kind="a" motion={state} held={held} setHeld={setHeld} /><p className="ex-muted">{tr("瞬時加速度量值 ", "Instantaneous acceleration: ")}<b data-testid="a-value">{fmt(aNow)} m/s²</b>{tr("，指向圓心。", ", towards the centre.")}</p></>}>
          {interval}
          <p className="ex-muted">{w === 0 ? tr("靜止：速度不變，加速度為零。", "At rest: the velocity does not change and the acceleration is zero.")
            : dt === 0 ? tr("兩個時刻重合：只剩瞬時加速度。", "The two instants coincide: only the instantaneous acceleration remains.")
            : c.fullTurnOrMore ? tr("Δt 已超過一整圈：平均值仍照定義計算，但不代表任何一刻。", "Δt exceeds one full turn: the average still follows the definition but describes no instant.")
            : tr(<>a<sub>平均</sub> 與 Δv 同方向；把 Δt 拉小，虛線箭頭靠上實線箭頭。</>, <>a<sub>avg</sub> points the same way as Δv; shrink Δt and the dashed arrow closes on the solid one.</>)}</p>
          {sliders}
        </Definition>
      </aside>
    </div>
  );
}

function AccelerationSizesView({ t, title, note, id, omega }: { t: number; title: string; note: string; id: string; omega: (r: number) => number }) {
  const tr = useT();
  return (
    <section className="ex-card ex-wide" aria-label={title}>
      <h2>{title}{tr("，不同半徑", ", different radii")}</h2>
      <div className="ex-three">
        {[1, 2, 3].map((r) => {
          const k = ucmKinematics({ radius: r, omega: omega(r), theta0: 0 }, t);
          return (
            <figure key={r} className="ex-dial" data-testid={`${id}-${r}`}>
              <svg className="ex-mini-stage" viewBox="-4 -4 8 8" role="img" aria-label={tr(`半徑 ${r} 公尺，加速度 ${fmt(k.centripetal)}`, `Radius ${r} metres, acceleration ${fmt(k.centripetal)}`)}>
                <Ring r={r} />
                <Dot at={k.position} />
                <Vector from={k.position} to={tip(k.position, k.velocity, V)} color={Q.velocity} />
                <Vector from={k.position} to={tip(k.position, k.acceleration, AD)} color={Q.acceleration} />
              </svg>
              <figcaption><b>R = {r} m</b><span>a = {fmt(k.centripetal)} m/s²</span><span className="ex-bar-m" aria-hidden><i style={{ width: `${(k.centripetal / 12) * 100}%`, background: Q.acceleration }} /></span></figcaption>
            </figure>
          );
        })}
      </div>
      <Note>{note}</Note>
    </section>
  );
}

export const Speed = typed(SpeedView);

export const Acceleration = typed(AccelerationView);

const AccelerationSizes = typed(AccelerationSizesView);
