"use client";

import { GRAVITY, LENGTH, criticalOmega, omegaForAngle, solveConical, type Setup } from "@/lib/science/conicalPendulum";
import { useT } from "@/components/circular-motion/explore/locale";
import { DEG, numbers, show } from "./quantities";
import { S } from "./Symbol";
import { STAGE_SVG as STAGE } from "./visual";

/** A symbol with its subscript set as one: "F_T cos θ". */
function Name({ text }: { text: string }) {
  const m = text.match(/^(.*)_(net|T)(.*)$/);
  return m ? <>{m[1]}<tspan fontSize="70%" dy="4">{m[2]}</tspan><tspan dy="-4">{m[3] || "\u200b"}</tspan></> : <>{text}</>;
}

/** An arrow of the figures: tail, head, the quantity's colour; `dashed` marks a component and `hollow` the sum,
 *  neither of them a force of its own. */
function Arrow({ from, to, q, color, dashed, hollow, label, at = [6, -4], anchor }: {
  from: [number, number]; to: [number, number]; q: string; color: string; dashed?: boolean; hollow?: boolean; label: string; at?: [number, number]; anchor?: "middle" | "end";
}) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  if (len < 2) return null;
  const head = Math.min(11, len * 0.6), ux = dx / len, uy = dy / len;
  return (
    <g data-q={q}>
      <line x1={from[0]} y1={from[1]} x2={to[0] - ux * head * 0.8} y2={to[1] - uy * head * 0.8} stroke={color} strokeWidth={hollow ? 7 : 3} strokeDasharray={dashed ? "7 5" : undefined} />
      {hollow && <line x1={from[0]} y1={from[1]} x2={to[0] - ux * head} y2={to[1] - uy * head} stroke={STAGE.back} strokeWidth={3.5} />}
      <path d={`M${to[0]} ${to[1]} L${to[0] - ux * head - uy * head * 0.5} ${to[1] - uy * head + ux * head * 0.5} L${to[0] - ux * head + uy * head * 0.5} ${to[1] - uy * head - ux * head * 0.5} Z`} fill={hollow ? STAGE.back : color} stroke={color} strokeWidth={hollow ? 2 : 0} />
      <text x={(from[0] + to[0]) / 2 + at[0]} y={(from[1] + to[1]) / 2 + at[1]} fill={color} textAnchor={anchor} fontSize={15} fontWeight={700}><Name text={label} /></text>
    </g>
  );
}

/** The plane through the axis and the bob, seen square on. It turns with the bob; the forces are still those of
 *  the ground frame: two real forces and their sum. */
export function SectionFigure({ setup }: { setup: Setup }) {
  const tr = useT();
  const s = solveConical(setup);
  const O: [number, number] = [130, 40];
  const scale = 280 / Math.max(0.6, s.length); // px per metre
  const B: [number, number] = [O[0] + s.radius * scale, O[1] + s.depth * scale];
  // px for one mg (the triangle's shape does not depend on the mass), less where the tension arrow would run long.
  const unit = Math.min(70, 170 / Math.max(1e-9, Math.tan(s.theta)));
  const up = unit, side = unit * Math.tan(s.theta);
  const tip: [number, number] = [B[0] - side, B[1] - up];
  const arc = 34;
  // The box of the drawing with its lettering: heads, labels to the side of them, the hanging note.
  const left = Math.min(O[0] - 52, tip[0] - 48);
  const right = Math.max(O[0] + 52, B[0] + 84, s.kind === "hanging" ? O[0] + 250 : 0);
  const top = Math.min(8, tip[1] - 22);
  const bottom = Math.max(B[1] + unit + 16, B[1] + 30) + (s.kind === "hanging" ? 24 : 0);
  return (
    <figure className="sx-stage sx-figure cp-figure">
      <svg viewBox={`${left} ${top} ${Math.max(360, right - left)} ${bottom - top}`} role="img" aria-label={tr("剖面圖：通過轉軸與擺球的平面", "Section through the axis and the bob")}>
        <line x1={O[0]} y1={top + 6} x2={O[0]} y2={bottom - 6} stroke={STAGE.support} strokeDasharray="10 4 2 4" />
        <line x1={O[0] - 40} y1={O[1]} x2={O[0] + 40} y2={O[1]} stroke={STAGE.support} strokeWidth={5} />
        <line data-q="L" x1={O[0]} y1={O[1]} x2={B[0]} y2={B[1]} stroke={STAGE.L} strokeWidth={2.5} />
        <text data-q="L" x={O[0] + (B[0] - O[0]) * 0.32 + 9} y={O[1] + (B[1] - O[1]) * 0.32 - 2} fill={STAGE.L} fontSize={15}>L</text>
        {s.theta > 0 && <g data-q="theta">
          <path d={`M${O[0]} ${O[1] + arc} A${arc} ${arc} 0 0 0 ${O[0] + arc * Math.sin(s.theta)} ${O[1] + arc * Math.cos(s.theta)}`} fill="none" stroke={STAGE.theta} strokeWidth={2.5} />
          <text x={O[0] + (arc + 14) * Math.sin(s.theta / 2) - 4} y={O[1] + (arc + 14) * Math.cos(s.theta / 2) + 5} fill={STAGE.theta} fontSize={15}>θ</text>
        </g>}
        <g data-q="h"><line x1={O[0] - 24} y1={O[1]} x2={O[0] - 24} y2={B[1]} stroke={STAGE.h} strokeWidth={3} /><text x={O[0] - 44} y={(O[1] + B[1]) / 2} fill={STAGE.h} fontSize={15}>h</text></g>
        {s.radius > 0 && <g data-q="R"><line x1={O[0]} y1={B[1]} x2={B[0]} y2={B[1]} stroke={STAGE.R} strokeWidth={2} strokeDasharray="4 4" /><text x={O[0] + 9} y={B[1] + 18} fill={STAGE.R} fontSize={15}>R</text></g>}
        <circle cx={B[0]} cy={B[1]} r={11} fill={STAGE.bob} />
        {/* Components of the tension, dashed. */}
        {s.theta > 0.02 && <>
          <Arrow from={B} to={[B[0], tip[1]]} q="FT" color={STAGE.FT} dashed label="F_T cos θ" at={[8, 0]} />
          <Arrow from={B} to={[tip[0], B[1]]} q="Fnet" color={STAGE.Fnet} hollow anchor="end" label={tr("F_net 合力", "F_net sum")} at={[side / 2 - 9, 20]} />
        </>}
        <Arrow from={B} to={tip} q="FT" color={STAGE.FT} label="F_T" at={[-28, -4]} />
        <Arrow from={B} to={[B[0], B[1] + unit]} q="mg" color={STAGE.mg} label="mg" at={[10, 14]} />
        {s.kind === "hanging" && <text x={O[0] + 20} y={bottom - 8} fill={STAGE.label} fontSize={15}><Name text={tr("懸垂：F_T = mg，合力為零", "Hanging: F_T = mg, resultant zero")} /></text>}
      </svg>
      <figcaption>{tr("力的箭頭以 mg 為單位長度；長度量依比例。", "Force arrows are drawn with mg as the unit length; lengths are to scale.")}</figcaption>
    </figure>
  );
}

