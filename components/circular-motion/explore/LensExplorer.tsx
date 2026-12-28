"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { EXPLORE_LIMITS as L, makeBody, setOmega, setRadius } from "@/models/circular-motion-explore";
import { compareInstants, magnitude, ucmKinematics, ucmPeriod, type Vec2 } from "@/lib/science/circularMotion";
import { A_SCALE, Orbit, Shell, Slider, TAU, Transport, V_SCALE, Vector, arcPath, deg, fmt, fold, useBodies } from "./shared";

type Lens = "angle" | "lap" | "v" | "a" | "dv";
const LENSES: [Lens, string][] = [["angle", "轉到哪"], ["lap", "一圈多久"], ["v", "多快"], ["a", "往哪加速"], ["dv", "速度怎麼變"]];
const WHITE = "#e8f1f6";
const PINK = "#ff8fb1";
const GOLD = "#ffd36b";

/** Direction B: one body, and a choice of what to look at. Only the chosen quantity is on screen. */
export default function LensExplorer() {
  const { bodies, setBodies, playing, setPlaying, heldRef, reset } = useBodies(() => [makeBody(2, 1)]);
  const [lens, setLens] = useState<Lens>("angle");
  const [unit, setUnit] = useState<"rad" | "deg">("rad");
  const [keepSpeed, setKeepSpeed] = useState(false);
  const [dt, setDt] = useState(1);
  const svg = useRef<SVGSVGElement>(null);
  const b = bodies[0];
  const R = b.radius;
  const w = b.omega;
  const setup = { radius: R, omega: w, theta0: b.theta };
  const kin = ucmKinematics(setup, 0);
  const T = ucmPeriod(setup);
  const angle = fold(b.theta);
  const arc = R * angle;
  const at = (v: Vec2, s: number): [number, number] => [kin.position[0] + v[0] * s, kin.position[1] + v[1] * s];
  const radius = (r: number) => setBodies((list) => setRadius(list, 0, r, "free", keepSpeed));
  const omega = (next: number) => setBodies((list) => setOmega(list, 0, next, "free"));
  const thetaText = unit === "rad" ? `${fmt(angle)} rad` : `${fmt(deg(angle), 0)}°`;

  return (
    <Shell title="一顆球，五種看法" other={{ href: "/circular-motion/explore/race", label: "換方向 A" }}>
      <p className="ex-lead">抓住小球拖一拖、甩一下；拖虛線圓改大小。</p>
      <div className="ex-grid">
        <div className="ex-main">
          <div className="ex-seg ex-lenses" role="group" aria-label="想看什麼">
            {LENSES.map(([k, label]) => <button key={k} type="button" aria-pressed={lens === k} onClick={() => setLens(k)}>{label}</button>)}
          </div>
          <div className="ex-stage ex-square">
            <svg ref={svg} viewBox="-4.2 -4.2 8.4 8.4" role="group" aria-label="做等速圓周運動的球">
              <Orbit svg={svg} index={0} body={b} cx={0} color={GOLD} name="球" heldRef={heldRef}
                onBody={(next) => setBodies((list) => [next(list[0])])} onRadius={radius} onOmega={omega}>
                <line x1={0} y1={0} x2={kin.position[0]} y2={-kin.position[1]} stroke={WHITE} strokeWidth={0.05} />
                {lens === "dv" && (
                  <g data-testid="before">
                    <circle cx={R * Math.cos(b.theta - w * dt)} cy={-R * Math.sin(b.theta - w * dt)} r={0.2} fill="none" stroke="#8fb3c9" strokeWidth={0.07} />
                    <text className="ex-svg-label" x={(R + 0.55) * Math.cos(b.theta - w * dt)} y={-(R + 0.55) * Math.sin(b.theta - w * dt) + 0.12} fill="#8fb3c9" textAnchor="middle">之前</text>
                  </g>
                )}
                <text className="ex-svg-label" x={kin.position[0] / 2} y={-kin.position[1] / 2 - 0.15} fill={WHITE} textAnchor="middle">R</text>
                {lens === "angle" && (
                  <g data-testid="arc">
                    <line x1={0} y1={0} x2={R} y2={0} stroke={WHITE} strokeWidth={0.03} strokeDasharray="0.1 0.08" />
                    {angle > 0.01 && <path d={arcPath(0, R, 0, angle)} fill="none" stroke={GOLD} strokeWidth={0.16} />}
                    {angle > 0.01 && <path d={arcPath(0, 0.55, 0, angle)} fill="none" stroke={GOLD} strokeWidth={0.06} />}
                    {[1, 2, 3, 4, 5, 6].filter((k) => k <= angle).map((k) => (
                      <g key={k}>
                        <circle cx={R * Math.cos(k)} cy={-R * Math.sin(k)} r={0.09} fill="#fff" />
                        <text className="ex-svg-label" x={(R + 0.42) * Math.cos(k)} y={-(R + 0.42) * Math.sin(k) + 0.12} fill="#fff" textAnchor="middle">{k}</text>
                      </g>
                    ))}
                    <text className="ex-svg-label" x={0.8 * Math.cos(angle / 2)} y={-0.8 * Math.sin(angle / 2) + 0.12} fill={GOLD} textAnchor="middle">θ</text>
                  </g>
                )}
                {lens === "lap" && (
                  <g>
                    <line x1={R - 0.3} y1={0} x2={R + 0.3} y2={0} stroke={WHITE} strokeWidth={0.1} />
                    {b.lap.angle > 0.01 && <path d={arcPath(0, 0.8, 0, b.lap.angle)} fill="none" stroke={GOLD} strokeWidth={0.3} opacity={0.8} />}
                  </g>
                )}
                {(lens === "v" || lens === "a" || lens === "dv") && <Vector testId="v" from={kin.position as [number, number]} to={at(kin.velocity, V_SCALE)} color={WHITE} label="v" />}
                {lens === "a" && <Vector testId="a" from={kin.position as [number, number]} to={at(kin.acceleration, A_SCALE)} color={PINK} dash="0.2 0.1" label="a" />}
              </Orbit>
            </svg>
          </div>
          <Transport playing={playing} setPlaying={setPlaying} reset={reset} />
        </div>

        <aside className="ex-side">
          <section className="ex-card ex-readout" aria-live="off" aria-label="看到的量">
            {lens === "angle" && (
              <>
                <h2>弧長 = 半徑 × 角度</h2>
                <p className="ex-eq" data-testid="eq">s = R θ　<b>{fmt(arc)} m = {fmt(R)} m × {fmt(angle)}</b></p>
                <div className="ex-ruler" aria-label={`弧長拉直：${fmt(angle)} 個半徑長`}>
                  <i style={{ width: `${(angle / TAU) * 100}%` }} />
                  {[1, 2, 3, 4, 5, 6].map((k) => <u key={k} style={{ left: `${(k / TAU) * 100}%` }}>{k}</u>)}
                </div>
                <p>把圓弧拉直，用<strong>半徑</strong>當尺量：現在是 <b>{fmt(angle)}</b> 個半徑長。這個「幾個半徑」就是弧度。</p>
                <p data-testid="theta">角度 θ = {thetaText}　<button type="button" className="ex-btn" onClick={() => setUnit(unit === "rad" ? "deg" : "rad")}>改用{unit === "rad" ? "角度" : "弧度"}</button></p>
                <p className="ex-muted">把圓拉大再看一次：同樣的角度，弧變長了，「幾個半徑」呢？</p>
              </>
            )}
            {lens === "lap" && (
              <>
                <h2>繞一圈多久</h2>
                <dl>
                  <div><dt>週期 T</dt><dd data-testid="period">{T === null ? "—" : `${fmt(T)} s`}</dd></div>
                  <div><dt>頻率 f</dt><dd>{T === null ? "0 Hz" : `${fmt(1 / T)} Hz`}</dd></div>
                  <div><dt>每分鐘</dt><dd>{T === null ? "0" : fmt(60 / T, 1)} RPM</dd></div>
                  <div><dt>已轉</dt><dd>{fmt(b.turned / TAU)} 圈</dd></div>
                  <div><dt>上一圈碼表</dt><dd data-testid="lap">{b.lap.last === null ? "跑完一圈才有" : `${fmt(b.lap.last)} s`}</dd></div>
                </dl>
                <p className="ex-eq">T = 2π / ω　f = 1 / T</p>
                <p className="ex-muted">把圓拉大（保持轉速），一圈要花的時間有變嗎？</p>
              </>
            )}
            {lens === "v" && (
              <>
                <h2>多快、往哪走</h2>
                <p className="ex-eq" data-testid="eq">v = R ω　<b>{fmt(kin.speed)} m/s = {fmt(R)} m × {fmt(Math.abs(w))} rad/s</b></p>
                <p>箭頭永遠貼著圓走（切線方向）。長度是速率，方向一直在換。</p>
              </>
            )}
            {lens === "a" && (
              <>
                <h2>速度方向一直變，所以有加速度</h2>
                <p className="ex-eq" data-testid="eq">a = R ω²　<b>{fmt(kin.centripetal)} m/s² = {fmt(R)} m × ({fmt(Math.abs(w))} rad/s)²</b></p>
                <p className="ex-eq">同一個值：a = v² / R = {fmt(kin.speed)}² / {fmt(R)}</p>
                <p>箭頭永遠指向圓心。把轉速變兩倍，箭頭變幾倍？</p>
              </>
            )}
            {lens === "dv" && <Change setup={setup} dt={dt} setDt={setDt} />}
          </section>

          <section className="ex-card" aria-label="控制">
            <Slider label="半徑" value={R} min={L.radius.min} max={L.radius.max} stepBy={0.05} unit="m" onChange={radius} />
            <Slider label="角速度（正為逆時針）" value={w} min={L.omega.min} max={L.omega.max} stepBy={0.1} unit="rad/s" onChange={omega} />
            <div className="ex-seg" role="group" aria-label="改半徑時保持不變的量">
              <button type="button" aria-pressed={!keepSpeed} onClick={() => setKeepSpeed(false)}>改半徑時：轉速不變</button>
              <button type="button" aria-pressed={keepSpeed} onClick={() => setKeepSpeed(true)}>速率不變</button>
            </div>
          </section>
        </aside>
      </div>
    </Shell>
  );
}

