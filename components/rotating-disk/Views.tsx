"use client";

/* Secondary views: sizes of every puck side by side, and the graph with its derivation. */
import { useT } from "@/components/circular-motion/explore/locale";
import { fmt } from "@/components/spring-oscillator/ported/parts";
import { typeset } from "@/components/spring-oscillator/ported/typeset";
import { DISK, criticalOmega, criticalRadius, frictionCheck, kinematics, overLimit } from "@/lib/science/rotatingDisk";
import type { DiskState } from "@/models/rotating-disk";
import { stateName, tabText } from "./copy";

export function CompareView({ state }: { state: DiskState }) {
  const tr = useT();
  const rows = state.pucks.map((p) => {
    const r = kinematics(p, state, state.kappa).r;
    return { p, r, check: frictionCheck(r, p.mu, state.omega, state.alpha), wc: criticalOmega(p.mu, r) };
  });
  const scale = Math.max(1e-9, ...rows.map((row) => Math.max(row.check.max, row.check.required)));
  return (
    <div className="sx-card disk-compare">
      <p>{typeset(tr(`比較共用同一個盤（ω = ${fmt(state.omega)} rad/s，α = ${fmt(state.alpha)} rad/s²）。長條是每單位質量需要的力（加速度），所有列同一比例尺；直線標記是上限 μs·g。`, `All rows share the disk (ω = ${fmt(state.omega)} rad/s, α = ${fmt(state.alpha)} rad/s²). Bars show the force needed per unit mass (acceleration) on one scale; the tick is the limit μs·g.`))}</p>
      {rows.length === 0 && <p>{tr("盤上沒有圓片。", "No pucks on the disk.")}</p>}
      {rows.map(({ p, r, check, wc }) => (
        <div key={p.id} className="disk-row" data-testid={`compare-${p.id}`}>
          <b>{tr(`圓片 ${p.id}`, `Puck ${p.id}`)}</b>
          <span>{stateName(overLimit(p, state) ? "over" : p.state === "stuck" && check.kind === "critical" ? "critical" : p.state, tr)}</span>
          <svg viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label={tr(`需要 ${fmt(check.required)}，上限 ${fmt(check.max)} 米每二次方秒`, `needs ${fmt(check.required)}, limit ${fmt(check.max)} metres per second squared`)}>
            {p.state === "stuck" && <rect x="0" y="1" height="4" width={(100 * check.required) / scale} className="disk-bar" />}
            <line x1={(99.5 * check.max) / scale} x2={(99.5 * check.max) / scale} y1="0" y2="6" className="disk-limit" />
          </svg>
          <span>{typeset(`r = ${fmt(r, 3)} m · μs = ${fmt(p.mu)} · m = ${fmt(p.m)} kg`)}</span>
          <span>{typeset(p.state === "stuck" ? tr(`需要 ${fmt(check.required)}／上限 ${fmt(check.max)} m/s²`, `need ${fmt(check.required)} / limit ${fmt(check.max)} m/s²`) : tr(`上限 ${fmt(check.max)} m/s²`, `limit ${fmt(check.max)} m/s²`))}{wc !== null && typeset(`　ωc = ${fmt(wc)} rad/s`)}{p.state === "stuck" && !overLimit(p, state) && typeset(`　v = ωr = ${fmt(Math.abs(state.omega) * r)} m/s`)}</span>
        </div>
      ))}
    </div>
  );
}

