"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { CLOCK, cycles, interval } from "@/models/circular-motion-clock";
import { TimeControls, type ClockApi } from "./clock";
import { Mark, Term } from "./explain";
import { Slider, TAU, arcPath, deg, fmt, fold } from "./shared";
import { Q } from "./visual";

type Concept = "rad" | "omega" | "period";
const CONCEPTS: [Concept, string][] = [["rad", "角位移與弧度"], ["omega", "角速度"], ["period", "週期與頻率"]];
const OMEGA = { min: -3, max: 3 };
/** Metres shown across a ruler: one full turn of the largest radius, whatever is selected. */
const RULER_M = TAU * 3;

interface Motion { radius: number; omega: number }

/** Concept prototypes: each shows a definition, the figure elements it names, and sizes side by side. */
export default function Concepts({ clock }: { clock: ClockApi }) {
  const [concept, setConcept] = useState<Concept>("rad");
  const [motion, setMotion] = useState<Motion>({ radius: 2, omega: 1 });
  const [period, setPeriod] = useState<{ T: number; turn: 1 | -1 | 0 }>({ T: 3, turn: 1 });
  const byPeriod = { radius: 2, omega: (period.turn * TAU) / period.T };
  const active = concept === "period" ? byPeriod : motion;
  const time = <TimeControls clock={clock} motion={active} />;
  return (
    <>
      <div className="ex-seg ex-concepts" role="group" aria-label="認識哪個物理量">
        {CONCEPTS.map(([k, label]) => <button key={k} type="button" aria-pressed={concept === k} onClick={() => setConcept(k)}>{label}</button>)}
      </div>
      {concept === "rad" && <Radian clock={clock} motion={motion} setMotion={setMotion} time={time} />}
      {concept === "omega" && <AngularVelocity clock={clock} motion={motion} setMotion={setMotion} time={time} />}
      {concept === "period" && <Period clock={clock} period={period} setPeriod={setPeriod} time={time} />}
    </>
  );
}

/** Wedge and rim for an angular displacement `sweep` (either sign) starting at `from`. */
function Sweep({ cx = 0, r, from, sweep, wedge = true, rim = true, dash }: { cx?: number; r: number; from: number; sweep: number; wedge?: boolean; rim?: boolean; dash?: string }) {
  const size = Math.abs(sweep);
  if (size < 0.005) return null;
  const start = sweep < 0 ? from + sweep : from;
  const full = size >= TAU - 1e-6;
  return (
    <g>
      {wedge && (full ? <circle cx={cx} cy={0} r={r} fill={`${Q.angle}66`} /> : <path d={`${arcPath(cx, r, start, size)} L ${cx} 0 Z`} fill={`${Q.angle}66`} />)}
      {rim && (full ? <circle cx={cx} cy={0} r={r} fill="none" stroke={Q.arc} strokeWidth={0.18} strokeDasharray={dash} /> : <path d={arcPath(cx, r, start, size)} fill="none" stroke={Q.arc} strokeWidth={0.18} strokeDasharray={dash} />)}
    </g>
  );
}

const point = (cx: number, r: number, a: number): [number, number] => [cx + r * Math.cos(a), -r * Math.sin(a)];
function Radius({ cx = 0, r, angle, dash }: { cx?: number; r: number; angle: number; dash?: string }) {
  const [x, y] = point(cx, r, angle);
  return <line x1={cx} y1={0} x2={x} y2={y} stroke={Q.radius} strokeWidth={0.06} strokeDasharray={dash} />;
}
/** The curved arrow that gives the sense of rotation. */
function Sense({ cx = 0, omega, r = 0.6 }: { cx?: number; omega: number; r?: number }) {
  if (omega === 0) return null;
  const sweep = 1.3 * Math.sign(omega);
  const end = sweep;
  const [x, y] = point(cx, r, end);
  const dir = end + (Math.sign(omega) * Math.PI) / 2;
  const tip = (d: number, l: number) => `${x + l * Math.cos(d)},${y - l * Math.sin(d)}`;
  return (
    <g>
      <path d={arcPath(cx, r, Math.min(0, sweep), Math.abs(sweep))} fill="none" stroke={Q.angle} strokeWidth={0.07} />
      <polygon points={`${tip(dir, 0.28)} ${tip(dir + 2.4, 0.16)} ${tip(dir - 2.4, 0.16)}`} fill={Q.angle} />
    </g>
  );
}

