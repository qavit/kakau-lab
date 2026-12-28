"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { RotateCcw, RotateCw, Square } from "lucide-react";
import { CLOCK, cycles, interval } from "@/models/circular-motion-clock";
import { TimeControls, type ClockApi } from "./clock";
import { C, Definition, Fraction, Radius, Sweep, point } from "./concept-parts";
import { Mark, Note, Term } from "./explain";
import { OmegaArrow } from "./omega-arrow";
import { angleText, rateText, useAngleUnit, useOmegaView } from "./settings";
import Viewer, { ClockBar } from "./viewer";
import type { ArcVar } from "@/models/ucm-relations";
import { ArcEquation, MotionEquation, ParamSlider, Sym, setArc, sign, type Motion } from "./equation";
import { useTrend } from "./operation";
import { Preset, SecondaryNav, SubView, useSecondary } from "./secondary";
import { Acceleration, Speed } from "./MotionConcepts";
import { Slider, TAU, arcPath, deg, fmt, fold } from "./shared";
import { Q } from "./visual";
import { typed } from "./typeset";
import { useT } from "./locale";

type Concept = "rad" | "omega" | "period" | "speed" | "acc";
const CONCEPTS: [Concept, [string, string]][] = [["rad", ["角位移與弧度", "Angle and radian"]], ["omega", ["角速度", "Angular velocity"]], ["period", ["週期與頻率", "Period and frequency"]], ["speed", ["切線速率與速度", "Speed and velocity"]], ["acc", ["加速度", "Acceleration"]]];
const ICON = 18;
const OMEGA = { min: -3, max: 3 };
/** Metres shown across a ruler: one full turn of the largest radius, whatever is selected. */
const RULER_M = TAU * 3;
/** Two turns either way. */
const ANGLE_MAX = 12.56;
const ARC_LIMITS = { x: [0.5, 3], yMax: ANGLE_MAX } as const;

/** Concept prototypes: each shows a definition, the figure elements it names, and sizes side by side. */
export default function Concepts({ clock, onMotion }: { clock: ClockApi; onMotion: (m: { radius: number; omega: number }) => void }) {
  const [concept, setConcept] = useState<Concept>("rad");
  const tr = useT();
  const [motion, setMotion] = useState<Motion>({ radius: 2, omega: 1, dir: 1 });
  const [accel, setAccel] = useState<Motion & { dt: number }>({ radius: 2, omega: 1.5, dir: 1, dt: 1 });
  const [swept, setSwept] = useState(2);
  const [period, setPeriod] = useState<{ T: number; turn: 1 | -1 | 0 }>({ T: 3, turn: 1 });
  const byPeriod = { radius: 2, omega: (period.turn * TAU) / period.T };
  const active = concept === "period" ? byPeriod : concept === "acc" ? accel : motion;
  const { radius: seenR, omega: seenW } = active;
  useEffect(() => onMotion({ radius: seenR, omega: seenW }), [onMotion, seenR, seenW]);
  const time = <TimeControls clock={clock} motion={active} observe={concept !== "acc"} />;
  return (
    <>
      <div className="ex-seg ex-concepts" role="group" aria-label={tr("認識哪個物理量", "Which quantity")}>
        {CONCEPTS.map(([k, label]) => <button key={k} type="button" aria-pressed={concept === k} onClick={() => setConcept(k)}>{tr(...label)}</button>)}
      </div>
      {concept === "rad" && <Radian radius={motion.radius} dtheta={swept} set={(radius, dtheta) => { setMotion({ ...motion, radius }); setSwept(dtheta); }} />}
      {concept === "omega" && <AngularVelocity clock={clock} motion={motion} setMotion={setMotion} time={time} />}
      {concept === "period" && <Period clock={clock} period={period} setPeriod={setPeriod} time={time} />}
      {concept === "speed" && <Speed clock={clock} motion={motion} setMotion={setMotion} time={time} />}
      {concept === "acc" && <Acceleration clock={clock} state={accel} setState={setAccel} time={time} />}
    </>
  );
}

