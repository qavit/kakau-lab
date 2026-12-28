"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { EXPLORE_LIMITS as L, applyLock, makeBody, resetBody, setOmega, setRadius, type Body, type Lock } from "@/models/circular-motion-explore";
import { compareInstants, magnitude, ucmKinematics, ucmPeriod, type UcmKinematics, type Vec2 } from "@/lib/science/circularMotion";
import { A_SCALE, Orbit, Shell, Slider, TAU, Transport, V_SCALE, Vector, arcPath, deg, fmt, fold, useBodies } from "./shared";

type Lens = "angle" | "lap" | "v" | "a" | "dv";
const LENSES: [Lens, string][] = [["angle", "轉到哪"], ["lap", "一圈多久"], ["v", "多快"], ["a", "往哪加速"], ["dv", "速度怎麼變"]];
const LOCKS: [Lock, string][] = [["free", "各跑各的"], ["omega", "轉得一樣快"], ["speed", "跑得一樣快"]];
const WHITE = "#e8f1f6";
const PINK = "#ff8fb1";
const COLORS = ["#ffd36b", "#59b8ff"];
/** Velocity-space full scale (m/s): only two steps, shared by both bodies and printed on the diagram, so that a faster
 *  body draws a longer arrow. The larger step is needed above 4 m/s. */
const hodoFull = (speeds: number[]) => (Math.max(...speeds) <= 4 ? 4 : 8);

/**
 * Direction B (the chosen main line): a body and a choice of what to look at. A second body can be added at any
 * time; every lens then shows the same quantities for both and how they compare.
 */
export default function LensExplorer() {
  const { bodies, setBodies, playing, setPlaying, heldRef, reset } = useBodies(() => [makeBody(2, 1)]);
  const [lens, setLens] = useState<Lens>("angle");
  const [unit, setUnit] = useState<"rad" | "deg">("rad");
  const [keepSpeed, setKeepSpeed] = useState(false);
  const [lock, setLock] = useState<Lock>("omega");
  const [dt, setDt] = useState(1);
  const svg = useRef<SVGSVGElement>(null);
  const two = bodies.length > 1;
  const names = two ? ["甲", "乙"] : ["球"];
  const cx = two ? [-3.3, 3.3] : [0];
  const rule = two ? lock : "free";

  const radius = (i: number, r: number) => setBodies((list) => setRadius(list, i, r, rule, rule === "free" && keepSpeed));
  const omega = (i: number, w: number) => setBodies((list) => setOmega(list, i, w, rule));
  /** Both start together from the same place, so what differs afterwards comes from radius and speed. */
  const together = (list: Body[], next: Lock) => applyLock(list, next).map(resetBody);
  const addBall = () => {
    setLock("omega");
    setBodies(([first]) => together([first, makeBody(first.radius <= 1.5 ? first.radius * 2 : first.radius / 2, first.omega)], "omega"));
  };
  const chooseLock = (next: Lock) => { setLock(next); setBodies((list) => together(list, next)); };

  const views = bodies.map((b) => {
    const setup = { radius: b.radius, omega: b.omega, theta0: b.theta };
    return { b, setup, kin: ucmKinematics(setup, 0), T: ucmPeriod(setup), angle: fold(b.theta) };
  });

  return (
    <Shell title={two ? "兩顆球，五種看法" : "一顆球，五種看法"} other={{ href: "/circular-motion/explore/race", label: "對照 A" }}>
      <p className="ex-lead">抓住小球拖一拖、甩一下；拖虛線圓改大小。</p>
      <div className="ex-grid">
        <div className="ex-main">
          <div className="ex-seg ex-lenses" role="group" aria-label="想看什麼">
            {LENSES.map(([k, label]) => <button key={k} type="button" aria-pressed={lens === k} onClick={() => setLens(k)}>{label}</button>)}
          </div>
          {two && (
            <div className="ex-seg" role="group" aria-label="兩顆球的比較規則">
              {LOCKS.map(([k, label]) => <button key={k} type="button" aria-pressed={lock === k} onClick={() => chooseLock(k)}>{label}</button>)}
            </div>
          )}
          <div className={two ? "ex-stage" : "ex-stage ex-square"}>
            <svg ref={svg} viewBox={two ? "-6.8 -3.9 13.6 7.8" : "-4.2 -4.2 8.4 8.4"} role="group" aria-label={two ? "兩個做等速圓周運動的球" : "做等速圓周運動的球"}>
              {views.map((view, i) => (
                <Orbit key={i} svg={svg} index={i} body={view.b} cx={cx[i]} color={COLORS[i]} name={names[i]} heldRef={heldRef}
                  onBody={(next) => setBodies((list) => list.map((x, j) => (j === i ? next(x) : x)))} onRadius={(r) => radius(i, r)} onOmega={(w) => omega(i, w)}
                  over={<Arrows lens={lens} kin={view.kin} cx={cx[i]} index={i} />}>
                  <Overlay lens={lens} view={view} cx={cx[i]} color={COLORS[i]} dt={dt} />
                </Orbit>
              ))}
              {two && cx.map((x, i) => <text key={i} x={x} y={-3.4} textAnchor="middle" className="ex-svg-label" fill={COLORS[i]}>{names[i]}</text>)}
            </svg>
          </div>
          <div className="ex-transport">
            <Transport playing={playing} setPlaying={setPlaying} reset={reset} />
            <button type="button" className="ex-btn" onClick={two ? () => setBodies(([first]) => [first]) : addBall}>{two ? "收起第二顆" : "再放一顆球"}</button>
          </div>
        </div>

        <aside className="ex-side">
          <section className="ex-card ex-readout" aria-live="off" aria-label="看到的量">
            {lens === "angle" && <AngleLens views={views} unit={unit} toggle={() => setUnit(unit === "rad" ? "deg" : "rad")} />}
            {lens === "lap" && <LapLens views={views} />}
            {lens === "v" && <SpeedLens views={views} />}
            {lens === "a" && <AccelerationLens views={views} />}
            {lens === "dv" && <ChangeLens views={views} dt={dt} setDt={setDt} />}
          </section>

          <section className="ex-card" aria-label="控制">
            {bodies.map((b, i) => (
              <div key={i}>
                <Slider label={two ? `${names[i]}的半徑` : "半徑"} value={b.radius} min={L.radius.min} max={L.radius.max} stepBy={0.05} unit="m" onChange={(r) => radius(i, r)} />
                <Slider label={two ? `${names[i]}的角速度（正為逆時針）` : "角速度（正為逆時針）"} value={b.omega} min={L.omega.min} max={L.omega.max} stepBy={0.1} unit="rad/s" onChange={(w) => omega(i, w)} />
              </div>
            ))}
            {rule === "free" && (
              <div className="ex-seg" role="group" aria-label="改半徑時保持不變的量">
                <button type="button" aria-pressed={!keepSpeed} onClick={() => setKeepSpeed(false)}>改半徑時：轉速不變</button>
                <button type="button" aria-pressed={keepSpeed} onClick={() => setKeepSpeed(true)}>速率不變</button>
              </div>
            )}
          </section>
        </aside>
      </div>
    </Shell>
  );
}

