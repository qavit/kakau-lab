"use client";

import Link from "next/link";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import { advancedHref } from "./advanced";
import { useRef, useState, type ReactNode } from "react";
import { CircleHelp, Hand, Ruler, StepForward, Telescope } from "lucide-react";
import { EXPLORE_LIMITS as L, applyLock, makeBody, resetBody, setQuantity, type Body, type Lock } from "@/models/circular-motion-explore";
import type { UcmVar } from "@/models/ucm-relations";
import { MotionEquation, MotionSliders, Sym, heldIn, sign, type Kind, type Motion } from "./equation";
import { useLinkedHighlight } from "./linked";
import { useOperationListeners, useTrend } from "./operation";
import type { Coach } from "./shared";
import { point } from "./concept-parts";
import { compareInstants, magnitude, ucmKinematics, ucmPeriod, type UcmKinematics, type Vec2 } from "@/lib/science/circularMotion";
import Concepts from "./Concepts";
import { useClock } from "./clock";
import { Sweep } from "./concept-parts";
import { ExplainRoot, Mark, Note, Term } from "./explain";
import { SettingsMenu, angleText, useAngleUnit, type AngleUnit } from "./settings";
import Viewer from "./viewer";
import { Q } from "./visual";
import { WORDS } from "./words";
import { A_SCALE, Orbit, Shell, Slider, TAU, Transport, V_SCALE, Vector, arcPath, deg, fmt, fold, useBodies } from "./shared";
import { typed, typeset } from "./typeset";

type Lens = "angle" | "lap" | "v" | "a" | "dv";
/** Which relation a lens shows, and which quantities its controls can set. */
const KIND: Partial<Record<Lens, Kind>> = { v: "v", a: "a", lap: "period" };
const VARS: Record<Lens, UcmVar[]> = { angle: ["R", "w"], lap: ["R", "w", "T", "f"], v: ["R", "v", "w"], a: ["R", "v", "w", "a"], dv: ["R", "w"] };
const LIMITS = { x: [L.radius.min, L.radius.max], yMax: L.omega.max } as const;
const motionOf = (b: Body): Motion => ({ radius: b.radius, omega: b.omega, dir: b.dir });
const LENSES: Lens[] = ["angle", "lap", "v", "a", "dv"];
const LOCKS: Lock[] = ["free", "omega", "speed"];
/** Bodies are told apart by shape, letter and line style; colour is reserved for quantities. */
const SHAPES = ["circle", "square"] as const;
const GLYPH = ["●", "■"];
const DASH = [undefined, "0.3 0.15"];
/** One fixed velocity-space scale (stage units per m/s) for every speed the sliders can reach. */
const HODO_SCALE = 3.8 / (L.radius.max * L.omega.max);

/**
 * Direction B (the chosen main line): a body and a choice of what to look at. A second body can be added at any
 * time; every lens then shows the same quantities for both and how they compare.
 */