/** An arc laid straight and measured with its own radius, on the common metre scale. */
function ArcRulerView({ radius, path, label }: { radius: number; path: number; label?: string }) {
  const tr = useT();
  const rows = Math.max(1, Math.min(3, Math.ceil(path / RULER_M - 1e-9)));
  return (
    <div className="ex-arc-ruler">
      {label && <span>{label}</span>}
      <svg viewBox={`0 0 ${RULER_M} ${rows * 1.5}`} role="img" aria-label={tr(`${label ?? ""} 弧長 ${fmt(path)} 公尺，等於 ${fmt(path / radius)} 個半徑`, `${label ?? ""} arc length ${fmt(path)} metres, ${fmt(path / radius)} radii`)} preserveAspectRatio="none">
        {Array.from({ length: rows }, (_, row) => {
          const length = Math.max(0, Math.min(RULER_M, path - row * RULER_M));
          const offset = row * RULER_M;
          const first = Math.floor(offset / radius);
          return (
            <g key={row} transform={`translate(0 ${row * 1.5})`}>
              <rect x={0} y={0.35} width={RULER_M} height={0.55} fill="#0d2b41" />
              <rect x={0} y={0.35} width={length} height={0.55} fill={Q.arc} />
              {Array.from({ length: Math.ceil(RULER_M / radius) + 1 }, (_, k) => (first + k) * radius - offset).filter((x) => x >= 0 && x <= RULER_M).map((x) => <line key={x} x1={x} x2={x} y1={0.05} y2={1.2} stroke={Q.radius} strokeWidth={2} vectorEffect="non-scaling-stroke" />)}
            </g>
          );
        })}
      </svg>
      {path > 3 * RULER_M && <small>{tr("尺只畫前三段", "The ruler shows the first three rows only")}</small>}
    </div>
  );
}