/** Name, symbol, unit and definition; relations of this motion are listed apart from the definition. */
function Definition({ title, defs, relations, children }: { title: ReactNode; defs: ReactNode; relations: ReactNode; children?: ReactNode }) {
  return (
    <section className="ex-card ex-def-card">
      <h2>{title}</h2>
      <p className="ex-kind">定義</p>
      <div className="ex-formula" data-testid="definition">{defs}</div>
      <p className="ex-kind">等速圓周運動中的關係（不是定義）</p>
      <div className="ex-relation">{relations}</div>
      {children}
    </section>
  );
}

const C = ({ q, children }: { q: "radius" | "angle" | "arc" | "time" | "velocity"; children: ReactNode }) => <span className={`q q-${q}`}>{children}</span>;
const Fraction = ({ top, bottom }: { top: ReactNode; bottom: ReactNode }) => <span className="ex-frac"><span>{top}</span><span>{bottom}</span></span>;

/** An arc laid straight and measured with its own radius, on the common metre scale. */
function ArcRuler({ radius, path, label }: { radius: number; path: number; label?: string }) {
  const rows = Math.max(1, Math.min(3, Math.ceil(path / RULER_M - 1e-9)));
  return (
    <div className="ex-arc-ruler">
      {label && <span>{label}</span>}
      <svg viewBox={`0 0 ${RULER_M} ${rows * 1.5}`} role="img" aria-label={`${label ?? ""} 弧長 ${fmt(path)} 公尺，等於 ${fmt(path / radius)} 個半徑`} preserveAspectRatio="none">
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
      {path > 3 * RULER_M && <small>尺只畫前三段</small>}
    </div>
  );
}