export default function LensExplorer({ formal = false }: { formal?: boolean }) {
  /** What the concept view on screen is showing, so that advanced analysis opens on the same motion. */
  const [seen, setSeen] = useState({ radius: 2, omega: 1 });
  const { bodies, setBodies, playing, setPlaying, heldRef, reset, rate, setRate, stepOnce } = useBodies(() => [makeBody(2, 1)]);
  const clock = useClock();
  const [lens, setLens] = useState<Lens>("angle");
  const unit = useAngleUnit();
  const [held, setHeld] = useState<UcmVar[]>(["R", "R"]);
  const [lock, setLock] = useState<Lock>("omega");
  const [dt, setDt] = useState(1);
  const [explain, setExplain] = useState(false);
  const [mode, setMode] = useState<"concepts" | "free">("concepts");
  const svg = useRef<SVGSVGElement>(null);
  useOperationListeners();
  useLinkedHighlight();
  const [learned, setLearned] = useState({ body: false, ring: false });
  const two = bodies.length > 1;
  const names = two ? ["甲", "乙"] : [WORDS.body];
  const cx = two ? [-3.3, 3.3] : [0];
  const coach: Coach = {
    explain,
    show: { body: explain || !learned.body, ring: explain || !learned.ring },
    learned: (kind) => setLearned((k) => (k[kind] ? k : { ...k, [kind]: true })),
    bounds: two ? [-6.7, 6.7] : [-4.4, 4.4],
  };
  const rule = two ? lock : "free";

  const kind = KIND[lens];
  /** A lock only means something where the relation has one and the two bodies are not tied together. */
  const holdable = (kind === "v" || kind === "a") && rule === "free";
  const hold = (i: number): UcmVar => (holdable ? heldIn(kind!, held[i]) : "R");
  const setHold = (i: number) => (holdable ? (q: UcmVar) => setHeld((h) => h.map((x, j) => (j === i ? q : x))) : undefined);
  /** Sliders, ring and flick all go through here. Without a lock in view, a new radius keeps ω and anything else keeps R. */
  const change = (i: number, q: UcmVar, value: number) =>
    setBodies((list) => setQuantity(list, i, q, value, holdable ? hold(i) : q === "R" ? "w" : "R", rule));
  /** Both start together from the same place, so what differs afterwards comes from radius and speed. */
  const together = (list: Body[], next: Lock) => applyLock(list, next).map(resetBody);
  const addBall = () => {
    setLock("omega");
    setBodies(([first]) => together([first, makeBody(first.radius <= 1.5 ? first.radius * 2 : first.radius / 2, first.omega)], "omega"));
  };
  const chooseLock = (next: Lock) => { setLock(next); setBodies((list) => together(list, next)); };

  const advanced = advancedHref(mode === "free" ? bodies[0] : seen);
  const views = bodies.map((b) => {
    const setup = { radius: b.radius, omega: b.omega, theta0: b.theta };
    return { b, setup, kin: ucmKinematics(setup, 0), T: ucmPeriod(setup), angle: fold(b.theta) };
  });

  return (
    <Shell title="等速圓周運動" other={{ href: "/circular-motion/explore/race", label: "對照 A" }}
      brand={formal && <Link href="/" aria-label="Kakau Lab 首頁"><span className="ex-mark-wide"><KakauLabMark /></span><span className="ex-mark-narrow"><KakauLabMark compact /></span></Link>}
      nav={formal ? (
        <nav aria-label="頁面功能">
          <Link className="ex-nav" href={advanced} data-testid="advanced"><Telescope size={18} aria-hidden />進階分析</Link>
          <Link className="ex-nav" href="/en/circular-motion" hrefLang="en" lang="en" aria-label="English version">EN</Link>
          <ThemeToggle />
        </nav>
      ) : undefined}>
    <ExplainRoot on={explain}>
      <div className="ex-modes">
        <div className="ex-seg ex-mode" role="group" aria-label="模式">
          <button type="button" aria-pressed={mode === "concepts"} onClick={() => { setMode("concepts"); setPlaying(false); }}><Ruler size={18} aria-hidden />認識物理量</button>
          <button type="button" aria-pressed={mode === "free"} onClick={() => setMode("free")}><Hand size={18} aria-hidden />自由探索</button>
        </div>
        <button type="button" className="ex-btn" aria-pressed={explain} onClick={() => setExplain(!explain)}><CircleHelp size={18} aria-hidden />解說</button>
        <SettingsMenu />
      </div>
      {mode === "concepts" ? <Concepts clock={clock} onMotion={setSeen} /> : typeset(<>
      <div className="ex-grid">
        <div className="ex-main">
          <div className="ex-seg ex-lenses" role="group" aria-label="想看什麼">
            {LENSES.map((k) => <button key={k} type="button" aria-pressed={lens === k} onClick={() => setLens(k)}>{WORDS.lenses[k]}</button>)}
          </div>
          {two && (
            <div className="ex-seg" role="group" aria-label="兩顆球的比較規則">
              {LOCKS.map((k) => <button key={k} type="button" aria-pressed={lock === k} onClick={() => chooseLock(k)}>{WORDS.locks[k]}</button>)}
            </div>
          )}
          <Viewer className={two ? "ex-stage" : "ex-stage ex-square"} box={two ? [-6.8, -3.9, 13.6, 7.8] : [-4.5, -4.5, 9, 9]} label={two ? "兩個做等速圓周運動的球" : "做等速圓周運動的球"} svgRef={svg}
            bar={<Transport playing={playing} setPlaying={setPlaying} reset={reset} resetLabel={WORDS.reset} />}>
              {views.map((view, i) => (
                <Orbit key={i} svg={svg} index={i} body={view.b} cx={cx[i]} color={Q.radius} shape={SHAPES[i]} coach={coach} name={names[i]} heldRef={heldRef}
                  onBody={(next) => setBodies((list) => list.map((x, j) => (j === i ? next(x) : x)))} onRadius={(r) => change(i, "R", r)} onOmega={(w) => change(i, "w", w)} radiusHeld={holdable && hold(i) === "R"}
                  over={<Arrows lens={lens} kin={view.kin} cx={cx[i]} index={i} />}>
                  <Overlay lens={lens} view={view} cx={cx[i]} dash={DASH[i]} dt={dt} marks={i === 0} />
                </Orbit>
              ))}
              {two && cx.map((x, i) => <text key={i} x={x} y={-3.4} textAnchor="middle" className="ex-svg-label" fill={Q.radius}>{GLYPH[i]} {names[i]}</text>)}
          </Viewer>
          <div className="ex-transport">
            <Transport playing={playing} setPlaying={setPlaying} reset={reset} resetLabel={WORDS.reset} />
            <button type="button" className="ex-btn ex-timectl" onClick={stepOnce}><StepForward size={18} aria-hidden />逐步 0.1 s</button>
            <label className="ex-rate ex-timectl"><Term k="rate">播放倍率</Term>
              <select aria-label="播放倍率" value={rate} onChange={(e) => setRate(Number(e.target.value))}>{[0.25, 0.5, 1, 2].map((r) => <option key={r} value={r}>{r}×</option>)}</select>
            </label>
            <button type="button" className="ex-btn" onClick={two ? () => setBodies(([first]) => [first]) : addBall}>{two ? WORDS.remove : WORDS.add}</button>
          </div>
        </div>

        <aside className="ex-side">
          <section className="ex-card ex-readout" aria-live="off" aria-label="看到的量">
            {lens === "angle" && <AngleLens views={views} unit={unit} />}
            {lens === "lap" && <LapLens views={views} />}
            {lens === "v" && <SpeedLens views={views} hold={hold} setHold={setHold} />}
            {lens === "a" && <AccelerationLens views={views} hold={hold} setHold={setHold} />}
            {lens === "dv" && <ChangeLens views={views} dt={dt} setDt={setDt} advanced={advanced} />}
          </section>

          <section className="ex-card" aria-label="控制">
            {bodies.map((b, i) => (
              <div key={i} className="ex-controls">
                <MotionSliders motion={motionOf(b)} vars={VARS[lens]} held={hold(i)} setHeld={setHold(i)} prefix={two ? `${names[i]}的` : ""} limits={LIMITS}
                  linked={two && rule !== "free" ? (rule === "omega" ? "w" : "v") : undefined} onSet={(q, value) => change(i, q, value)} />
              </div>
            ))}
          </section>
        </aside>
      </div>
      </>)}
    </ExplainRoot>
    </Shell>
  );
}