/** mg and F_T head to tail: what is left over is the resultant, horizontal, towards the axis. */
export function TriangleFigure({ setup }: { setup: Setup }) {
  const tr = useT();
  const s = solveConical(setup);
  const unit = Math.min(130, 260 / Math.max(1, Math.tan(s.theta)));
  const start: [number, number] = [320, 60];
  const bottom: [number, number] = [start[0], start[1] + unit];
  const end: [number, number] = [start[0] - unit * Math.tan(s.theta), start[1]];
  return (
    <figure className="sx-stage sx-figure cp-figure">
      <svg viewBox="0 0 460 240" role="img" aria-label={tr("力的合成：mg 與張力首尾相接", "Force sum: weight and tension head to tail")}>
        <Arrow from={start} to={bottom} q="mg" color={STAGE.mg} label={`mg ${show("mg", s.weight)}`} at={[10, 6]} />
        <Arrow from={s.theta > 0 ? bottom : [bottom[0] - 10, bottom[1]]} to={s.theta > 0 ? end : [end[0] - 10, end[1]]} q="FT" color={STAGE.FT} label={`F_T ${show("FT", s.tension)}`} at={[-118, 14]} />
        <Arrow from={start} to={end} q="Fnet" color={STAGE.Fnet} hollow anchor="middle" label={`${tr("合力 ", "sum ")}F_net ${show("Fnet", s.horizontalNet)}`} at={[0, -14]} />
        {s.kind === "hanging" && <text x={40} y={220} fill={STAGE.label} fontSize={15}>{tr("θ = 0：兩力抵消", "θ = 0: the two forces cancel")}</text>}
      </svg>
      <figcaption>{tr("合力不是第三個力；它就是質量乘上向心加速度。", "The resultant is not a third force; it is mass times centripetal acceleration.")}</figcaption>
    </figure>
  );
}