function RadianView({ radius: R, dtheta, set }: { radius: number; dtheta: number; set: (radius: number, dtheta: number) => void }) {
  const unit = useAngleUnit();
  const [held, setHeld] = useState<ArcVar>("R");
  const tr = useT();
  const { panel, open, close } = useSecondary();
  const size = Math.abs(dtheta);
  const path = R * size;
  const turns = Math.floor(size / TAU + 1e-9);
  const svg = useRef<SVGSVGElement>(null);
  /** Dragging the end of the arc turns it by the angle dragged, so whole turns accumulate. */
  const drag = (e: PointerEvent) => {
    if (!svg.current || !(e.buttons & 1)) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM()!.inverse());
    const delta = Math.atan2(-p.y, p.x) - dtheta;
    const next = dtheta + delta - TAU * Math.round(delta / TAU);
    const angle = Math.round(Math.max(-ANGLE_MAX, Math.min(ANGLE_MAX, next)) * 100) / 100;
    if (held === "th") return;
    if (held === "R") set(R, angle);
    else {
      // Arc length held: turning further means a smaller radius.
      const solved = setArc(R, dtheta, held, "th", angle, ARC_LIMITS);
      if (solved) set(...solved);
    }
  };
  const [hx, hy] = point(0, R, dtheta);
  const [mx, my] = point(0, R + 0.5, dtheta / 2);
  if (panel) return (
    <SubView panel={panel} subject={tr("角位移與弧度", "Angle and radian")} close={close} state={<>Δθ = {angleText(dtheta, unit)}{tr("，", ", ")}R = {fmt(R)} m</>}
      controls={<Slider label={tr("角位移 Δθ（正為逆時針）", "Angular displacement Δθ (counter-clockwise +)")} value={dtheta} min={-ANGLE_MAX} max={ANGLE_MAX} stepBy={0.01} unit="rad" onChange={(next) => set(R, next)} />}>
      <section className="ex-card ex-wide" aria-label={tr("比較：同一角位移，不同半徑", "Comparison: same angular displacement, different radii")}>
        <h2>{tr("同一個角位移，不同半徑", "Same angular displacement, different radii")} <Preset>R = {tr("1、2、3", "1, 2, 3")} m</Preset></h2>
        <div className="ex-compare-rad">
          <Viewer className="ex-stage ex-figure" box={[-3.4, -3.4, 6.8, 6.8]} label={tr("三個同心圓弧掃過相同的角", "Three concentric arcs sweeping the same angle")}>
            {[[3, "0.08 0.1"], [2, "0.35 0.15"], [1, undefined]].map(([r, dash]) => (
              <g key={r}><circle cx={0} cy={0} r={r as number} fill="none" stroke={Q.guide} strokeWidth={0.03} /><Sweep r={r as number} from={0} sweep={dtheta} angle={r === 3} dash={dash as string | undefined} /></g>
            ))}
            <Radius r={3} angle={0} dash="0.14 0.1" />
            <Radius r={3} angle={dtheta} />
          </Viewer>
          <div>
            {[1, 2, 3].map((r) => <ArcRuler key={r} radius={r} path={r * size} label={tr(`R = ${r} m：s = ${fmt(r * size)} m`, `R = ${r} m: s = ${fmt(r * size)} m`)} />)}
            <Note>{tr("三條尺用同一個公尺比例。弧長不同，格數相同。", "All three rulers share one metre scale. The arcs differ in length but hold the same number of radii.")}</Note>
          </div>
        </div>
      </section>
    </SubView>
  );
  return (
    <div className="ex-grid">
      <div className="ex-main">
        <Viewer className="ex-stage ex-square ex-single" box={[-4.2, -4.2, 8.4, 8.4]} label={tr("半徑掃過的角與對應的弧", "The angle swept by the radius and its arc")} svgRef={svg}>
            <circle cx={0} cy={0} r={R} fill="none" stroke={Q.guide} strokeWidth={0.04} strokeDasharray="0.18 0.14" />
            <Sweep r={R} from={0} sweep={dtheta} />
            <Radius r={R} angle={0} dash="0.14 0.1" />
            <Radius r={R} angle={dtheta} />
            {Array.from({ length: Math.min(6, Math.floor(size + 1e-9)) }, (_, k) => k + 1).map((k) => {
              const a = Math.sign(dtheta) * k;
              const [x, y] = point(0, R, a);
              const [lx, ly] = point(0, R - 0.38, a);
              return <g key={k}><circle cx={x} cy={y} r={0.09} fill={Q.radius} /><text className="ex-svg-label" x={lx} y={ly + 0.12} fill={Q.radius} textAnchor="middle">{k}</text></g>;
            })}
            {size > 0.4 && <text className="ex-svg-label" x={mx} y={my + 0.12} fill={Q.arc} textAnchor="middle">s</text>}
            <g className="ex-grab" data-testid="arc-end" onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); }} onPointerMove={drag}>
              <circle cx={hx} cy={hy} r={0.7} fill="transparent" />
              <circle cx={hx} cy={hy} r={0.22} fill={Q.radius} stroke="#081c2c" strokeWidth={0.06} />
            </g>
            <Mark k="R" x={point(0, R * 0.55, dtheta)[0]} y={point(0, R * 0.55, dtheta)[1]} />
            <Mark k="dtheta" x={0.55} y={-0.55} />
            <Mark k="s" x={mx + 0.45} y={my - 0.3} />
        </Viewer>
      </div>
      <aside className="ex-side">
        <SecondaryNav panels={["compare"]} open={open} />
        <Definition
          title={<><Term k="dtheta">{tr("角位移", "Angular displacement")} <C q="angle">Δθ</C></Term>{tr("　", "  ")}<Term k="rad">{tr("弧度 rad", "radian, rad")}</Term></>}
          defs={<>|<C q="angle">Δθ</C>| = <Fraction top={<C q="arc">s</C>} bottom={<C q="radius">R</C>} /> = <Fraction top={<C q="arc">{fmt(path)} m</C>} bottom={<C q="radius">{fmt(R)} m</C>} /> = <b><C q="angle">{fmt(size)} rad</C></b>{unit === "deg" && <> = <b><C q="angle">{fmt(deg(size), 0)}°</C></b></>}</>}
          >
          <p className="ex-relation" data-testid="dtheta">{unit === "rad" ? `${fmt(dtheta)} rad = ${fmt(deg(dtheta), 0)}°` : `${fmt(deg(dtheta), 0)}° = ${fmt(dtheta)} rad`}</p>
          <p>{tr(<><Term k="s">弧長 <C q="arc">s</C></Term> 拉直，用<Term k="R">半徑 <C q="radius">R</C></Term> 一段一段量：</>, <>Straighten the <Term k="s">arc length <C q="arc">s</C></Term> and measure it off in <Term k="R">radii <C q="radius">R</C></Term>:</>)}</p>
          <ArcRuler radius={R} path={path} />
          <Note>{turns > 0 ? tr(`已超過 ${turns} 整圈；角位移照實累加，位置則回到相同方向。`, `More than ${turns} full turn(s): the angular displacement keeps adding up, while the direction repeats.`) : dtheta < 0 ? tr("順時針：Δθ 為負；弧長仍為正。", "Clockwise: Δθ is negative; arc length stays positive.") : dtheta === 0 ? tr("沒有轉動：角位移與弧長都是零。", "No turning: angular displacement and arc length are both zero.") : tr("白色刻線每一格是一個半徑長。", "The white ticks are one radius apart.")}</Note>
          <ArcEquation radius={R} dtheta={dtheta} held={held} setHeld={setHeld} limits={ARC_LIMITS} onChange={set} />
        </Definition>
      </aside>
    </div>
  );
}