interface View { b: Body; setup: { radius: number; omega: number; theta0: number }; kin: UcmKinematics; T: number | null; angle: number }

/** What the chosen lens draws on a circle, under the body. */
/** This lap so far: from the mark where timing (re)started round to the particle. */
function LapArc({ body, cx, dash, marks }: { body: Body; cx: number; dash?: string; marks: boolean }) {
  const { radius: R, theta, omega, lap } = body;
  const from = theta - Math.sign(omega) * lap.angle;
  const [x1, y1] = point(cx, R - 0.3, from);
  const [x2, y2] = point(cx, R + 0.3, from);
  return (
    <g>
      <line data-testid="lap-start" x1={x1} y1={y1} x2={x2} y2={y2} stroke={Q.time} strokeWidth={0.1} />
      {lap.angle > 0.01 && <path data-q="T" data-testid="lap-arc" d={arcPath(cx, 0.8, omega < 0 ? theta : from, lap.angle)} fill="none" stroke={Q.time} strokeWidth={0.3} strokeDasharray={dash} />}
      {marks && <Mark k="T" x={cx - 0.9} y={0.8} />}
    </g>
  );
}

function OverlayView({ lens, view, cx, dash, dt, marks }: { lens: Lens; view: View; cx: number; dash?: string; dt: number; marks: boolean }) {
  const { b, kin, angle } = view;
  const R = b.radius;
  const before = b.theta - b.omega * dt;
  const mid: [number, number] = [cx + kin.position[0] / 2, -kin.position[1] / 2];
  return (
    <>
      <line data-q="R" x1={cx} y1={0} x2={cx + kin.position[0]} y2={-kin.position[1]} stroke={Q.radius} strokeWidth={0.05} />
      <text className="ex-svg-label" x={mid[0] - (kin.position[1] / R) * 0.32} y={mid[1] - (kin.position[0] / R) * 0.32 + 0.12} fill={Q.radius} textAnchor="middle">R</text>
      {marks && <Mark k="R" x={mid[0] - (kin.position[1] / R) * 0.85} y={mid[1] - (kin.position[0] / R) * 0.85} />}
      {lens === "angle" && (
        <g data-testid="arc">
          <line x1={cx} y1={0} x2={cx + R} y2={0} stroke={Q.radius} strokeWidth={0.03} strokeDasharray="0.1 0.08" />
          {angle > 0.01 && <path data-q="s" d={arcPath(cx, R, 0, angle)} fill="none" stroke={Q.arc} strokeWidth={0.16} strokeDasharray={dash} />}
          <Sweep cx={cx} r={R} from={0} sweep={angle} rim={false} />
          {[1, 2, 3, 4, 5, 6].filter((k) => k <= angle).map((k) => (
            <g key={k}>
              <circle cx={cx + R * Math.cos(k)} cy={-R * Math.sin(k)} r={0.09} fill={Q.radius} />
              <text className="ex-svg-label" x={cx + (R + 0.42) * Math.cos(k)} y={-(R + 0.42) * Math.sin(k) + 0.12} fill={Q.radius} textAnchor="middle">{k}</text>
            </g>
          ))}
          <text className="ex-svg-label" x={cx + (R / 3 + 0.3) * Math.cos(angle / 2)} y={-(R / 3 + 0.3) * Math.sin(angle / 2) + 0.12} fill={Q.angle} textAnchor="middle">θ</text>
          {marks && <><Mark k="theta" x={cx - 0.55} y={0.55} /><Mark k="s" x={cx + R * 0.75} y={-R * 0.95} /></>}
        </g>
      )}
      {lens === "lap" && <LapArc body={b} cx={cx} dash={dash} marks={marks} />}
      {lens === "dv" && (
        <g data-testid="before">
          <circle cx={cx + R * Math.cos(before)} cy={-R * Math.sin(before)} r={0.2} fill="none" stroke={Q.velocity} strokeWidth={0.07} strokeDasharray="0.12 0.08" />
          <text className="ex-svg-label" x={cx + (R + 0.55) * Math.cos(before)} y={-(R + 0.55) * Math.sin(before) + 0.12} fill={Q.guide} textAnchor="middle">之前</text>
        </g>
      )}
    </>
  );
}