function Radian({ clock, motion, setMotion, time }: { clock: ClockApi; motion: Motion; setMotion: (m: Motion) => void; time: ReactNode }) {
  const { radius: R, omega: w } = motion;
  const { t1, t2 } = clock;
  const i = interval(w, R, t1, t2);
  const from = w * t1;
  const to = w * t2;
  const size = Math.abs(i.dtheta);
  const turns = Math.floor(size / TAU + 1e-9);
  const svg = useRef<SVGSVGElement>(null);
  /** Dragging the end of the arc moves the end of the observation, by the angle dragged. */
  const drag = (e: PointerEvent) => {
    if (w === 0 || !svg.current || !(e.buttons & 1)) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM()!.inverse());
    const delta = Math.atan2(-p.y, p.x) - to;
    const t = Math.max(t1, Math.min(CLOCK.max, t2 + (delta - TAU * Math.round(delta / TAU)) / w));
    clock.scrub(t);
    clock.end(t);
    clock.setFollow(true);
  };
  const [hx, hy] = point(0, R, to);
  const [mx, my] = point(0, R + 0.5, from + i.dtheta / 2);
  return (
    <div className="ex-grid">
      <div className="ex-main">
        <div className="ex-stage ex-square ex-single">
          <svg ref={svg} viewBox="-4.2 -4.2 8.4 8.4" role="group" aria-label="半徑掃過的角與對應的弧">
            <circle cx={0} cy={0} r={R} fill="none" stroke={Q.guide} strokeWidth={0.04} strokeDasharray="0.18 0.14" />
            <Sweep r={R} from={from} sweep={i.dtheta} />
            <Radius r={R} angle={from} dash="0.14 0.1" />
            <Radius r={R} angle={to} />
            {size > 0.005 && <Sense omega={w} />}
            {Array.from({ length: Math.min(6, Math.floor(size + 1e-9)) }, (_, k) => k + 1).map((k) => {
              const a = from + Math.sign(i.dtheta) * k;
              const [x, y] = point(0, R, a);
              const [lx, ly] = point(0, R - 0.38, a);
              return <g key={k}><circle cx={x} cy={y} r={0.09} fill={Q.radius} /><text className="ex-svg-label" x={lx} y={ly + 0.12} fill={Q.radius} textAnchor="middle">{k}</text></g>;
            })}
            {size > 0.4 && <text className="ex-svg-label" x={mx} y={my + 0.12} fill={Q.arc} textAnchor="middle">s</text>}
            <g className="ex-grab" data-testid="arc-end" onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); }} onPointerMove={drag}>
              <circle cx={hx} cy={hy} r={0.7} fill="transparent" />
              <circle cx={hx} cy={hy} r={0.22} fill={Q.radius} stroke="#081c2c" strokeWidth={0.06} />
            </g>
            <Mark k="R" x={point(0, R * 0.55, to)[0]} y={point(0, R * 0.55, to)[1]} />
            <Mark k="dtheta" x={0.55} y={-0.55} />
            <Mark k="s" x={mx + 0.45} y={my - 0.3} />
          </svg>
        </div>
        {time}
      </div>
      <aside className="ex-side">
        <Definition
          title={<><Term k="dtheta">角位移 <C q="angle">Δθ</C></Term>　<Term k="rad">弧度 rad</Term></>}
          defs={<><C q="angle">Δθ</C> = <Fraction top={<C q="arc">s</C>} bottom={<C q="radius">R</C>} /> = <Fraction top={<C q="arc">{fmt(i.path)} m</C>} bottom={<C q="radius">{fmt(R)} m</C>} /> = <b><C q="angle">{fmt(size)} rad</C></b></>}
          relations={<><C q="angle">Δθ</C> = ω <C q="time">Δt</C>，本次 <b data-testid="dtheta">{fmt(i.dtheta)} rad（{fmt(deg(i.dtheta), 0)}°）</b></>}>
          <p><Term k="s">弧長 <C q="arc">s</C></Term> 拉直，用<Term k="R">半徑 <C q="radius">R</C></Term> 一段一段量：</p>
          <ArcRuler radius={R} path={i.path} />
          <p className="ex-muted">{turns > 0 ? `已超過 ${turns} 整圈；角位移照實累加，角位置則回到相同方向。` : w < 0 ? "順時針：Δθ 為負；弧長仍為正。" : w === 0 ? "ω = 0：靜止，沒有角位移，也沒有弧長。" : "白色刻線每一格是一個半徑長。"}</p>
          <Slider label="半徑 R" value={R} min={0.5} max={3} stepBy={0.1} unit="m" onChange={(radius) => setMotion({ radius, omega: w })} />
          <Slider label="角速度 ω（正為逆時針）" value={w} min={OMEGA.min} max={OMEGA.max} stepBy={0.1} unit="rad/s" onChange={(omega) => setMotion({ radius: R, omega })} />
        </Definition>
      </aside>
      <section className="ex-card ex-wide" aria-label="比較：同一角位移，不同半徑">
        <h2>同一個角位移，不同半徑</h2>
        <div className="ex-compare-rad">
          <svg className="ex-mini-stage" viewBox="-3.4 -3.4 6.8 6.8" role="img" aria-label="三個同心圓弧掃過相同的角">
            {[[3, "0.08 0.1"], [2, "0.35 0.15"], [1, undefined]].map(([r, dash]) => (
              <g key={r}><circle cx={0} cy={0} r={r as number} fill="none" stroke={Q.guide} strokeWidth={0.03} /><Sweep r={r as number} from={from} sweep={i.dtheta} wedge={r === 3} dash={dash as string | undefined} /></g>
            ))}
            <Radius r={3} angle={from} dash="0.14 0.1" />
            <Radius r={3} angle={to} />
          </svg>
          <div>
            {[1, 2, 3].map((r) => <ArcRuler key={r} radius={r} path={r * size} label={`R = ${r} m：s = ${fmt(r * size)} m`} />)}
            <p className="ex-muted">三條尺用同一個公尺比例。弧長不同，格數相同。</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function Dial({ omega, t, label, detail, testId }: { omega: number; t: number; label: string; detail: string; testId?: string }) {
  const window = Math.min(1, t);
  const angle = omega * t;
  const [x, y] = point(0, 2, angle);
  return (
    <figure className="ex-dial" data-testid={testId}>
      <svg className="ex-mini-stage" viewBox="-2.4 -2.4 4.8 4.8" role="img" aria-label={`${label}，${detail}`}>
        <circle cx={0} cy={0} r={2} fill="none" stroke={Q.guide} strokeWidth={0.04} />
        <Sweep r={2} from={angle - omega * window} sweep={omega * window} rim={false} />
        <Radius r={2} angle={angle} />
        <circle cx={x} cy={y} r={0.2} fill={Q.radius} />
        <Sense omega={omega} r={0.55} />
      </svg>
      <figcaption><b>{label}</b><span>{detail}</span></figcaption>
    </figure>
  );
}