function DialView({ omega, t, label, detail, testId }: { omega: number; t: number; label: string; detail: string; testId?: string }) {
  const tr = useT();
  const omegaView = useOmegaView();
  const window = Math.min(1, t);
  const angle = omega * t;
  const [x, y] = point(0, 2, angle);
  return (
    <figure className="ex-dial" data-testid={testId}>
      <svg className="ex-mini-stage" viewBox="-2.4 -2.4 4.8 4.8" role="img" aria-label={`${label}${tr("，", ", ")}${detail}`}>
        <circle cx={0} cy={0} r={2} fill="none" stroke={Q.guide} strokeWidth={0.04} />
        <Sweep r={2} from={angle - omega * window} sweep={omega * window} rim={false} />
        <Radius r={2} angle={angle} />
        {omegaView === "disc" && <OmegaArrow omega={omega} t={t} r={2} />}
        <circle cx={x} cy={y} r={0.2} fill={Q.radius} />
      </svg>
      <figcaption><b>{label}</b><span>{detail}</span></figcaption>
    </figure>
  );
}

/** The last turn cut into one-second slices: each is as wide as the angle turned in 1 s, so a larger ω makes wider
 *  slices and fewer of them per turn. */
function SecondSlices({ omega, t }: { omega: number; t: number }) {
  if (omega === 0 || t <= 0) return null;
  const from = Math.max(0, t - TAU / Math.abs(omega));
  const slices = [];
  for (let k = Math.floor(from); k < t; k++) {
    const a = Math.max(k, from);
    const b = Math.min(k + 1, t);
    const size = Math.abs(omega) * (b - a);
    if (size < 0.005) continue;
    const start = Math.min(omega * a, omega * b);
    const full = k + 1 <= t && k >= from;
    const [x, y] = point(0, 2.7, omega * (k + 0.5));
    slices.push(
      <g key={k} data-testid="second-slice">
        <path d={arcPath(0, 2.7, start, Math.min(size, TAU - 0.001))} fill="none" stroke={Q.time} strokeWidth={0.46} opacity={k % 2 ? 0.45 : 0.9} />
        {full && size > 0.4 && <text className="ex-svg-label" x={x} y={y + 0.12} fill="#081c2c" textAnchor="middle" style={{ stroke: "none" }}>1 s</text>}
      </g>,
    );
  }
  return <g>{slices}</g>;
}

const GRAPH = { x: 34, w: 276, top: 24, h: 170, angle: 36 };

/** θ against t: the slope is ω. The scale never changes; only the side of zero follows the sense of rotation. The
 *  triangle is the chosen interval. */
function AngleGraphView({ omega, t, t1, t2 }: { omega: number; t: number; t1: number; t2: number }) {
  const tr = useT();
  const x = (time: number) => GRAPH.x + (time / CLOCK.max) * GRAPH.w;
  const sense = omega < 0 ? -1 : 1;
  const zero = sense > 0 ? GRAPH.top + GRAPH.h : GRAPH.top;
  const y = (angle: number) => zero - (angle / GRAPH.angle) * GRAPH.h;
  const unit = useAngleUnit();
  const shown = (a: number) => (unit === "rad" ? a : Math.round(deg(a)));
  const line = (w: number, end: number) => ({ x1: x(0), y1: y(0), x2: x(end), y2: y(w * end) });
  return (
    <svg className="ex-graph" data-testid="angle-graph" width={320} height={210} viewBox="0 0 320 210" role="img" aria-label={tr(`角位置對時間的圖，斜率 ${rateText(omega, unit)}`, `Graph of angular position against time, slope ${rateText(omega, unit)}`)}>
      <rect x={0} y={0} width={320} height={210} rx={8} fill="#081c2c" />
      <line x1={x(0)} y1={y(0)} x2={x(CLOCK.max)} y2={y(0)} stroke={Q.guide} strokeWidth={1} />
      <line x1={x(0)} y1={y(0)} x2={x(0)} y2={y(sense * GRAPH.angle)} stroke={Q.guide} strokeWidth={1} />
      {[0.5, 1.5, 3].map((w) => (
        <g key={w}>
          <line {...line(sense * w, CLOCK.max)} stroke={Q.guide} strokeWidth={1} strokeDasharray="4 4" />
          <text x={x(CLOCK.max) - 2} y={y(sense * w * CLOCK.max) + (sense > 0 ? 12 : -6)} fill={Q.guide} fontSize={11} textAnchor="end">ω = {shown(sense * w)}{unit === "deg" && "°/s"}</text>
        </g>
      ))}
      <line data-q="theta" {...line(omega, t)} stroke={Q.angle} strokeWidth={3} />
      {t2 > t1 && (
        <g>
          <line data-q="time" x1={x(t1)} y1={y(omega * t1)} x2={x(t2)} y2={y(omega * t1)} stroke={Q.time} strokeWidth={3} />
          <line x1={x(t2)} y1={y(omega * t1)} x2={x(t2)} y2={y(omega * t2)} stroke={Q.angle} strokeWidth={3} strokeDasharray="5 3" />
          <text x={x((t1 + t2) / 2)} y={y(omega * t1) + (omega < 0 ? -6 : 14)} fill={Q.time} fontSize={12} fontWeight={700} textAnchor="middle">Δt</text>
          {Math.abs(omega * (t2 - t1)) > 2 && <text x={x(t2) + 4} y={y(omega * (t1 + t2) / 2) + 4} fill={Q.angle} fontSize={12} fontWeight={700}>Δθ</text>}
        </g>
      )}
      <circle cx={x(t)} cy={y(omega * t)} r={4} fill={Q.radius} />
      <text x={x(0) + 4} y={14} fill={Q.angle} fontSize={11}>θ{tr("（", " (")}{unit === "rad" ? "rad" : "°"}{tr("）", ")")}</text>
      <text x={x(CLOCK.max / 2)} y={14} fill={Q.time} fontSize={11}>t = 0–{CLOCK.max} s</text>
      <text x={4} y={y(sense * GRAPH.angle) + 4} fill={Q.guide} fontSize={11}>{shown(sense * GRAPH.angle)}</text>
      <text x={4} y={y(0) + 4} fill={Q.guide} fontSize={11}>0</text>
    </svg>
  );
}