export function AnalysisView({ state }: { state: DiskState }) {
  const tr = useT();
  const w = Math.abs(state.target);
  const top = Math.max(DISK.g, w * w * DISK.radius) * 1.05;
  const X = (r: number) => 40 + (r / DISK.radius) * 340;
  const Y = (a: number) => 180 - (a / top) * 165;
  const mus = [...new Set(state.pucks.map((p) => p.mu))];
  return (
    <>
      <div className="sx-card sx-figure sx-figure-graph">
        <svg viewBox="0 0 420 210" role="img" aria-label={tr("需要的加速度對半徑圖，水平線是各摩擦係數的上限", "Needed acceleration against radius; horizontal lines are the limits")}>
          <path d="M40 10V180H390" className="disk-axis" />
          <line x1={X(0)} y1={Y(0)} x2={X(DISK.radius)} y2={Y(w * w * DISK.radius)} className="disk-need" />
          {mus.map((mu) => {
            const rc = criticalRadius(mu, w);
            return (
              <g key={mu}>
                <line x1={40} x2={380} y1={Y(mu * DISK.g)} y2={Y(mu * DISK.g)} className="disk-limit" strokeDasharray="6 4" />
                <text x={384} y={Y(mu * DISK.g) + 4} className="disk-tick">μs {fmt(mu)}</text>
                {rc !== null && rc <= DISK.radius && <circle cx={X(rc)} cy={Y(mu * DISK.g)} r={4} className="disk-bar" />}
              </g>
            );
          })}
          {state.pucks.map((p) => <g key={p.id}><circle cx={X(p.home.r)} cy={Y(w * w * p.home.r)} r={7} className="disk-dot" /><text x={X(p.home.r)} y={Y(w * w * p.home.r) + 4} textAnchor="middle" className="disk-tick">{p.id}</text></g>)}
          <text x={380} y={198} textAnchor="end" className="disk-tick">r (m) 0 – {DISK.radius}</text>
          <text x={44} y={14} className="disk-tick">a = ω²r (m/s²), 0 – {fmt(top, 1)}</text>
        </svg>
        <p className="sx-muted">{typeset(tr(`目標轉速 |ω| = ${fmt(w)} rad/s 的穩態；數字是圓片放置位置。交點右側的位置留不住。`, `Steady rotation at the target |ω| = ${fmt(w)} rad/s; numbers mark where pucks were placed. Positions right of an intersection cannot be held.`))}</p>
      </div>
      <div className="sx-card disk-derive">
        <h2>{tr("推導", "Derivation")}</h2>
        {[
          tabText("speed", tr)[0],
          tabText("tangential", tr)[0],
          tr("相對盤面靜止：圓片與盤面點一起運動，需要的加速度有徑向 ω²r（指向轉軸）與切向 αr 兩部分，互相垂直。", "At rest on the disk: the puck moves with the disk point, needing a radial part ω²r (towards the axle) and a tangential part αr, perpendicular to each other."),
          tr("唯一的水平力是靜摩擦力：f = m·r·√(ω⁴+α²) ≤ μs·mg。質量兩邊都有，可以約掉。", "The only horizontal force is static friction: f = m·r·√(ω⁴+α²) ≤ μs·mg. Mass appears on both sides and cancels."),
          tr("α = 0 時臨界條件 ω²r = μs g，得 ωc = √(μs g / r)、rc = μs g / ω²。", "With α = 0 the limit is ω²r = μs g, giving ωc = √(μs g / r) and rc = μs g / ω²."),
          tr("滑動：地面系 m dv/dt = −μk mg ŵ，w = v − ω×r 是相對盤面速度。", "Sliding, ground frame: m dv/dt = −μk mg ŵ, where w = v − ω×r is the velocity relative to the disk."),
          tr("同一段運動在盤面（旋轉）系：ρ̈ = −μk g ρ̇/|ρ̇| + ω²ρ − 2ω×ρ̇ − α×ρ。後三項是離心、科氏與歐拉項，只出現在旋轉系。", "The same motion in the disk (rotating) frame: ρ̈ = −μk g ρ̇/|ρ̇| + ω²ρ − 2ω×ρ̇ − α×ρ. The last three are the centrifugal, Coriolis and Euler terms, which exist only in the rotating frame."),
        ].map((text) => <p key={text}>{typeset(<span>{text}</span>)}</p>)}
      </div>
    </>
  );
}