function AngularVelocity({ clock, motion, setMotion, time }: { clock: ClockApi; motion: Motion; setMotion: (m: Motion) => void; time: ReactNode }) {
  const { radius: R, omega: w } = motion;
  const { t, t1, t2 } = clock;
  const i = interval(w, R, t1, t2);
  return (
    <div className="ex-grid">
      <div className="ex-main">
        <div className="ex-stage ex-square ex-single">
          <svg viewBox="-3.6 -3.6 7.2 7.2" role="group" aria-label="時間間隔內掃過的角">
            <circle cx={0} cy={0} r={3} fill="none" stroke={Q.guide} strokeWidth={0.04} strokeDasharray="0.18 0.14" />
            <Sweep r={3} from={w * t1} sweep={i.dtheta} rim={false} />
            <Radius r={3} angle={w * t1} dash="0.14 0.1" />
            <Radius r={3} angle={w * t2} />
            <circle cx={point(0, 3, w * t)[0]} cy={point(0, 3, w * t)[1]} r={0.2} fill={Q.radius} />
            <Sense omega={w} />
            <Mark k="dtheta" x={0.55} y={-0.55} />
            <Mark k="omega" x={-0.7} y={0.5} />
          </svg>
        </div>
        {time}
      </div>
      <aside className="ex-side">
        <Definition
          title={<Term k="omega">角速度 ω（rad/s）</Term>}
          defs={<>ω = <Fraction top={<C q="angle">Δθ</C>} bottom={<C q="time">Δt</C>} />{i.omega === null
            ? <span data-testid="ratio">　Δt = 0 時比值沒有定義</span>
            : <> = <Fraction top={<C q="angle">{fmt(i.dtheta)} rad</C>} bottom={<C q="time">{fmt(i.dt, 1)} s</C>} /> = <b data-testid="ratio">{fmt(i.omega)} rad/s</b></>}</>}
          relations={<>θ(t) = ωt　ω = ±2π / T</>}>
          <div className="ex-bars" aria-hidden>
            <span><C q="angle">Δθ</C></span><div><i style={{ width: `${Math.min(100, (Math.abs(i.dtheta) / (OMEGA.max * CLOCK.max)) * 100)}%`, background: Q.angle }} /></div>
            <span><C q="time">Δt</C></span><div><i style={{ width: `${(i.dt / CLOCK.max) * 100}%`, background: Q.time }} /></div>
          </div>
          {Math.abs(i.dtheta) >= TAU && <p className="ex-muted">Δθ 已超過一整圈，圖上的扇形畫滿；數值照實累加。</p>}
          <p className="ex-muted">讓時間走：Δθ 和 Δt 一起變長，比值不變。改起點、終點也一樣。</p>
          <Slider label="角速度 ω（正為逆時針）" value={w} min={OMEGA.min} max={OMEGA.max} stepBy={0.1} unit="rad/s" onChange={(omega) => setMotion({ radius: R, omega })} />
        </Definition>
      </aside>
      <section className="ex-card ex-wide" aria-label="比較：不同角速度">
        <h2>角速度的大小：扇形是最近 {fmt(Math.min(1, t), 1)} s 掃過的角</h2>
        <div className="ex-dials">
          {[0.5, 1.5, 3].map((k) => <Dial key={k} omega={k} t={t} label={`ω = ${k} rad/s`} detail={`每秒 ${fmt(deg(k), 0)}°`} />)}
          <Dial omega={w} t={t} label={`目前 ω = ${fmt(w, 1)}`} detail={w === 0 ? "靜止" : `${w < 0 ? "順時針" : "逆時針"}，每秒 ${fmt(deg(Math.abs(w)), 0)}°`} testId="own-dial" />
        </div>
      </section>
    </div>
  );
}

