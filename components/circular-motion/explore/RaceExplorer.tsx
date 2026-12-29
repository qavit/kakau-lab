"use client";

import { useRef, useState } from "react";
import { EXPLORE_LIMITS as L, applyLock, makeBody, setOmega, setRadius, type Body, type Lock } from "@/models/circular-motion-explore";
import { ucmKinematics, ucmPeriod } from "@/lib/science/circularMotion";
import { A_SCALE, Orbit, Shell, Slider, TAU, Transport, V_SCALE, Vector, arcPath, fmt, fold, useBodies } from "./shared";

const NAMES = ["甲", "乙"];
const COLORS = ["#ffd36b", "#59b8ff"];
const CX = [-3.3, 3.3];
const LOCKS: [Lock, string][] = [["free", "各跑各的"], ["omega", "轉得一樣快"], ["speed", "跑得一樣快"]];
type Show = { v: boolean; a: boolean; period: boolean };
const SHOWS: [keyof Show, string][] = [["v", "速度"], ["a", "加速度"], ["period", "一圈多久"]];

/** Direction A: two bodies side by side. Every discovery comes from a difference between them. */
export default function RaceExplorer() {
  const { bodies, setBodies, playing, setPlaying, heldRef, reset } = useBodies(() => [makeBody(1.2, 1.5), makeBody(2.4, 1.5)]);
  const [lock, setLock] = useState<Lock>("omega");
  const [show, setShow] = useState<Show>({ v: false, a: false, period: false });
  const svg = useRef<SVGSVGElement>(null);
  const chooseLock = (next: Lock) => { setLock(next); setBodies((list) => applyLock(list, next).map((b) => ({ ...b, theta: 0, turned: 0, path: 0 }))); };
  const radius = (i: number, r: number) => setBodies((list) => setRadius(list, i, r, lock));
  const omega = (i: number, w: number) => setBodies((list) => setOmega(list, i, w, lock));

  const kin = bodies.map((b) => ucmKinematics({ radius: b.radius, omega: b.omega, theta0: b.theta }, 0));
  const track = Math.max(10, Math.ceil(Math.max(...bodies.map((b) => b.path)) / 10) * 10);
  const rows: { key: string; label: string; unit: string; value: (b: Body, i: number) => number | null; visible: boolean }[] = [
    { key: "R", label: "半徑 R", unit: "m", value: (b) => b.radius, visible: true },
    { key: "w", label: "角速度 ω", unit: "rad/s", value: (b) => Math.abs(b.omega), visible: true },
    { key: "v", label: "速率 v", unit: "m/s", value: (_, i) => kin[i].speed, visible: true },
    { key: "a", label: "加速度 a", unit: "m/s²", value: (_, i) => kin[i].centripetal, visible: show.a },
    { key: "T", label: "週期 T", unit: "s", value: (b) => ucmPeriod({ radius: b.radius, omega: b.omega, theta0: 0 }), visible: show.period },
  ];

  return (
    <Shell title="兩個一起跑" other={{ href: "/circular-motion/explore/lens", label: "換方向 B" }}>
      <p className="ex-lead">拖圓圈改大小，抓住小球甩一下改快慢。</p>
      <div className="ex-grid">
        <div className="ex-main">
          <div className="ex-seg" role="group" aria-label="兩個球的比賽規則">
            {LOCKS.map(([k, label]) => <button key={k} type="button" aria-pressed={lock === k} onClick={() => chooseLock(k)}>{label}</button>)}
          </div>
          <div className="ex-stage">
            <svg ref={svg} viewBox="-6.8 -3.9 13.6 7.5" role="group" aria-label="兩個做等速圓周運動的球">
              {bodies.map((b, i) => (
                <Orbit key={i} svg={svg} index={i} body={b} cx={CX[i]} color={COLORS[i]} name={NAMES[i]} heldRef={heldRef}
                  onBody={(next) => setBodies((list) => list.map((x, j) => (j === i ? next(x) : x)))} onRadius={(r) => radius(i, r)} onOmega={(w) => omega(i, w)}
                  over={<>
                    {show.v && <Vector testId={`v-${i}`} from={[CX[i] + kin[i].position[0], kin[i].position[1]]} to={[CX[i] + kin[i].position[0] + kin[i].velocity[0] * V_SCALE, kin[i].position[1] + kin[i].velocity[1] * V_SCALE]} color="#e8f1f6" label="v" />}
                    {show.a && <Vector testId={`a-${i}`} from={[CX[i] + kin[i].position[0], kin[i].position[1]]} to={[CX[i] + kin[i].position[0] + kin[i].acceleration[0] * A_SCALE, kin[i].position[1] + kin[i].acceleration[1] * A_SCALE]} color="#ff8fb1" dash="0.22 0.08" label="a" />}
                  </>}>
                  <line x1={CX[i]} y1={0} x2={CX[i] + kin[i].position[0]} y2={-kin[i].position[1]} stroke={COLORS[i]} strokeWidth={0.05} opacity={0.6} />
                  {b.turned % TAU > 0.01 && <path d={arcPath(CX[i], b.radius, b.omega < 0 ? b.theta : b.theta - (b.turned % TAU), b.turned % TAU)} fill="none" stroke={COLORS[i]} strokeWidth={0.14} opacity={0.75} />}
                </Orbit>
              ))}
              {CX.map((cx, i) => <text key={i} x={cx} y={-3.35} textAnchor="middle" className="ex-svg-label" fill={COLORS[i]}>{NAMES[i]}</text>)}
            </svg>
          </div>
          <div className="ex-chips" role="group" aria-label="再多看一點">
            <span>再多看：</span>
            {SHOWS.map(([k, label]) => <button key={k} type="button" className="ex-btn" aria-pressed={show[k]} onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))}>{label}</button>)}
          </div>
          <Transport playing={playing} setPlaying={setPlaying} reset={reset} />
          <section className="ex-card" aria-label="跑了多遠、轉了幾圈">
            <h2>跑了多遠、轉了幾圈</h2>
            {bodies.map((b, i) => (
              <div key={i} className="ex-track">
                <b style={{ color: "inherit" }}>{NAMES[i]}</b>
                <div className="ex-bar"><i style={{ width: `${(b.path / track) * 100}%`, background: COLORS[i] }} /></div>
                <span data-testid={`path-${i}`}>{fmt(b.path, 1)} m</span>
                <span data-testid={`turns-${i}`}>{fmt(b.turned / TAU)} 圈</span>
                <span className="ex-muted">現在 {Math.round((fold(b.theta) * 180) / Math.PI)}°</span>
              </div>
            ))}
            <p className="ex-muted">直條滿格 = {track} m</p>
          </section>
        </div>
        <aside className="ex-side">
          <table className="ex-table">
            <caption className="ex-sr">甲乙各量與比值</caption>
            <thead><tr><th scope="col">量</th><th scope="col">甲</th><th scope="col">乙</th><th scope="col">乙是甲的</th></tr></thead>
            <tbody>
              {rows.filter((r) => r.visible).map((r) => {
                const [a, b] = bodies.map((x, i) => r.value(x, i));
                return (
                  <tr key={r.key} data-testid={`row-${r.key}`}>
                    <th scope="row">{r.label}<small>{r.unit}</small></th>
                    <td>{a === null ? "—" : fmt(a)}</td><td>{b === null ? "—" : fmt(b)}</td>
                    <td className="ex-ratio">{a === null || b === null || a === 0 ? "—" : `${fmt(b / a)} 倍`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {[0, 1].map((i) => (
            <fieldset key={i} className="ex-card">
              <legend>{NAMES[i]}</legend>
              <Slider label={`${NAMES[i]}的半徑`} value={bodies[i].radius} min={L.radius.min} max={L.radius.max} stepBy={0.05} unit="m" onChange={(r) => radius(i, r)} />
              <Slider label={`${NAMES[i]}的角速度（正為逆時針）`} value={bodies[i].omega} min={L.omega.min} max={L.omega.max} stepBy={0.1} unit="rad/s" onChange={(w) => omega(i, w)} />
            </fieldset>
          ))}
          <details className="ex-card">
            <summary>可以試試（不是作業）</summary>
            <ul>
              <li>「轉得一樣快」時，把乙的圓拉到兩倍大。誰走得遠？誰先轉完一圈？</li>
              <li>換成「跑得一樣快」。現在誰先轉完？</li>
              <li>打開「加速度」，切換兩種規則：大圓的箭頭比較長還是比較短？</li>
            </ul>
          </details>
          <p className="ex-muted">同一種箭頭用固定比例畫，可以彼此比長短；v 和 a 的長短不能互比。</p>
        </aside>
      </div>
    </Shell>
  );
}