function AngularVelocityView({ clock, motion, setMotion, time }: { clock: ClockApi; motion: Motion; setMotion: (m: Motion) => void; time: ReactNode }) {
  const { radius: R, omega: w } = motion;
  const { t, t1, t2 } = clock;
  const i = interval(w, R, t1, t2);
  const tr = useT();
  const omegaView = useOmegaView();
  const unit = useAngleUnit();
  const { panel, open, close } = useSecondary();
  const trend = useTrend({ w, th: i.dtheta, dt: i.dt });
  const control = <Slider label={tr("角速度 ω（正為逆時針）", "Angular velocity ω (counter-clockwise +)")} value={w} min={OMEGA.min} max={OMEGA.max} stepBy={0.1} unit="rad/s" onChange={(omega) => setMotion({ radius: R, omega, dir: omega === 0 ? motion.dir : omega < 0 ? -1 : 1 })} />;
  if (panel) return (
    <SubView panel={panel} subject={tr("角速度", "Angular velocity")} close={close} state={<>ω = {rateText(w, unit)}{tr("，觀察區間 ", ", interval ")}{fmt(t1, 1)} → {fmt(t2, 1)} s</>} controls={control} time={time}>
      {panel === "compare" ? (
      <section className="ex-card ex-wide" aria-label={tr("比較：不同角速度", "Comparison: different angular velocities")}>
        <h2>{tr("角速度的大小比較", "Comparing angular velocities")} <Preset>ω = {[0.5, 1.5, 3].map((k) => rateText(k, unit)).join(tr("、", ", "))}</Preset></h2>
        <Note>{omegaView === "disc" ? tr("扇形是最近 1 s 掃過的角，粗箭頭是接下來 1 s 轉過的角。", "Sector: the angle swept in the last 1 s. Thick arrow: the angle to be turned in the next 1 s.") : tr("扇形是最近 1 s 掃過的角。", "Sector: the angle swept in the last 1 s.")}</Note>
        <div className="ex-dials">
          {[0.5, 1.5, 3].map((k) => <Dial key={k} omega={k} t={t} label={`ω = ${rateText(k, unit)}`} detail={tr(`每秒 ${angleText(k, unit)}`, `${angleText(k, unit)} per second`)} />)}
          <Dial omega={w} t={t} label={tr(`目前 ω = ${rateText(w, unit)}`, `Current ω = ${rateText(w, unit)}`)} detail={w === 0 ? tr("靜止", "At rest") : tr(`${w < 0 ? "順時針" : "逆時針"}，每秒 ${angleText(Math.abs(w), unit)}`, `${w < 0 ? "Clockwise" : "Counter-clockwise"}, ${angleText(Math.abs(w), unit)} per second`)} testId="own-dial" />
        </div>
      </section>
      ) : (
        <section className="ex-card" aria-label={tr("角位置對時間", "Angular position against time")}>
          <h2>{tr("角位置對時間", "Angular position against time")} <Preset>{tr("虛線 ω = ", "dashed lines ω = ")}{[0.5, 1.5, 3].map((k) => rateText(k, unit)).join(tr("、", ", "))}</Preset></h2>
          <Viewer className="ex-stage ex-figure ex-figure-graph" box={[0, 0, 320, 210]} label={tr("角位置與時間的圖形", "Angular position–time graph")}>
            <AngleGraph omega={w} t={t} t1={t1} t2={t2} />
          </Viewer>
          <p className="ex-relation">{tr("θ(t) = θ₀ + ωt（本圖取 θ₀ = 0）。圖的斜率就是 ω，取任何時間區間都一樣。", "θ(t) = θ₀ + ωt (here θ₀ = 0). The slope of the graph is ω, whichever interval you take.")}</p>
        </section>
      )}
    </SubView>
  );
  return (
    <div className="ex-grid">
      <div className="ex-main">
        <Viewer className="ex-stage ex-square ex-single" box={[-3.6, -3.6, 7.2, 7.2]} label={tr("時間間隔內掃過的角", "The angle swept in the time interval")} bar={<ClockBar clock={clock} />}>
          <circle cx={0} cy={0} r={3} fill="none" stroke={Q.guide} strokeWidth={0.04} strokeDasharray="0.18 0.14" />
          <Sweep r={3} from={w * t1} sweep={i.dtheta} rim={false} />
          {omegaView === "slices" && <SecondSlices omega={w} t={t} />}
          <Radius r={3} angle={w * t1} dash="0.14 0.1" />
          <Radius r={3} angle={w * t2} />
          {omegaView === "disc" && <OmegaArrow omega={w} t={t} r={3} />}
          <circle cx={point(0, 3, w * t)[0]} cy={point(0, 3, w * t)[1]} r={0.2} fill={Q.radius} />
          <Mark k="dtheta" x={0.55} y={-0.55} />
          <Mark k="omega" x={-0.7} y={0.5} />
        </Viewer>
        {time}
      </div>
      <aside className="ex-side">
        <SecondaryNav panels={["compare", "analysis"]} open={open} />
        <Definition
          title={<Term k="omega">{tr("角速度", "Angular velocity")} ω{tr("（", " (")}{unit === "rad" ? "rad/s" : "°/s"}{tr("）", ")")}</Term>}
          defs={<><span className="ex-formula-main"><Sym q="w" name={tr("角速度", "Angular velocity")} trend={trend.w}>ω</Sym><i>=</i><Fraction top={<Sym q="theta" name={tr("角位移", "Angular displacement")} trend={trend.th}>Δθ</Sym>} bottom={<Sym q="time" name={tr("時間間隔", "Time interval")} trend={trend.dt}>Δt</Sym>} /></span><br />{i.omega === null
            ? <span data-testid="ratio">{tr("　Δt = 0 時比值沒有定義", "   The ratio is undefined when Δt = 0")}</span>
            : <><b data-q="w">ω</b> = <Fraction top={<C q="angle">{angleText(i.dtheta, unit)}</C>} bottom={<C q="time">{fmt(i.dt)} s</C>} /> {sign(i.omega, Number(fmt(i.dtheta)) / Number(fmt(i.dt)))} <b data-testid="ratio">{rateText(i.omega, unit)}</b></>}</>}
          relations={<>θ(t) = ωt{tr("　", "   ")}ω = {unit === "rad" ? "±2π" : "±360°"} / T</>}>
          {Math.abs(i.dtheta) >= TAU && <p className="ex-muted">{tr("Δθ 已超過一整圈，箭頭往外繞圈；轉過的總角度就是 |Δθ|。", "Δθ exceeds one full turn, so the arrow spirals outwards; the total angle turned is |Δθ|.")}</p>}
          <Note>{omegaView === "disc" ? tr("扇形是時間間隔內的角位移；質點前方的粗箭頭是接下來 1 s 轉過的角。", "Sector: the angular displacement in the time interval. The thick arrow ahead of the particle is the angle to be turned in the next 1 s.") : tr("圓上每一紫格是 1 s 轉過的角：ω 越大格子越寬。", "Each purple band is the angle turned in 1 s: the larger ω is, the wider the band.")}</Note>
          {control}
        </Definition>
      </aside>
    </div>
  );
}