/** Completed cycles laid along the common time axis; the outlined window is the observation interval. */
function CycleLine({ T, t, t1, t2 }: { T: number | null; t: number; t1: number; t2: number }) {
  const count = T === null ? 0 : Math.ceil(CLOCK.max / T);
  return (
    <svg className="ex-cycles" viewBox={`0 0 ${CLOCK.max} 2`} preserveAspectRatio="none" role="img" aria-label={T === null ? "靜止，沒有週期" : `週期 ${fmt(T, 1)} 秒，12 秒內的週期分段`}>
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

function Period({ clock, period, setPeriod, time }: { clock: ClockApi; period: { T: number; turn: 1 | -1 | 0 }; setPeriod: (p: { T: number; turn: 1 | -1 | 0 }) => void; time: ReactNode }) {
  const { t, t1, t2 } = clock;
  const dt = t2 - t1;
  const own = period.turn === 0 ? null : period.T;
  const N = cycles(own, dt);
  const rows: { key: string; T: number | null; turn: number; label: string }[] = [
    { key: "own", T: own, turn: period.turn, label: own === null ? "目前：靜止" : `目前 T = ${fmt(own, 1)} s` },
    ...[1, 2, 4].map((T) => ({ key: String(T), T, turn: 1, label: `T = ${T} s` })),
  ];
  return (
    <div className="ex-grid">
      <div className="ex-main">
        <section className="ex-card" aria-label="比較：不同週期">
          <h2>同一段時間裡，各完成幾個週期</h2>
          {rows.map((row) => {
            const angle = row.T === null ? 0 : (row.turn * TAU * t) / row.T;
            const [x, y] = point(0, 2, angle);
            const done = cycles(row.T, dt);
            return (
              <div key={row.key} className="ex-cycle-row" data-testid={`cycle-${row.key}`}>
                <svg className="ex-mini-stage" viewBox="-2.5 -2.5 5 5" aria-hidden>
                  <circle cx={0} cy={0} r={2} fill="none" stroke={Q.guide} strokeWidth={0.12} />
                  {row.T !== null && <Sweep r={2} from={0} sweep={row.turn * fold(Math.abs(angle))} rim={false} />}
                  <Radius r={2} angle={angle} />
                  <circle cx={x} cy={y} r={0.42} fill={Q.radius} />
                </svg>
                <div>
                  <div className="ex-cycle-label"><b>{row.label}</b><span>{row.T === null ? "N = 0，f = 0" : dt > 0 ? `N = ${fmt(done)}，f = N/Δt = ${fmt(done / dt, 3)} Hz` : "Δt = 0：沒有比值"}</span></div>
                  <CycleLine T={row.T} t={t} t1={t1} t2={t2} />
                </div>
              </div>
            );
          })}
          <p className="ex-muted">橫軸 0–12 s，四列同一比例。每格是一個週期，紫色是已經過的部分，黃框是觀察區間。</p>
        </section>
        {time}
      </div>
      <aside className="ex-side">
        <Definition
          title={<><Term k="T">週期 <C q="time">T</C>（s）</Term>　<Term k="f">頻率 f（Hz）</Term></>}
          defs={<>
            <p><C q="time">T</C>：完成一個<b>週期</b>（一圈）所需的時間。</p>
            <p>f = <Fraction top={<Term k="N">N</Term>} bottom={<C q="time">Δt</C>} />{own === null || dt === 0
              ? <span>　{own === null ? "靜止：f = 0，沒有週期" : "Δt = 0 時沒有定義"}</span>
              : <> = <Fraction top={<>{fmt(N)} 週</>} bottom={<C q="time">{fmt(dt, 1)} s</C>} /> = <b data-testid="ratio">{fmt(N / dt, 3)} Hz</b></>}</p>
          </>}
          relations={<>f = 1 / T　T = 2π / |ω|{own !== null && <>，本次 ω = <b>{fmt((period.turn * TAU) / own)} rad/s</b></>}</>}>
          <Slider label="週期 T" value={period.T} min={0.5} max={8} stepBy={0.5} unit="s" onChange={(T) => setPeriod({ T, turn: period.turn || 1 })} />
          <div className="ex-seg" role="group" aria-label="轉向">
            {([[1, "逆時針"], [-1, "順時針"], [0, "靜止"]] as const).map(([turn, label]) => <button key={turn} type="button" aria-pressed={period.turn === turn} onClick={() => setPeriod({ T: period.T, turn })}>{label}</button>)}
          </div>
        </Definition>
      </aside>
    </div>
  );
}
