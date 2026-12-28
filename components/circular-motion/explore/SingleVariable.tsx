"use client";

import { useEffect, useState } from "react";
import { ucmKinematics } from "@/lib/science/circularMotion";
import { A_SCALE, Slider, TAU, V_SCALE, Vector, arcPath, fmt, fold } from "./shared";
import type { Words } from "./words";

type Quantity = "R" | "theta" | "s" | "omega" | "v" | "T" | "f" | "a";
type Key = "R" | "theta" | "s" | "omega" | "v" | "T" | "f" | "a";
const ORDER: Quantity[] = ["R", "theta", "s", "omega", "v", "T", "f", "a"];
const SYMBOL: Record<Key, string> = { R: "R", theta: "Δθ", s: "s", omega: "ω", v: "v", T: "T", f: "f", a: "a" };
const UNIT: Record<Key, string> = { R: "m", theta: "rad", s: "m", omega: "rad/s", v: "m/s", T: "s", f: "Hz", a: "m/s²" };
const DEFINITION: Record<Quantity, { eq: string; term: string; plain: string }> = {
  R: { eq: "R", term: "圓心到質點的距離。", plain: "球離中心有多遠。" },
  theta: { eq: "Δθ = s / R", term: "半徑掃過的角。以弧度表示時，等於弧長除以半徑。", plain: "半徑掃過多大的角：走過的弧裝得下幾個半徑。" },
  s: { eq: "s = R Δθ", term: "質點沿圓周走過的路徑長。", plain: "球沿著圓走了多長。" },
  omega: { eq: "ω = Δθ / Δt", term: "單位時間內的角位移。", plain: "每一秒轉過多少角。" },
  v: { eq: "v = Δs / Δt", term: "單位時間內走過的弧長；方向沿切線。", plain: "每一秒沿著圓走多長。" },
  T: { eq: "T = 2π / ω", term: "完成一週運動所需的時間。", plain: "繞一圈要幾秒。" },
  f: { eq: "f = N / Δt = 1 / T", term: "單位時間內完成的週數。", plain: "每一秒繞幾圈。" },
  a: { eq: "a = v² / R = R ω²", term: "速度的時間變化率；等速圓周運動中指向圓心。", plain: "速度方向改變得有多快。" },
};

/** ω range used here, so that every slider below maps onto the same motions. */
const W = { min: 0.5, max: 2.5 };
const BASE = { R: 2, omega: 1 };
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
/** How long the measurement runs after each change. */
const windowOf = (q: Quantity, omega: number) => (q === "T" ? TAU / omega : q === "f" ? 10 : q === "theta" || q === "s" ? 0 : 1);

const values = (R: number, omega: number, angle: number): Record<Key, number> => ({
  R, theta: angle, s: R * angle, omega, v: R * omega, T: TAU / omega, f: omega / TAU, a: R * omega * omega,
});