interface View { b: Body; setup: { radius: number; omega: number; theta0: number }; kin: UcmKinematics; T: number | null; angle: number }

/** What the chosen lens draws on a circle, under the body. */
function Overlay({ lens, view, cx, color, dt }: { lens: Lens; view: View; cx: number; color: string; dt: number }) {
  const { b, kin, angle } = view;
  const R = b.radius;
  const before = b.theta - b.omega * dt;
  return (
    <>
      <line x1={cx} y1={0} x2={cx + kin.position[0]} y2={-kin.position[1]} stroke={WHITE} strokeWidth={0.05} />
      <text className="ex-svg-label" x={cx + kin.position[0] / 2} y={-kin.position[1] / 2 - 0.15} fill={WHITE} textAnchor="middle">R</text>
      {lens === "angle" && (
        <g data-testid="arc">
          <line x1={cx} y1={0} x2={cx + R} y2={0} stroke={WHITE} strokeWidth={0.03} strokeDasharray="0.1 0.08" />
          {angle > 0.01 && <path d={arcPath(cx, R, 0, angle)} fill="none" stroke={color} strokeWidth={0.16} />}
          {angle > 0.01 && <path d={arcPath(cx, 0.55, 0, angle)} fill="none" stroke={color} strokeWidth={0.06} />}
          {[1, 2, 3, 4, 5, 6].filter((k) => k <= angle).map((k) => (
            <g key={k}>
              <circle cx={cx + R * Math.cos(k)} cy={-R * Math.sin(k)} r={0.09} fill="#fff" />
              <text className="ex-svg-label" x={cx + (R + 0.42) * Math.cos(k)} y={-(R + 0.42) * Math.sin(k) + 0.12} fill="#fff" textAnchor="middle">{k}</text>
            </g>
          ))}
          <text className="ex-svg-label" x={cx + 0.8 * Math.cos(angle / 2)} y={-0.8 * Math.sin(angle / 2) + 0.12} fill={color} textAnchor="middle">θ</text>
        </g>
      )}
      {lens === "lap" && (
        <g>
          <line x1={cx + R - 0.3} y1={0} x2={cx + R + 0.3} y2={0} stroke={WHITE} strokeWidth={0.1} />
          {b.lap.angle > 0.01 && <path d={arcPath(cx, 0.8, 0, b.lap.angle)} fill="none" stroke={color} strokeWidth={0.3} opacity={0.8} />}
        </g>
      )}
      {lens === "dv" && (
        <g data-testid="before">
          <circle cx={cx + R * Math.cos(before)} cy={-R * Math.sin(before)} r={0.2} fill="none" stroke="#8fb3c9" strokeWidth={0.07} />
          <text className="ex-svg-label" x={cx + (R + 0.55) * Math.cos(before)} y={-(R + 0.55) * Math.sin(before) + 0.12} fill="#8fb3c9" textAnchor="middle">之前</text>
        </g>
      )}
    </>
  );
}