/** Completed cycles laid along the common time axis; the outlined window is the observation interval. */
function CycleLine({ T, t, t1, t2 }: { T: number | null; t: number; t1: number; t2: number }) {
  const tr = useT();
  const count = T === null ? 0 : Math.ceil(CLOCK.max / T);
  return (
    <svg className="ex-cycles" viewBox={`0 0 ${CLOCK.max} 2`} preserveAspectRatio="none" role="img" aria-label={T === null ? tr("靜止，沒有週期", "At rest, no period") : tr(`週期 ${fmt(T, 1)} 秒，12 秒內的週期分段`, `Period ${fmt(T, 1)} seconds, periods within 12 seconds`)}>
      <rect x={0} y={0.4} width={CLOCK.max} height={1.2} fill="#0d2b41" />
      {T !== null && Array.from({ length: count }, (_, k) => {
        const from = k * T;
        const done = Math.max(0, Math.min(T, t - from));
        return (
          <g key={k}>
            <rect x={from} y={0.4} width={done} height={1.2} fill={Q.time} opacity={k % 2 ? 0.6 : 1} />
            <line x1={from + T} x2={from + T} y1={0.15} y2={1.85} stroke={Q.radius} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          </g>
        );
      })}
      <rect x={t1} y={0.1} width={t2 - t1} height={1.8} fill="none" stroke={Q.dv} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <line x1={t} x2={t} y1={0} y2={2} stroke="#fff" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function PeriodView({ clock, period, setPeriod, time }: { clock: ClockApi; period: { T: number; turn: 1 | -1 | 0 }; setPeriod: (p: { T: number; turn: 1 | -1 | 0 }) => void; time: ReactNode }) {
  const tr = useT();
  const unit = useAngleUnit();
  const { panel, open, close } = useSecondary();
  const { t, t1, t2 } = clock;
  const dt = t2 - t1;
  const omega = (period.turn * TAU) / period.T;
  /** ω, T and f are one degree of freedom, so there is nothing to hold: setting any one sets the other two. */
  const fromOmega = (w: number, turn: 1 | -1) => setPeriod({ T: Math.min(8, Math.max(0.5, TAU / Math.max(Math.abs(w), 1e-9))), turn });
  const own = period.turn === 0 ? null : period.T;
  const N = cycles(own, dt);
  const rows: { key: string; T: number | null; turn: number; label: string }[] = [
    { key: "own", T: own, turn: period.turn, label: own === null ? tr("目前：靜止", "Current: at rest") : tr(`目前 T = ${fmt(own, 1)} s`, `Current T = ${fmt(own, 1)} s`) },
    ...[1, 2, 4].map((T) => ({ key: String(T), T, turn: 1, label: tr(`例示 T = ${T} s`, `Example T = ${T} s`) })),
  ];
  const cycleRow = (row: (typeof rows)[number]) => {
    const angle = row.T === null ? 0 : (row.turn * TAU * t) / row.T;
    const [x, y] = point(0, 2, angle);
    const done = cycles(row.T, dt);
    return (
      <div key={row.key} className={row.key === "own" ? "ex-cycle-row is-current" : "ex-cycle-row"} data-testid={`cycle-${row.key}`}>
        <svg className="ex-mini-stage" viewBox="-2.5 -2.5 5 5" aria-hidden>
          <circle cx={0} cy={0} r={2} fill="none" stroke={Q.guide} strokeWidth={0.12} />
          {row.T !== null && <Sweep r={2} from={0} sweep={row.turn * fold(Math.abs(angle))} rim={false} />}
          <Radius r={2} angle={angle} />
          <circle cx={x} cy={y} r={0.42} fill={Q.radius} />
        </svg>
        <div>
          <div className="ex-cycle-label"><b>{row.label}</b><span>{row.T === null ? tr("N = 0，f = 0", "N = 0, f = 0") : dt > 0 ? tr(`N = ${fmt(done)}，f = N/Δt = ${fmt(done / dt, 3)} Hz`, `N = ${fmt(done)}, f = N/Δt = ${fmt(done / dt, 3)} Hz`) : tr("Δt = 0：沒有比值", "Δt = 0: no ratio")}</span></div>
          <CycleLine T={row.T} t={t} t1={t1} t2={t2} />
        </div>
      </div>
    );
  };
  const spin = own === null ? 0 : (period.turn * TAU * t) / own;
  const [px, py] = point(0, 3, spin);
  if (panel) return (
    <SubView panel={panel} subject={tr("週期與頻率", "Period and frequency")} close={close} state={own === null ? tr("靜止", "at rest") : <>T = {fmt(own, 1)} s{tr("，", ", ")}f = {fmt(1 / own, 3)} Hz</>}
      controls={<><Slider label={tr("週期 T", "Period T")} shown={own === null ? tr("—（靜止）", "— (at rest)") : undefined} time value={period.T} min={0.5} max={8} stepBy={0.5} unit="s" onChange={(T) => setPeriod({ T, turn: period.turn || 1 })} /></>} time={time}>
      <section className="ex-card" aria-label={tr("比較：不同週期", "Comparison: different periods")}>
        <h2>{tr("同一段時間裡，各完成幾個週期", "Periods completed in the same time")} <Preset>T = {tr("1、2、4", "1, 2, 4")} s</Preset></h2>
        {rows.map(cycleRow)}
        <Note>{tr("橫軸 0–12 s，四列同一比例。每格是一個週期，紫色是已經過的部分，黃框是觀察區間。", "Horizontal axis 0–12 s, one scale for all four rows. Each cell is one period; purple has passed; the yellow frame is the observation interval.")}</Note>
      </section>
    </SubView>
  );
  return (
    <div className="ex-grid">
      <div className="ex-main">
        <Viewer className="ex-stage ex-square ex-single" box={[-4.2, -4.2, 8.4, 8.4]} label={tr("目前週期運動的質點", "The particle in its current periodic motion")} bar={<ClockBar clock={clock} />}>
          <circle cx={0} cy={0} r={3} fill="none" stroke={Q.guide} strokeWidth={0.04} strokeDasharray="0.18 0.14" />
          {own !== null && <Sweep r={3} from={0} sweep={period.turn * fold(Math.abs(spin))} />}
          <Radius r={3} angle={spin} />
          <circle cx={px} cy={py} r={0.22} fill={Q.radius} />
        </Viewer>
        <section className="ex-card" aria-label={tr("目前的週期分段", "Current periods")}>{cycleRow(rows[0])}</section>
        {time}
      </div>
      <aside className="ex-side">
        <SecondaryNav panels={["compare"]} open={open} />
        <Definition
          title={<><Term k="T">{tr("週期", "Period")} <C q="time">T</C>{tr("（s）", " (s)")}</Term>{tr("　", "  ")}<Term k="f">{tr("頻率 f（Hz）", "Frequency f (Hz)")}</Term></>}
          defs={<>
            <p><C q="time">T</C>{tr(<>：完成一個<b>週期</b>（一圈）所需的時間。</>, <>: the time for one <b>period</b> (one full turn).</>)}</p>
            <p>f = <Fraction top={<Term k="N">N</Term>} bottom={<C q="time">Δt</C>} />{own === null || dt === 0
              ? <span>　{own === null ? tr("靜止：f = 0，沒有週期", "At rest: f = 0, no period") : tr("Δt = 0 時沒有定義", "Undefined when Δt = 0")}</span>
              : <> = <Fraction top={<>{fmt(N)} {tr("週", "turns")}</>} bottom={<C q="time">{fmt(dt)} s</C>} /> {sign(N / dt, Number(fmt(N)) / Number(fmt(dt)))} <b data-testid="ratio">{fmt(N / dt, 3)} Hz</b></>}</p>
          </>}
          relations={<MotionEquation kind="period" motion={{ radius: 2, omega, dir: period.turn || 1 }} held="R" />}>
          <Slider label={tr("週期 T", "Period T")} shown={own === null ? tr("—（靜止）", "— (at rest)") : undefined} time value={period.T} min={0.5} max={8} stepBy={0.5} unit="s" onChange={(T) => setPeriod({ T, turn: period.turn || 1 })} />
          <ParamSlider q="T" name={tr("頻率", "Frequency")} label={tr("頻率 f", "Frequency f")} term="f" value={own === null ? 0 : 1 / period.T} min={0.125} max={2} step={0.001} text={`${fmt(own === null ? 0 : 1 / period.T, 3)} Hz`} onChange={(f) => setPeriod({ T: Math.min(8, Math.max(0.5, 1 / f)), turn: period.turn || 1 })} />
          <ParamSlider q="w" name={tr("角速度", "Angular velocity")} label={tr("角速度 ω（正為逆時針）", "Angular velocity ω (counter-clockwise +)")} term="omega" value={omega} min={-4 * Math.PI} max={4 * Math.PI} step={0.01} text={rateText(omega, unit)} onChange={(w) => (w === 0 ? setPeriod({ T: period.T, turn: 0 }) : fromOmega(w, w < 0 ? -1 : 1))} />
          <div className="ex-seg" role="group" aria-label={tr("轉向", "Sense of rotation")}>
            {([[1, tr("逆時針", "Counter-clockwise"), RotateCcw], [-1, tr("順時針", "Clockwise"), RotateCw], [0, tr("靜止", "At rest"), Square]] as const).map(([turn, label, Icon]) => <button key={turn} type="button" aria-pressed={period.turn === turn} onClick={() => setPeriod({ T: period.T, turn })}><Icon size={ICON} aria-hidden />{label}</button>)}
          </div>
        </Definition>
      </aside>
    </div>
  );
}

const Radian = typed(RadianView);

const AngularVelocity = typed(AngularVelocityView);

const Period = typed(PeriodView);

const Dial = typed(DialView);

const ArcRuler = typed(ArcRulerView);

const AngleGraph = typed(AngleGraphView);