/** Change one quantity, hold one, and watch what the rest do. */
export default function SingleVariable({ words, register }: { words: Words; register: "term" | "plain" }) {
  const [q, setQ] = useState<Quantity>("omega");
  const [R, setR] = useState(BASE.R);
  const [omega, setOmega] = useState(BASE.omega);
  const [angle, setAngle] = useState(1);
  const [keep, setKeep] = useState<"omega" | "v">("omega");
  const [run, setRun] = useState({ id: 0, t: 0 });
  const duration = windowOf(q, omega);
  const geometric = q === "theta" || q === "s";

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start: number | null = null;
    let frame = requestAnimationFrame(function tick(now) {
      start ??= now;
      const t = reduced ? duration : Math.min(duration, (now - start) / 1000);
      setRun((r) => ({ ...r, t }));
      if (t < duration) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [run.id, duration]);
  const replay = () => setRun((r) => ({ id: r.id + 1, t: 0 }));
  const restart = (next: { q?: Quantity; keep?: "omega" | "v" }) => {
    setR(BASE.R); setOmega(BASE.omega); setAngle(1);
    if (next.q) setQ(next.q);
    if (next.keep) setKeep(next.keep);
    replay();
  };

  const baseline = values(BASE.R, BASE.omega, 1);
  const now = values(R, omega, angle);
  const t = Math.min(run.t, duration);
  const swept = geometric ? angle : omega * t;
  const position = fold(swept);
  const full = geometric ? angle >= TAU - 1e-6 : swept >= TAU - 1e-6;
  const kin = ucmKinematics({ radius: R, omega, theta0: swept }, 0);

  /** The one control of the current quantity: its slider writes back to R, ω or the angle. */
  const change = (x: number) => {
    if (q === "R") { setR(x); if (keep === "v") setOmega(clamp(baseline.v / x, W.min, W.max)); }
    else if (q === "theta") setAngle(x);
    else if (q === "s") setAngle(x / R);
    else if (q === "omega") setOmega(x);
    else if (q === "v") setOmega(x / R);
    else if (q === "T") setOmega(clamp(TAU / x, W.min, W.max));
    else if (q === "f") setOmega(clamp(TAU * x, W.min, W.max));
    else setOmega(clamp(Math.sqrt(x / R), W.min, W.max));
    replay();
  };
  const range: Record<Quantity, [number, number, number]> = {
    R: [1, 3, 0.1], theta: [0.1, 6.2, 0.1], s: [0.2, 6.2 * R, 0.2], omega: [W.min, W.max, 0.1],
    v: [W.min * R, W.max * R, 0.1], T: [2.6, 12.5, 0.1], f: [0.08, 0.39, 0.01], a: [W.min ** 2 * R, W.max ** 2 * R, 0.1],
  };

  const held: Key[] = q === "R" ? [keep] : ["R"];
  const shown: Key[] = geometric ? ["R", "theta", "s"] : ["R", "omega", "v", "T", "f", "a"];
  const role = (k: Key) => (k === q ? "set" : held.includes(k) ? "held" : "follow");
  const digits = (k: Key) => (k === "f" ? 3 : 2);

  const measurement: Record<Quantity, string> = {
    R: `半徑 ${fmt(R)} m；經過 ${fmt(t)} s 走過 ${fmt(R * omega * t)} m`,
    theta: `弧長 ${fmt(R * angle)} m ÷ 半徑 ${fmt(R)} m = ${fmt(angle)} rad`,
    s: `半徑 ${fmt(R)} m × ${fmt(angle)} rad = ${fmt(R * angle)} m`,
    omega: `經過 ${fmt(t)} s，角位移 ${fmt(omega * t)} rad`,
    v: `經過 ${fmt(t)} s，弧長 ${fmt(R * omega * t)} m`,
    T: t < duration ? `碼表 ${fmt(t)} s，完成 ${fmt((omega * t) / TAU)} 週` : `完成一週，碼表停在 ${fmt(duration)} s`,
    f: `${fmt(t, 1)} s 內完成 ${fmt((omega * t) / TAU)} 週`,
    a: `經過 ${fmt(t)} s，速度方向轉了 ${fmt(omega * t)} rad`,
  };
  const d = DEFINITION[q];

  return (
    <div className="ex-grid">
      <div className="ex-main">
        <div className="ex-seg ex-quantities" role="group" aria-label="要改哪一個量">
          {ORDER.map((k) => <button key={k} type="button" aria-pressed={q === k} onClick={() => restart({ q: k })}>{words[k]} {SYMBOL[k]}</button>)}
        </div>
        <div className="ex-stage ex-square ex-single">
          <svg viewBox="-4.6 -4.6 9.2 9.2" role="img" aria-label={measurement[q]}>
            <circle cx={0} cy={0} r={R} fill="none" stroke="#8fb3c9" strokeWidth={0.05} strokeDasharray="0.18 0.14" />
            {full ? <circle cx={0} cy={0} r={R} fill="#ffd36b33" />
              : position > 0.01 && <path d={`${arcPath(0, R, 0, position)} L 0 0 Z`} fill="#ffd36b33" />}
            {full ? <circle cx={0} cy={0} r={R} fill="none" stroke="#ffd36b" strokeWidth={0.16} />
              : position > 0.01 && <path d={arcPath(0, R, 0, position)} fill="none" stroke="#ffd36b" strokeWidth={0.16} />}
            <line x1={0} y1={0} x2={R} y2={0} stroke="#e8f1f6" strokeWidth={0.04} strokeDasharray="0.1 0.08" />
            <line x1={0} y1={0} x2={kin.position[0]} y2={-kin.position[1]} stroke="#e8f1f6" strokeWidth={0.06} />
            <text className="ex-svg-label" x={kin.position[0] / 2} y={-kin.position[1] / 2 - 0.15} fill="#e8f1f6" textAnchor="middle">R</text>
            <circle cx={kin.position[0]} cy={-kin.position[1]} r={0.22} fill="#ffd36b" stroke="#fff" strokeWidth={0.07} />
            {(q === "v" || q === "a") && <Vector from={kin.position as [number, number]} to={[kin.position[0] + kin.velocity[0] * V_SCALE, kin.position[1] + kin.velocity[1] * V_SCALE]} color="#e8f1f6" label="v" />}
            {q === "a" && <Vector from={kin.position as [number, number]} to={[kin.position[0] + kin.acceleration[0] * A_SCALE, kin.position[1] + kin.acceleration[1] * A_SCALE]} color="#ff8fb1" dash="0.2 0.1" label="a" />}
          </svg>
        </div>
        <p className="ex-measure" data-testid="measure">{measurement[q]}</p>
        <section className="ex-card" aria-label={words.roles.set}>
          <Slider label={`改變${words[q]}`} value={now[q]} min={range[q][0]} max={range[q][1]} stepBy={range[q][2]} unit={UNIT[q]} onChange={change} />
          {q === "R" && (
            <div className="ex-seg" role="group" aria-label={words.roles.held}>
              <button type="button" aria-pressed={keep === "omega"} onClick={() => restart({ keep: "omega" })}>固定 {words.omega} ω</button>
              <button type="button" aria-pressed={keep === "v"} onClick={() => restart({ keep: "v" })}>固定 {words.v} v</button>
            </div>
          )}
        </section>
        {!geometric && <button type="button" className="ex-btn ex-again" onClick={replay}>再量一次</button>}
      </div>

      <aside className="ex-side">
        <section className="ex-card ex-readout">
          <h2>{words[q]} {SYMBOL[q]}</h2>
          <p className="ex-def" data-testid="definition">{d[register]}</p>
          <p className="ex-eq"><b>{d.eq}</b></p>
        </section>
        <table className="ex-table">
          <caption className="ex-sr">哪些量改變、哪些固定</caption>
          <thead><tr><th scope="col">量</th><th scope="col">起始</th><th scope="col">現在</th><th scope="col">倍數</th></tr></thead>
          <tbody>
            {shown.map((k) => (
              <tr key={k} data-testid={`var-${k}`} data-role={role(k)}>
                <th scope="row">{words[k]} {SYMBOL[k]}<small>{words.roles[role(k)]}・{UNIT[k]}</small></th>
                <td>{fmt(baseline[k], digits(k))}</td>
                <td>{fmt(now[k], digits(k))}</td>
                <td className="ex-ratio">{fmt(now[k] / baseline[k])}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="ex-btn" onClick={() => restart({})}>回到起始值</button>
      </aside>
    </div>
  );
}
