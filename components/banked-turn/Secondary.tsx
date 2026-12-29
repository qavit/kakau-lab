"use client";

import { useT } from "@/components/circular-motion/explore/locale";
import { evaluateBank, speedLimits } from "@/lib/science/bankedTurn";
import { RANGES, evaluate, rad, type Setup } from "@/models/banked-turn";
import SpeedBand from "./SpeedBand";
import { frictionDirection, kN, ms, situation, topSpeed } from "./text";

/** The same car, speed and radius on three roads. */
export function Compare({ setup }: { setup: Setup }) {
  const tr = useT();
  const cases = [
    { key: "flat", name: tr("平面彎道", "Flat curve"), s: { ...setup, theta: 0 } },
    { key: "ice", name: tr("無摩擦傾斜彎道", "Frictionless banked"), s: { ...setup, mu: 0 } },
    { key: "banked", name: tr("傾斜彎道＋摩擦", "Banked with friction"), s: setup },
  ].map((c) => ({ ...c, state: evaluate(c.s) }));
  const rows: [string, (c: (typeof cases)[number]) => string][] = [
    [tr("傾角 θ", "Bank θ"), (c) => `${c.s.theta.toFixed(1)}°`],
    [tr("摩擦係數 μs", "Friction μs"), (c) => c.s.mu.toFixed(2)],
    [tr("這個車速可維持？", "Holds at this speed?"), (c) => (c.state.feasible ? tr("可以", "yes") : tr("不行", "no"))],
    [tr("正向力 N", "Normal N"), (c) => kN(c.state.normal) + (c.state.feasible ? "" : tr("（所需）", " (required)"))],
    [tr("摩擦力 |f|", "Friction |f|"), (c) => kN(Math.abs(c.state.friction)) + (c.state.feasible ? "" : tr("（所需）", " (required)"))],
    [tr("摩擦力方向", "Friction direction"), (c) => frictionDirection(c.state, c.s.theta, tr)],
    ["v_min", (c) => ms(c.state.vMin)],
    ["v_max", (c) => topSpeed(c.state.vMax, tr)],
  ];
  return (
    <div>
      <p className="sx-muted">{tr(`三者共用 r = ${setup.r.toFixed(0)} m、v = ${setup.v.toFixed(1)} m/s、m = ${setup.m.toFixed(0)} kg。`, `All three share r = ${setup.r.toFixed(0)} m, v = ${setup.v.toFixed(1)} m/s, m = ${setup.m.toFixed(0)} kg.`)}</p>
      <div className="sx-scroll" tabIndex={0} role="region" aria-label={tr("比較表", "Comparison table")}>
        <table className="sx-table bank-table"><thead><tr><th scope="col">{tr("項目", "Quantity")}</th>{cases.map((c) => <th scope="col" key={c.key}>{c.name}</th>)}</tr></thead>
          <tbody>{rows.map(([name, value]) => <tr key={name}><th scope="row">{name}</th>{cases.map((c) => <td key={c.key} data-testid={`cmp-${c.key}`}>{value(c)}</td>)}</tr>)}</tbody></table>
      </div>
      {cases.map((c) => <SpeedBand key={c.key} v={c.s.v} state={c.state} label={c.name} />)}
    </div>
  );
}