function ArrowsView({ lens, kin, cx, index }: { lens: Lens; kin: UcmKinematics; cx: number; index: number }) {
  if (lens === "angle" || lens === "lap") return null;
  const from: [number, number] = [cx + kin.position[0], kin.position[1]];
  const to = (v: Vec2, s: number): [number, number] => [from[0] + v[0] * s, from[1] + v[1] * s];
  return (
    <>
      <Vector testId={`v-${index}`} from={from} to={to(kin.velocity, V_SCALE)} color={Q.velocity} label="v" />
      {lens === "a" && <Vector testId={`a-${index}`} from={from} to={to(kin.acceleration, A_SCALE)} color={Q.acceleration} dash="0.2 0.1" label="a" />}
      {index === 0 && <Mark k="v" x={to(kin.velocity, V_SCALE)[0] + (kin.velocity[0] / (kin.speed || 1)) * 0.85} y={-to(kin.velocity, V_SCALE)[1] - (kin.velocity[1] / (kin.speed || 1)) * 0.85} />}
      {index === 0 && lens === "a" && <Mark k="a" x={to(kin.acceleration, A_SCALE)[0] + (kin.velocity[0] / (kin.speed || 1)) * 0.7} y={-to(kin.acceleration, A_SCALE)[1] - (kin.velocity[1] / (kin.speed || 1)) * 0.7} />}
    </>
  );
}

type Row = { key: string; label: ReactNode; unit: string; values: (number | null)[]; digits?: number; ratio?: boolean };