function Arrows({ lens, kin, cx, index }: { lens: Lens; kin: UcmKinematics; cx: number; index: number }) {
  if (lens === "angle" || lens === "lap") return null;
  const from: [number, number] = [cx + kin.position[0], kin.position[1]];
  const to = (v: Vec2, s: number): [number, number] => [from[0] + v[0] * s, from[1] + v[1] * s];
  return (
    <>
      <Vector testId={`v-${index}`} from={from} to={to(kin.velocity, V_SCALE)} color={WHITE} label="v" />
      {lens === "a" && <Vector testId={`a-${index}`} from={from} to={to(kin.acceleration, A_SCALE)} color={PINK} dash="0.2 0.1" label="a" />}
    </>
  );
}

type Row = { key: string; label: string; unit: string; values: (number | null)[]; digits?: number; ratio?: boolean };

/** The same quantities for both bodies, with the second expressed as a multiple of the first. */
function Table({ rows }: { rows: Row[] }) {
  return (
    <table className="ex-table ex-compare">
      <caption className="ex-sr">甲乙各量與比值</caption>
      <thead><tr><th scope="col">量</th><th scope="col" style={{ borderBottom: `3px solid ${COLORS[0]}` }}>甲</th><th scope="col" style={{ borderBottom: `3px solid ${COLORS[1]}` }}>乙</th><th scope="col">乙是甲的</th></tr></thead>
      <tbody>
        {rows.map(({ key, label, unit, values: [a, b], digits, ratio = true }) => (
          <tr key={key} data-testid={`row-${key}`}>
            <th scope="row">{label}<small>{unit}</small></th>
            <td>{a === null ? "—" : fmt(a, digits)}</td><td>{b === null ? "—" : fmt(b, digits)}</td>
            <td className="ex-ratio">{!ratio || a === null || b === null || Math.abs(a) < 1e-9 ? "—" : `${fmt(b / a)} 倍`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const radiusRow = (views: View[]): Row => ({ key: "R", label: "半徑 R", unit: "m", values: views.map((v) => v.b.radius) });
const omegaRow = (views: View[]): Row => ({ key: "w", label: "角速度 ω", unit: "rad/s", values: views.map((v) => Math.abs(v.b.omega)) });
const speedRow = (views: View[]): Row => ({ key: "v", label: "速率 v", unit: "m/s", values: views.map((v) => v.kin.speed) });

function AngleLens({ views, unit, toggle }: { views: View[]; unit: "rad" | "deg"; toggle: () => void }) {
  const two = views.length > 1;
  const theta = (v: View) => (unit === "rad" ? `${fmt(v.angle)} rad` : `${fmt(deg(v.angle), 0)}°`);
  const [first] = views;
  return (
    <>
      <h2>弧長 = 半徑 × 角度</h2>
      {!two && <p className="ex-eq" data-testid="eq">s = R θ　<b>{fmt(first.b.radius * first.angle)} m = {fmt(first.b.radius)} m × {fmt(first.angle)}</b></p>}
      {views.map((v, i) => (
        <div key={i} className="ex-ruler" role="img" aria-label={`${two ? ["甲", "乙"][i] : ""}弧長拉直：${fmt(v.angle)} 個半徑長`}>
          <i style={{ width: `${(v.angle / TAU) * 100}%`, background: COLORS[i] }} />
          {[1, 2, 3, 4, 5, 6].map((k) => <u key={k} style={{ left: `${(k / TAU) * 100}%` }}>{k}</u>)}
        </div>
      ))}
      <p>把圓弧拉直，用<strong>自己的半徑</strong>當尺量。這個「幾個半徑」就是弧度。</p>
      {two && (
        <Table rows={[
          radiusRow(views),
          { key: "theta", label: "角度 θ", unit: unit === "rad" ? "rad" : "度", values: views.map((v) => (unit === "rad" ? v.angle : deg(v.angle))), digits: unit === "rad" ? 2 : 0, ratio: false },
          { key: "s", label: "現在的弧長 s", unit: "m", values: views.map((v) => v.b.radius * v.angle), ratio: false },
          { key: "path", label: "起跑後走了", unit: "m", values: views.map((v) => v.b.path), digits: 1 },
        ]} />
      )}
      <p data-testid="theta">{two ? "" : <>角度 θ = {theta(first)}　</>}<button type="button" className="ex-btn" onClick={toggle}>改用{unit === "rad" ? "角度" : "弧度"}</button></p>
      <p className="ex-muted">{two ? "兩條尺填到一樣的刻度時，走過的公尺數一樣嗎？" : "把圓拉大再看一次：同樣的角度，弧變長了，「幾個半徑」呢？"}</p>
    </>
  );
}

function LapLens({ views }: { views: View[] }) {
  const two = views.length > 1;
  const [{ b, T }] = views;
  const lapText = (v: View) => (v.b.lap.last === null ? "跑完一圈才有" : `${fmt(v.b.lap.last)} s`);
  return (
    <>
      <h2>繞一圈多久</h2>
      {two ? (
        <>
          <Table rows={[
            radiusRow(views), omegaRow(views),
            { key: "T", label: "週期 T", unit: "s", values: views.map((v) => v.T) },
            { key: "f", label: "頻率 f", unit: "Hz", values: views.map((v) => (v.T === null ? 0 : 1 / v.T)) },
            { key: "rpm", label: "每分鐘", unit: "RPM", values: views.map((v) => (v.T === null ? 0 : 60 / v.T)), digits: 1 },
            { key: "turns", label: "已轉", unit: "圈", values: views.map((v) => v.b.turned / TAU) },
          ]} />
          <p data-testid="lap">上一圈碼表　甲 {lapText(views[0])}　乙 {lapText(views[1])}</p>
        </>
      ) : (
        <dl>
          <div><dt>週期 T</dt><dd data-testid="period">{T === null ? "—" : `${fmt(T)} s`}</dd></div>
          <div><dt>頻率 f</dt><dd>{T === null ? "0 Hz" : `${fmt(1 / T)} Hz`}</dd></div>
          <div><dt>每分鐘</dt><dd>{T === null ? "0" : fmt(60 / T, 1)} RPM</dd></div>
          <div><dt>已轉</dt><dd>{fmt(b.turned / TAU)} 圈</dd></div>
          <div><dt>上一圈碼表</dt><dd data-testid="lap">{lapText(views[0])}</dd></div>
        </dl>
      )}
      <p className="ex-eq">T = 2π / ω　f = 1 / T</p>
      <p className="ex-muted">{two ? "大圓和小圓誰先繞完？換一個比較規則再看。" : "把圓拉大（保持轉速），一圈要花的時間有變嗎？"}</p>
    </>
  );
}

function SpeedLens({ views }: { views: View[] }) {
  const [{ b, kin }] = views;
  return (
    <>
      <h2>多快、往哪走</h2>
      {views.length > 1
        ? <Table rows={[radiusRow(views), omegaRow(views), speedRow(views)]} />
        : <p className="ex-eq" data-testid="eq">v = R ω　<b>{fmt(kin.speed)} m/s = {fmt(b.radius)} m × {fmt(Math.abs(b.omega))} rad/s</b></p>}
      {views.length > 1 && <p className="ex-eq">v = R ω</p>}
      <p>箭頭永遠貼著圓走（切線方向）。長度是速率，方向一直在換。</p>
    </>
  );
}

function AccelerationLens({ views }: { views: View[] }) {
  const [{ b, kin }] = views;
  return (
    <>
      <h2>速度方向一直變，所以有加速度</h2>
      {views.length > 1 ? (
        <>
          <Table rows={[radiusRow(views), omegaRow(views), speedRow(views), { key: "a", label: "加速度 a", unit: "m/s²", values: views.map((v) => v.kin.centripetal) }]} />
          <p className="ex-eq">a = R ω² = v² / R</p>
          <p>大圓的加速度比較大還是比較小？換一個比較規則再回答一次。</p>
        </>
      ) : (
        <>
          <p className="ex-eq" data-testid="eq">a = R ω²　<b>{fmt(kin.centripetal)} m/s² = {fmt(b.radius)} m × ({fmt(Math.abs(b.omega))} rad/s)²</b></p>
          <p className="ex-eq">同一個值：a = v² / R = {fmt(kin.speed)}² / {fmt(b.radius)}</p>
          <p>箭頭永遠指向圓心。把轉速變兩倍，箭頭變幾倍？</p>
        </>
      )}
    </>
  );
}

/** The advanced lens: velocity arrows brought to one origin, over the interval that ends now. */
function ChangeLens({ views, dt, setDt }: { views: View[]; dt: number; setDt: (v: number) => void }) {
  const two = views.length > 1;
  const changes = views.map((v) => compareInstants(v.setup, -dt, dt));
  const full = hodoFull(views.map((v) => v.kin.speed));
  return (
    <>
      <h2>把前後兩個速度放在一起</h2>
      <div className={two ? "ex-hodos" : undefined}>
        {changes.map((c, i) => <Hodograph key={i} change={c} full={full} speed={views[i].kin.speed} name={two ? ["甲", "乙"][i] : null} color={COLORS[i]} index={i} />)}
      </div>
      <p className="ex-muted">{two ? "灰＝之前，白＝現在，黃＝Δv。兩圖同一比例。" : "越快，箭頭越長。"}超過 4 m/s 時比例尺會縮小一半。</p>
      <Slider label="相隔多久 Δt" value={dt} min={0.05} max={3} stepBy={0.05} unit="s" onChange={setDt} />
      {two ? (
        <Table rows={[
          { key: "dv", label: "|Δv|", unit: "m/s", values: changes.map((c) => magnitude(c.dv)) },
          { key: "abar", label: "平均 |Δv/Δt|", unit: "m/s²", values: changes.map((c) => magnitude(c.averageAcceleration)) },
          { key: "a", label: "瞬時 a", unit: "m/s²", values: changes.map((c) => magnitude(c.accelerationAtT1)) },
        ]} />
      ) : (
        <dl>
          <div><dt>|Δv|</dt><dd>{fmt(magnitude(changes[0].dv))} m/s</dd></div>
          <div><dt>平均加速度 |Δv/Δt|</dt><dd data-testid="abar">{fmt(magnitude(changes[0].averageAcceleration))} m/s²</dd></div>
          <div><dt>瞬時加速度 a</dt><dd>{fmt(magnitude(changes[0].accelerationAtT1))} m/s²</dd></div>
        </dl>
      )}
      <p>把 Δt 拉小，平均值會靠近哪個數？{changes.some((c) => c.fullTurnOrMore) ? "（現在 Δt 超過一整圈，平均值已經不能代表任何一刻。）" : "Δv 指向這段時間「正中間」那一刻的圓心方向。"}</p>
      <Link className="ex-btn" href="/circular-motion">深入：兩個空間與完整推導</Link>
    </>
  );
}

function Hodograph({ change: c, full, speed, name, color, index }: { change: ReturnType<typeof compareInstants>; full: number; speed: number; name: string | null; color: string; index: number }) {
  const scale = 3.6 / full;
  const p = (v: Vec2): [number, number] => [v[0] * scale, v[1] * scale];
  const [from, to] = [p(c.v1), p(c.v2)];
  return (
    <figure className="ex-hodo-figure">
      {name && <figcaption style={{ borderBottom: `3px solid ${color}` }}>{name}</figcaption>}
      <svg className="ex-hodo" data-testid={`hodo-${index}`} viewBox="-4.2 -4.2 8.4 8.4" role="img" aria-label={`${name ?? ""}速度向量與速度變化量`}>
        <circle cx={0} cy={0} r={speed * scale} fill="none" stroke="#8fb3c9" strokeWidth={0.05} strokeDasharray="0.18 0.14" />
        <Vector from={[0, 0]} to={from} color="#8fb3c9" label={name ? undefined : "之前"} />
        <Vector from={[0, 0]} to={to} color={WHITE} label={name ? undefined : "現在"} />
        <Vector testId="dv" from={from} to={to} color="#ffd36b" />
        {!name && magnitude(c.dv) * scale > 0.5 && <text className="ex-svg-label" x={(from[0] + to[0]) * 0.68} y={-(from[1] + to[1]) * 0.68 + 0.12} fill="#ffd36b" textAnchor="middle">Δv</text>}
        <line x1={-3.9} y1={3.8} x2={-3.9 + scale} y2={3.8} stroke={WHITE} strokeWidth={0.1} />
        <text className="ex-svg-label" x={-3.9} y={3.5} fill={WHITE}>1 m/s</text>
      </svg>
    </figure>
  );
}