/** Required friction against speed, inside the ±μs·N envelope. Both are in units of the weight mg. */
export function Analysis({ setup }: { setup: Setup }) {
  const tr = useT();
  const theta = rad(setup.theta);
  const V = RANGES.v.max;
  const points = Array.from({ length: 241 }, (_, i) => {
    const v = (i / 240) * V;
    const s = evaluateBank({ r: setup.r, theta, mu: setup.mu, v, m: 1 });
    return { v, f: s.friction / s.weight, lim: s.frictionMax / s.weight, ok: s.feasible };
  });
  const state = evaluate(setup);
  const span = Math.max(1, Math.abs(state.friction / state.weight) * 1.1, setup.mu * 1.3);
  const X = (v: number) => 60 + (v / V) * 520;
  // not clamped: what leaves the plot is clipped, so the envelope never draws a false plateau
  const Y = (f: number) => 170 - (f / span) * 150;
  const path = (pick: (p: (typeof points)[number]) => number) => points.map((p, i) => `${i ? "L" : "M"}${X(p.v).toFixed(1)} ${Y(pick(p)).toFixed(1)}`).join("");
  const feasible = points.filter((p) => p.ok).map((p, i) => `${i ? "L" : "M"}${X(p.v).toFixed(1)} ${Y(p.f).toFixed(1)}`).join("");
  const limits = speedLimits(setup.r, theta, setup.mu);
  return (
    <>
      <figure className="sx-figure">
        <svg viewBox="0 0 600 340" role="img" className="bank-graph"
          aria-label={tr(`摩擦力需求對車速的圖。可行區段 ${limits.min.toFixed(1)} 到 ${topSpeed(limits.max, tr)}。`, `Required friction against speed. Feasible from ${limits.min.toFixed(1)} to ${topSpeed(limits.max, tr)}.`)}>
          <line x1="60" x2="580" y1={Y(0)} y2={Y(0)} className="bank-axis" />
          <line x1="60" x2="60" y1="15" y2="325" className="bank-axis" />
          {[10, 20, 30, 40, 50, 60].map((v) => <text key={v} x={X(v)} y={Y(0) + 16} textAnchor="middle" className="bank-tick">{v}</text>)}
          {[-span, span].map((f) => <text key={f} x="54" y={Y(f) + 4} textAnchor="end" className="bank-tick">{f.toFixed(1)}</text>)}
          <clipPath id="bank-plot"><rect x="60" y="15" width="520" height="310" /></clipPath>
          <g clipPath="url(#bank-plot)">
            <path d={path((p) => p.lim)} className="bank-envelope" /><path d={path((p) => -p.lim)} className="bank-envelope" />
            <path d={path((p) => p.f)} className="bank-need" />
            <path d={feasible} className="bank-feasible" />
          </g>
          {state.designSpeed <= V && <circle cx={X(state.designSpeed)} cy={Y(0)} r="5" className="bank-zero" />}
          <line x1={X(setup.v)} x2={X(setup.v)} y1="15" y2="325" className="bank-cursor" />
          <text x="580" y="335" textAnchor="end" className="bank-tick">v (m/s)</text>
          <text x="66" y="22" className="bank-tick">{tr("f / mg（上坡為正）", "f / mg (up-slope +)")}</text>
        </svg>
        <figcaption className="sx-legend"><span>{tr("虛線：±μs·N", "dashed: ±μs·N")}</span><span>{tr("細線：需要的摩擦力", "thin: friction required")}</span><span>{tr("粗線：可行區段", "thick: feasible part")}</span><span>{tr("圓點：理想車速（f = 0）", "dot: design speed (f = 0)")}</span></figcaption>
      </figure>
      <div className="sx-card">
        <h2>{tr("推導", "Derivation")}</h2>
        <p>{tr("加速度是水平的，所以沿水平與鉛直分解。摩擦力 f 沿坡向上為正：", "The acceleration is horizontal, so resolve horizontally and vertically. Friction f is positive up the slope:")}</p>
        <p>{tr("水平（指向圓心）", "Horizontal (to the centre)")}：N sin θ − f cos θ = m v²/r</p>
        <p>{tr("鉛直", "Vertical")}：N cos θ + f sin θ = m g</p>
        <p>{tr("解得", "Solving")}：N = m(g cos θ + (v²/r) sin θ)，f = m(g sin θ − (v²/r) cos θ)</p>
        <p>{tr("f = 0 得 tan θ = v²/(r g)。把條件 |f| ≤ μs N 在兩端取等號，得到 v_min 與 v_max。質量兩邊消去。", "f = 0 gives tan θ = v²/(r g). Taking |f| ≤ μs N with equality at both ends gives v_min and v_max. The mass cancels.")}</p>
        <p data-testid="analysis-state">{situation(state, setup.theta, tr)}</p>
      </div>
    </>
  );
}