/** The same quantities for both bodies, with the second expressed as a multiple of the first. */
function TableView({ rows }: { rows: Row[] }) {
  return (
    <table className="ex-table ex-compare">
      <caption className="ex-sr">甲乙各量與比值</caption>
      <thead><tr><th scope="col">量</th><th scope="col">● 甲</th><th scope="col">■ 乙</th><th scope="col">乙／甲</th></tr></thead>
      <tbody>
        {rows.map(({ key, label, unit, values: [a, b], digits, ratio = true }) => (
          <tr key={key} data-testid={`row-${key}`}>
            <th scope="row">{label}<small className="ex-unit">{unit}</small></th>
            {[a, b].map((x, i) => <td key={i}>{x === null ? "—" : fmt(x, digits)}{ratio && x !== null && <span className="ex-mag" data-q={key} aria-hidden><i className={`q-${key}`} style={{ width: `${(Math.abs(x) / Math.max(Math.abs(a ?? 0), Math.abs(b ?? 0), 1e-9)) * 100}%` }} /></span>}</td>)}
            <td className="ex-ratio">{!ratio || a === null || b === null || Math.abs(a) < 1e-9 ? "—" : `${fmt(b / a)} 倍`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const radiusRow = (views: View[]): Row => ({ key: "R", label: <Term k="R">半徑 R</Term>, unit: "m", values: views.map((v) => v.b.radius) });
const omegaRow = (views: View[], unit: AngleUnit): Row => ({ key: "w", label: <Term k="omega">角速度 ω</Term>, unit: unit === "rad" ? "rad/s" : "°/s", values: views.map((v) => (unit === "rad" ? Math.abs(v.b.omega) : deg(Math.abs(v.b.omega)))), digits: unit === "rad" ? undefined : 1 });
const speedRow = (views: View[]): Row => ({ key: "v", label: <Term k="v">切線速率 v</Term>, unit: "m/s", values: views.map((v) => v.kin.speed) });

function AngleLensView({ views, unit }: { views: View[]; unit: AngleUnit }) {
  const two = views.length > 1;
  const [first] = views;
  return (
    <>
      <h2><Term k="s">弧長</Term></h2>
      <ArcFormula radius={first.b.radius} angle={first.angle} />
      {!two && <p className="ex-subst" data-testid="eq"><b>{fmt(first.b.radius * first.angle)} m</b> {sign(first.b.radius * first.angle, Number(fmt(first.b.radius)) * Number(fmt(first.angle)))} {fmt(first.b.radius)} m × {fmt(first.angle)}</p>}
      {views.map((v, i) => (
        <div key={i} className="ex-ruler" role="img" aria-label={`${two ? ["甲", "乙"][i] : ""}弧長拉直：${fmt(v.angle)} 個半徑長`}>
          <i style={{ width: `${(v.angle / TAU) * 100}%`, background: Q.arc }} />
          {[1, 2, 3, 4, 5, 6].map((k) => <u key={k} style={{ left: `${(k / TAU) * 100}%` }}>{k}</u>)}
        </div>
      ))}
      <Note>以<Term k="R">半徑</Term>為單位量弧長，量得的數值就是以<Term k="rad">弧度（rad）</Term>表示的角。</Note>
      {two && (
        <Table rows={[
          radiusRow(views),
          { key: "theta", label: <Term k="theta">角位置 θ</Term>, unit: unit === "rad" ? "rad" : "度", values: views.map((v) => (unit === "rad" ? v.angle : deg(v.angle))), digits: unit === "rad" ? 2 : 0, ratio: false },
          { key: "s", label: <Term k="s">弧長 s</Term>, unit: "m", values: views.map((v) => v.b.radius * v.angle), ratio: false },
          { key: "path", label: <Term k="path">累積路程</Term>, unit: "m", values: views.map((v) => v.b.path), digits: 1 },
        ]} />
      )}
      {!two && <p data-testid="theta"><Term k="theta">角位置</Term> θ = {angleText(first.angle, unit)}</p>}
      <Note>{two ? "兩條尺的刻度都以各自的半徑為一格。" : "同一角度下，半徑越大弧越長；弧長是幾個半徑則不變。"}</Note>
    </>
  );
}

function LapLensView({ views }: { views: View[] }) {
  const unit = useAngleUnit();
  const two = views.length > 1;
  const [{ b, T }] = views;
  const lapText = (v: View) => (v.b.lap.last === null ? "跑完一圈才有" : `${fmt(v.b.lap.last)} s`);
  return (
    <>
      <h2><Term k="T">週期</Term>與<Term k="f">頻率</Term></h2>
      {two ? (
        <>
          <Table rows={[
            radiusRow(views), omegaRow(views, unit),
            { key: "T", label: <Term k="T">週期 T</Term>, unit: "s", values: views.map((v) => v.T) },
            { key: "f", label: <Term k="f">頻率 f</Term>, unit: "Hz", values: views.map((v) => (v.T === null ? 0 : 1 / v.T)) },
            { key: "rpm", label: "轉速", unit: "RPM", values: views.map((v) => (v.T === null ? 0 : 60 / v.T)), digits: 1 },
            { key: "turns", label: <Term k="N">週期數 N</Term>, unit: "圈", values: views.map((v) => v.b.turned / TAU) },
          ]} />
          <p data-testid="lap">量得週期　甲 {lapText(views[0])}　乙 {lapText(views[1])}</p>
        </>
      ) : (
        <dl>
          <div><dt><Term k="T">週期</Term> T</dt><dd data-testid="period">{T === null ? "—" : `${fmt(T)} s`}</dd></div>
          <div><dt><Term k="f">頻率</Term> f</dt><dd>{T === null ? "0 Hz" : `${fmt(1 / T)} Hz`}</dd></div>
          <div><dt>轉速</dt><dd>{T === null ? "0" : fmt(60 / T, 1)} RPM</dd></div>
          <div><dt><Term k="N">週期數</Term></dt><dd>{fmt(b.turned / TAU)} 圈</dd></div>
          <div><dt>量得週期</dt><dd data-testid="lap">{lapText(views[0])}</dd></div>
        </dl>
      )}
      {views.map((v, i) => <MotionEquation key={i} kind="period" motion={motionOf(v.b)} held="R" label={two ? ["甲", "乙"][i] : undefined} testId={two ? `eq-${i}` : "eq"} />)}
      <Note>週期只由角速度決定：T = {unit === "rad" ? "2π" : "360°"} / |ω|。</Note>
    </>
  );
}

interface Holding { hold: (i: number) => UcmVar; setHold: (i: number) => ((q: UcmVar) => void) | undefined }

const Equations = ({ kind, views, hold, setHold }: { kind: Kind; views: View[] } & Holding) => (
  <>{views.map((v, i) => <MotionEquation key={i} kind={kind} motion={motionOf(v.b)} held={hold(i)} setHeld={setHold(i)} label={views.length > 1 ? ["甲", "乙"][i] : undefined} testId={views.length > 1 ? `eq-${i}` : "eq"} />)}</>
);

function SpeedLensView({ views, hold, setHold }: { views: View[] } & Holding) {
  const unit = useAngleUnit();
  return (
    <>
      <h2><Term k="omega">角速度</Term>與<Term k="v">切線速率</Term></h2>
      <Equations kind="v" views={views} hold={hold} setHold={setHold} />
      {views.length > 1 && <Table rows={[radiusRow(views), omegaRow(views, unit), speedRow(views)]} />}
      <Note>速度沿圓周切線方向；量值為切線速率，方向持續改變。</Note>
    </>
  );
}

function AccelerationLensView({ views, hold, setHold }: { views: View[] } & Holding) {
  const unit = useAngleUnit();
  return (
    <>
      <h2><Term k="a">向心加速度</Term></h2>
      <Equations kind="a" views={views} hold={hold} setHold={setHold} />
      <Note>加速度指向圓心。速率不變，但速度方向改變，所以加速度不為零。</Note>
      {views.length > 1 && (
        <>
          <Table rows={[radiusRow(views), omegaRow(views, unit), speedRow(views), { key: "a", label: <Term k="a">向心加速度 a</Term>, unit: "m/s²", values: views.map((v) => v.kin.centripetal) }]} />
          <Note>等角速度時 a = Rω²，半徑大者較大；等速率時 a = v²/R，半徑大者較小。</Note>
        </>
      )}
    </>
  );
}

/** s = Rθ for the angle turned so far: state read off the motion, so there is nothing to lock. */
function ArcFormula({ radius, angle }: { radius: number; angle: number }) {
  const trend = useTrend({ R: radius });
  return (
    <p className="ex-formula-main">
      <Sym q="s" name="弧長" trend={0}>s</Sym><i>=</i><Sym q="R" name="半徑" trend={trend.R}>R</Sym><Sym q="theta" name="角位置" trend={0}>θ</Sym>
      <span className="ex-sr">{fmt(radius * angle)} 公尺</span>
    </p>
  );
}

/** The advanced lens: velocity arrows brought to one origin, over the interval that ends now. */
function ChangeLensView({ views, dt, setDt, advanced }: { views: View[]; dt: number; setDt: (v: number) => void; advanced: string }) {
  const two = views.length > 1;
  const changes = views.map((v) => compareInstants(v.setup, -dt, dt));
  return (
    <>
      <h2><Term k="dv">速度變化量</Term>與<Term k="abar">平均加速度</Term></h2>
      <div className={two ? "ex-hodos" : undefined}>
        {changes.map((c, i) => <Hodograph key={i} change={c} speed={views[i].kin.speed} name={two ? ["甲", "乙"][i] : null} index={i} />)}
      </div>
      <Note>{two ? "虛線＝之前，實線＝現在，黃＝Δv。" : ""}所有速率都用同一比例畫。</Note>
      <Slider label="時間間隔 Δt" value={dt} min={0.05} max={3} stepBy={0.05} unit="s" onChange={setDt} />
      {two ? (
        <Table rows={[
          { key: "dv", label: <Term k="dv">|Δv|</Term>, unit: "m/s", values: changes.map((c) => magnitude(c.dv)) },
          { key: "abar", label: <Term k="abar">平均 |Δv/Δt|</Term>, unit: "m/s²", values: changes.map((c) => magnitude(c.averageAcceleration)) },
          { key: "a", label: <Term k="a">瞬時 a</Term>, unit: "m/s²", values: changes.map((c) => magnitude(c.accelerationAtT1)) },
        ]} />
      ) : (
        <dl>
          <div><dt>|Δv|</dt><dd>{fmt(magnitude(changes[0].dv))} m/s</dd></div>
          <div><dt>平均加速度 |Δv/Δt|</dt><dd data-testid="abar">{fmt(magnitude(changes[0].averageAcceleration))} m/s²</dd></div>
          <div><dt>瞬時加速度 a</dt><dd>{fmt(magnitude(changes[0].accelerationAtT1))} m/s²</dd></div>
        </dl>
      )}
      <Note>Δt 越小，平均加速度越接近瞬時加速度。{changes.some((c) => c.fullTurnOrMore) ? "（現在 Δt 超過一整圈，平均值已經不能代表任何一刻。）" : "Δv 指向這段時間「正中間」那一刻的圓心方向。"}</Note>
      <Link className="ex-btn" href={advanced}>深入：兩個空間與完整推導</Link>
    </>
  );
}

function HodographView({ change: c, speed, name, index }: { change: ReturnType<typeof compareInstants>; speed: number; name: string | null; index: number }) {
  const p = (v: Vec2): [number, number] => [v[0] * HODO_SCALE, v[1] * HODO_SCALE];
  const [from, to] = [p(c.v1), p(c.v2)];
  return (
    <figure className="ex-hodo-figure">
      {name && <figcaption>{GLYPH[index]} {name}</figcaption>}
      <svg className="ex-hodo" data-testid={`hodo-${index}`} viewBox="-4.2 -4.2 8.4 8.4" role="group" aria-label={`${name ?? ""}速度向量與速度變化量`}>
        <circle cx={0} cy={0} r={speed * HODO_SCALE} fill="none" stroke={Q.guide} strokeWidth={0.05} strokeDasharray="0.18 0.14" />
        <Vector from={[0, 0]} to={from} color={Q.velocity} dash="0.22 0.12" label={name ? undefined : "之前"} />
        <Vector from={[0, 0]} to={to} color={Q.velocity} label={name ? undefined : "現在"} />
        <Vector testId="dv" from={from} to={to} color={Q.dv} />
        {!name && magnitude(c.dv) * HODO_SCALE > 0.5 && <text className="ex-svg-label" x={(from[0] + to[0]) * 0.68} y={-(from[1] + to[1]) * 0.68 + 0.12} fill={Q.dv} textAnchor="middle">Δv</text>}
        <line x1={-3.9} y1={3.8} x2={-3.9 + 2 * HODO_SCALE} y2={3.8} stroke={Q.radius} strokeWidth={0.1} />
        <text className="ex-svg-label" x={-3.9} y={3.5} fill={Q.radius}>2 m/s</text>
        <Mark k="dv" x={3.6} y={-3.6} />
      </svg>
    </figure>
  );
}

const Overlay = typed(OverlayView);

const Arrows = typed(ArrowsView);

const Table = typed(TableView);

const AngleLens = typed(AngleLensView);

const LapLens = typed(LapLensView);

const SpeedLens = typed(SpeedLensView);

const AccelerationLens = typed(AccelerationLensView);

const ChangeLens = typed(ChangeLensView);

const Hodograph = typed(HodographView);