/** The advanced lens: velocity arrows brought to one origin, over the interval that ends now. */
function Change({ setup, dt, setDt }: { setup: { radius: number; omega: number; theta0: number }; dt: number; setDt: (v: number) => void }) {
  const c = compareInstants(setup, -dt, dt);
  const speed = Math.abs(setup.omega) * setup.radius;
  const scale = speed > 0 ? 3 / speed : 1;
  const p = (v: Vec2): [number, number] => [v[0] * scale, v[1] * scale];
  return (
    <>
      <h2>把前後兩個速度放在一起</h2>
      <svg className="ex-hodo" viewBox="-4.4 -4.4 8.8 8.8" role="img" aria-label="速度向量與速度變化量">
        <circle cx={0} cy={0} r={speed * scale} fill="none" stroke="#8fb3c9" strokeWidth={0.05} strokeDasharray="0.18 0.14" />
        <Vector from={[0, 0]} to={p(c.v1)} color="#8fb3c9" label="之前" />
        <Vector from={[0, 0]} to={p(c.v2)} color={WHITE} label="現在" />
        <Vector testId="dv" from={p(c.v1)} to={p(c.v2)} color={GOLD} />
        {magnitude(c.dv) * scale > 0.3 && <text className="ex-svg-label" x={(p(c.v1)[0] + p(c.v2)[0]) * 0.66} y={-(p(c.v1)[1] + p(c.v2)[1]) * 0.66 + 0.12} fill={GOLD} textAnchor="middle">Δv</text>}
      </svg>
      <Slider label="相隔多久 Δt" value={dt} min={0.05} max={3} stepBy={0.05} unit="s" onChange={setDt} />
      <dl>
        <div><dt>|Δv|</dt><dd>{fmt(magnitude(c.dv))} m/s</dd></div>
        <div><dt>平均加速度 |Δv/Δt|</dt><dd data-testid="abar">{fmt(magnitude(c.averageAcceleration))} m/s²</dd></div>
        <div><dt>瞬時加速度 a</dt><dd>{fmt(magnitude(c.accelerationAtT1))} m/s²</dd></div>
      </dl>
      <p>把 Δt 拉小，平均值會靠近哪個數？{c.fullTurnOrMore ? "（現在 Δt 超過一整圈，平均值已經不能代表任何一刻。）" : "Δv 指向這段時間「正中間」那一刻的圓心方向。"}</p>
      <Link className="ex-btn" href="/circular-motion">深入：兩個空間與完整推導</Link>
    </>
  );
}