/** Cone angle against angular speed for this length: flat at zero up to √(g/L), then rising towards 90°. */
export function ThetaOmegaGraph({ setup }: { setup: Setup }) {
  const tr = useT();
  const s = solveConical(setup);
  const wMax = omegaForAngle(LENGTH.min, 80 * DEG), wc = criticalOmega(s.length);
  const end = omegaForAngle(s.length, 80 * DEG);
  const span = Math.min(wMax, Math.ceil(end + 0.5));
  const X = (w: number) => 46 + (w / span) * 340, Y = (deg: number) => 200 - (deg / 90) * 180;
  const points = Array.from({ length: 81 }, (_, i) => { const th = i * DEG; return `${X(omegaForAngle(s.length, th))},${Y(i)}`; }).join(" ");
  const w = s.omega ?? wc;
  return (
    <figure className="sx-stage sx-figure cp-figure">
      <svg viewBox="0 0 400 240" role="img" aria-label={tr("擺角對角速度的關係圖", "Cone angle against angular speed")}>
        <line x1={46} y1={200} x2={392} y2={200} stroke={STAGE.support} />
        <line x1={46} y1={14} x2={46} y2={200} stroke={STAGE.support} />
        {[0, 30, 60, 90].map((d) => <text key={d} x={40} y={Y(d) + 4} textAnchor="end" fontSize={12} fill={STAGE.orbit}>{d}°</text>)}
        {Array.from({ length: Math.floor(span / 2) + 1 }, (_, i) => i * 2).map((v) => <text key={v} x={X(v)} y={216} textAnchor="middle" fontSize={12} fill={STAGE.orbit}>{v}</text>)}
        <text data-q="w" x={392} y={234} textAnchor="end" fontSize={13} fill={STAGE.w}>ω (rad/s)</text>
        <text data-q="theta" x={52} y={44} fontSize={13} fill={STAGE.theta}>θ (°)</text>
        <line data-q="w" x1={X(wc)} y1={14} x2={X(wc)} y2={200} stroke={STAGE.w} strokeDasharray="4 4" />
        <text data-q="w" x={X(wc) + 4} y={24} fontSize={12} fill={STAGE.w}>√(g/L) = {wc.toFixed(2)}</text>
        <polyline data-q="theta" points={`${X(0)},${Y(0)} ${points}`} fill="none" stroke={STAGE.theta} strokeWidth={2.5} />
        {(s.omega !== null || s.kind === "conical") && <circle data-testid="graph-point" cx={X(Math.min(w, span))} cy={Y(s.theta / DEG)} r={6} fill={STAGE.label} />}
      </svg>
      <figcaption>{tr(`繩長固定為 ${show("L", s.length)}；虛線左側沒有圓錐運動。`, `String length fixed at ${show("L", s.length)}; left of the dashed line there is no cone.`)}</figcaption>
    </figure>
  );
}

export default function Analysis({ setup }: { setup: Setup }) {
  const tr = useT();
  const s = solveConical(setup);
  const n = numbers(s);
  return (
    <>
      <div className="cp-figures">
        <SectionFigure setup={setup} />
        <TriangleFigure setup={setup} />
        <ThetaOmegaGraph setup={setup} />
      </div>
      <div className="sx-card cp-derivation">
        <h3>{tr("推導", "Derivation")}</h3>
        <ol>
          <li>{tr("鉛直方向沒有加速度：", "No vertical acceleration: ")}<S id="FT" /> cos <S id="theta" /> = <S id="m" /><var>g</var></li>
          <li>{tr("水平方向指向轉軸：", "Horizontally, towards the axis: ")}<S id="FT" /> sin <S id="theta" /> = <S id="m" /><S id="w" /><sup>2</sup><S id="R" />, <S id="R" /> = <S id="L" /> sin <S id="theta" /></li>
          <li>{tr("兩式相除、消去 m（θ > 0）：", "Divide, m drops out (θ > 0): ")}<S id="w" /><sup>2</sup> = <var>g</var> / (<S id="L" /> cos <S id="theta" />) = <var>g</var> / <S id="h" /></li>
          <li>{tr("週期：", "Period: ")}<S id="T" /> = 2π / <S id="w" /> = 2π√(<S id="h" /> / <var>g</var>)</li>
          <li>{tr("cos θ ≤ 1，所以要有圓錐解必須 ", "cos θ ≤ 1, so a cone needs ")}<S id="w" /> &gt; √(<var>g</var> / <S id="L" />)</li>
          <li>{tr("軌道半徑與深度：", "Orbit radius and depth: ")}<S id="R" /> = <S id="L" /> sin <S id="theta" />, <S id="h" /> = <S id="L" /> cos <S id="theta" /></li>
          <li>{tr("速率與向心加速度（速率不變、方向一直改變，加速度指向圓心）：", "Speed and centripetal acceleration (the speed is constant, the direction keeps changing, the acceleration points to the centre): ")}<S id="v" /> = <S id="w" /><S id="R" />, <S id="a" /> = <S id="w" /><sup>2</sup><S id="R" /></li>
        </ol>
        <p className="sx-muted">g = {GRAVITY} m/s². {s.kind === "conical"
          ? tr(`目前 h = ${show("h", n.h)}，g/h = ${(GRAVITY / s.depth).toFixed(2)} (rad/s)²。`, `Now h = ${show("h", n.h)}, g/h = ${(GRAVITY / s.depth).toFixed(2)} (rad/s)².`)
          : tr("目前懸垂，上列圓周關係中只有鉛直平衡成立。", "Hanging now: of these only the vertical balance applies.")}</p>
      </div>
    </>
  );
}
