"use client";

import { OctagonX } from "lucide-react";
import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import PeriodicShell, { type Mode } from "@/components/periodic/PeriodicShell";
import TimeBar from "@/components/periodic/TimeBar";
import { Note, type Glossary } from "@/components/periodic/explain";
import { useLocale, useT } from "@/components/circular-motion/explore/locale";
import { SecondaryNav, SubView, useSecondary } from "@/components/spring-oscillator/ported/secondary";
import { typeset } from "@/components/spring-oscillator/ported/typeset";
import { fmt } from "@/components/spring-oscillator/ported/parts";
import DiskStage from "@/components/rotating-disk/DiskStage";
import { CentripetalEquation, CriticalEquation, Root, type Change } from "@/components/rotating-disk/Equations";
import { DiskControls, DiskReadout, MotorPush, PuckControls, PuckReadout, TargetSpeed } from "@/components/rotating-disk/Panels";
import { AnalysisView, CompareView } from "@/components/rotating-disk/Views";
import { layerName, stateName, tabName, tabText } from "@/components/rotating-disk/copy";
import { screenToDisk, type Probe } from "@/components/rotating-disk/scene";
import { STEP_SECONDS, useDisk, type Disk } from "@/components/rotating-disk/useDisk";
import { DISK_MODEL_VERSION, kinematics, overLimit } from "@/lib/science/rotatingDisk";
import type { Locale } from "@/lib/i18n";
import { DEFAULT_SETUP, MATERIALS, RATES, placePuck, restart, setPuck, setTarget, setupOf, placedRadius, timeOf, type DiskSetup, type Material } from "@/models/rotating-disk";
import { LAYERS, TABS, decodeDiskShare, encodeDiskShare, type Frame, type Layer, type Tab } from "@/models/rotating-disk-serialization";

const REFERENCES = [
  ["MIT OpenCourseWare, 8.01SC Classical Mechanics, Chapter 9: Circular Motion Dynamics", "https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/mit8_01scs22_chapter9.pdf"],
  ["Agha, Gupta & Joseph, Particle sliding on a turntable in the presence of frictional forces, arXiv:2008.09658", "https://arxiv.org/abs/2008.09658"],
] as const;

const GLOSSARY: Glossary = {
  "zh-TW": {
    omega: { name: "角速度", symbol: "ω", unit: "rad/s", plain: "單位時間轉過的角度。由上往下看，逆時針為正。" },
    alpha: { name: "角加速度", symbol: "α", unit: "rad/s²", plain: "角速度的時間變化率。馬達加速或煞車時不為零。" },
    friction: { name: "靜摩擦力", symbol: "f", unit: "N", plain: "盤面給圓片的水平力。圓片相對盤面靜止時，它的大小與方向恰好等於跟著盤運動所需要的量。" },
    max: { name: "最大靜摩擦力", symbol: "μs·mg", unit: "N", plain: "靜摩擦力能提供的上限。實際的靜摩擦力通常小於它。" },
    mu: { name: "靜摩擦係數", symbol: "μs", plain: "由接觸面材質決定。這裡的三種材質是示意值。" },
  },
  en: {
    omega: { name: "Angular velocity", symbol: "ω", unit: "rad/s", plain: "Angle turned per unit time. Counter-clockwise seen from above is positive." },
    alpha: { name: "Angular acceleration", symbol: "α", unit: "rad/s²", plain: "Rate of change of the angular velocity; non-zero while the motor speeds up or brakes." },
    friction: { name: "Static friction", symbol: "f", unit: "N", plain: "The horizontal force the disk gives the puck. While the puck rests on the disk it is exactly what riding with the disk requires." },
    max: { name: "Maximum static friction", symbol: "μs·mg", unit: "N", plain: "The most static friction can give. The actual force is usually smaller." },
    mu: { name: "Coefficient of static friction", symbol: "μs", plain: "Set by the two surfaces. The three materials here are illustrative values." },
  },
};

const EXPLORE_LAYERS: Layer[] = ["friction", "trail"];
const CONCEPT: Record<Tab, { setup: DiskSetup; layers: Layer[] }> = {
  speed: { setup: { ...DEFAULT_SETUP, omega: 2, pucks: [{ mu: 1, m: 0.2, r: 0.15, phi: 0 }, { mu: 1, m: 0.2, r: 0.4, phi: 0 }] }, layers: ["velocity"] },
  centripetal: { setup: { ...DEFAULT_SETUP, omega: 3, pucks: [{ mu: 1, m: 0.2, r: 0.3, phi: 0 }] }, layers: ["velocity", "acceleration"] },
  friction: { setup: { ...DEFAULT_SETUP, omega: 2, pucks: [{ mu: 0.4, m: 0.2, r: 0.3, phi: 0 }] }, layers: ["friction", "ring", "trail"] },
  tangential: { setup: { ...DEFAULT_SETUP, omega: 0, alphaMax: 4, pucks: [{ mu: 0.4, m: 0.2, r: 0.4, phi: 0 }] }, layers: ["friction", "ring", "trail"] },
  frames: { setup: { ...DEFAULT_SETUP, omega: 5, pucks: [{ mu: 0.4, m: 0.2, r: 0.2, phi: 0 }] }, layers: ["trail", "path", "relative"] },
};

export default function RotatingDiskLab({ locale = "zh-TW", share }: { locale?: Locale; share?: string | string[] }) {
  const shared = useMemo(() => (typeof share === "string" ? decodeDiskShare(share) : null), [share]);
  const explore = useDisk(shared?.setup ?? DEFAULT_SETUP, !shared);
  const [mode, setMode] = useState<Mode>(shared?.mode ?? "explore");
  const [tab, setTab] = useState<Tab>(shared?.tab ?? "speed");
  const [layers, setLayers] = useState<Layer[]>(shared?.layers ?? EXPLORE_LAYERS);
  const [frame, setFrame] = useState<Frame>(shared?.frame ?? "ground");
  // The concept bench stays still until it is shown, and starts afresh each time.
  const concept = useDisk(CONCEPT[tab].setup, false);
  const [selected, setSelected] = useState<number | null>(1);
  const [generation, setGeneration] = useState(0);
  const disk = mode === "explore" ? explore : concept;

  return (
    <PeriodicShell
      locale={locale}
      path="/rotating-disk"
      className="disk-lab"
      title={locale === "en" ? "Rotating Disk" : "旋轉圓盤"}
      mode={mode}
      onMode={(next) => { disk.setPlaying(false); setMode(next); setSelected(1); if (next === "concepts") concept.load(CONCEPT[tab].setup, true); }}
      encode={() => encodeDiskShare({ setup: setupOf(explore.state), layers, mode, tab, frame })}
      badShare={share !== undefined && !shared}
      onReset={() => {
        explore.load(DEFAULT_SETUP, false); concept.load(CONCEPT.speed.setup, false);
        setTab("speed"); setLayers(EXPLORE_LAYERS); setFrame("ground"); setSelected(1); setGeneration(generation + 1);
      }}
      glossary={GLOSSARY}
      theory={{
        paragraphs: locale === "en" ? [
          "Model: point pucks on a rigid horizontal turntable of radius 0.50 m, g = 9.80665 m/s². A motor sets ω(t) with a bounded angular acceleration; pucks do not act back on the disk.",
          "The puck stays at rest on the disk while m·r·√(ω⁴+α²) ≤ μs·mg. Sliding: kinetic friction μk·mg opposite to the velocity relative to the disk surface; it may come to rest on the disk again only when that velocity reaches zero. μk = 0.8 μs is an illustrative preset, not a law.",
          "Limits: no rolling or tipping, no collisions between pucks, no air drag; a puck whose centre passes the rim is no longer simulated. Fictitious forces are not drawn. Arrows are drawn no longer than 0.35 m. Within about 1% of the critical speed, outcomes are sensitive to tiny differences.",
        ] : [
          "模型：半徑 0.50 m 的剛性水平轉盤上的質點圓片，g = 9.80665 m/s²。馬達以有限的角加速度決定 ω(t)；圓片不反作用於盤。",
          "相對盤面靜止的條件 m·r·√(ω⁴+α²) ≤ μs·mg。滑動時受動摩擦力 μk·mg，方向與相對盤面的速度相反；只有相對速度歸零時才可能重新相對盤面靜止。μk = 0.8 μs 是示意預設值，不是定律。",
          "限制：不含滾動與傾倒、圓片碰撞、空氣阻力；中心超出盤緣後不再模擬。不畫虛構力。箭頭長度最長畫到 0.35 m。目標轉速在臨界值約 1% 內時，結果對微小差異很敏感。",
        ],
        version: DISK_MODEL_VERSION,
        references: REFERENCES,
      }}
    >
      <Bench key={generation} disk={disk} mode={mode} tab={tab} setTab={(t) => { setTab(t); concept.load(CONCEPT[t].setup, true); setSelected(1); if (t !== "frames") setFrame("ground"); }}
        layers={layers} setLayers={setLayers} frame={frame} setFrame={setFrame} selected={selected} setSelected={setSelected} />
    </PeriodicShell>
  );
}

function Bench({ disk, mode, tab, setTab, layers, setLayers, frame, setFrame, selected, setSelected }: {
  disk: Disk; mode: Mode; tab: Tab; setTab: (t: Tab) => void; layers: Layer[]; setLayers: (l: Layer[]) => void;
  frame: Frame; setFrame: (f: Frame) => void; selected: number | null; setSelected: (id: number | null) => void;
}) {
  const tr = useT();
  const locale = useLocale();
  const { panel, open, close } = useSecondary();
  const probe = useMemo<Probe>(() => ({ camera: null, disk: null }), []);
  const stage = useRef<HTMLDivElement>(null);
  const tray = useRef<{ x: number; y: number; dragged: boolean } | null>(null);
  const placed = useRef(0);
  const [flick, setFlick] = useState("");
  const sim = disk.state;
  const concepts = mode === "concepts";
  const shownLayers = concepts ? CONCEPT[tab].layers : layers;
  const puck = sim.pucks.find((p) => p.id === selected) ?? (concepts ? sim.pucks[0] ?? null : null);

  const add = (material: Material, r: number, phi: number) => {
    setSelected(sim.nextId);
    disk.edit((s) => placePuck(s, MATERIALS[material], r, phi));
  };
  const onTray = {
    down: (_: Material, e: ReactPointerEvent) => { tray.current = { x: e.clientX, y: e.clientY, dragged: false }; e.currentTarget.setPointerCapture(e.pointerId); },
    move: (e: ReactPointerEvent) => { const t = tray.current; if (t && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) t.dragged = true; },
    up: (m: Material, e: ReactPointerEvent) => {
      if (!tray.current?.dragged || !stage.current) return;
      const at = screenToDisk(probe, stage.current, e.clientX, e.clientY, sim.theta, frame);
      if (at && Math.hypot(...at) <= 0.5) add(m, Math.hypot(...at), Math.atan2(at[1], at[0]) - sim.theta);
    },
    click: (m: Material) => {
      const dragged = tray.current?.dragged;
      tray.current = null;
      if (dragged) return;
      const n = placed.current++;
      add(m, [0.12, 0.22, 0.32, 0.42][n % 4], 0.8 + n * 1.1);
    },
  };

  const time = (
    <TimeBar playing={disk.playing} onPlay={disk.setPlaying} t={timeOf(sim)} onStep={(d) => (d > 0 ? disk.stepForward() : disk.stepBack())} stepSize={`${STEP_SECONDS} s`} canStepBack
      onRestart={() => { disk.setPlaying(false); disk.restartWith(restart); }} rate={disk.rate} rates={RATES} onRate={disk.setRate} />
  );
  const centripetal = puck && (
    <CentripetalEquation w={Math.abs(sim.target)} r={placedRadius(puck)} lockR={puck.state !== "stuck"} onChange={(c: Change) => {
      if (c.w !== undefined) { disk.edit((s) => setTarget(s, (s.target < 0 ? -1 : 1) * c.w!)); disk.setPlaying(true); }
      if (c.r !== undefined) disk.edit((s) => setPuck(s, puck.id, { r: c.r }));
    }} />
  );
  const critical = puck && <CriticalEquation r={placedRadius(puck)} mu={puck.mu} lockR={puck.state !== "stuck"} onChange={(c: Change) => disk.edit((s) => setPuck(s, puck.id, c))} />;

  if (panel) {
    return (
      <SubView panel={panel} subject={tr("旋轉圓盤", "Rotating disk")} close={close} time={time}
        state={typeset(`ω = ${fmt(sim.omega)} rad/s、α = ${fmt(sim.alpha)} rad/s²`)}
        controls={<><TargetSpeed disk={disk} /><MotorPush disk={disk} /></>}>
        {panel === "compare" ? <CompareView state={sim} /> : <AnalysisView state={sim} />}
      </SubView>
    );
  }

  return (
    <>
      {concepts && (
        <div className="sx-seg sx-concepts" role="group" aria-label={tr("物理量", "Quantity")}>
          {TABS.map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{tabName(t, tr)}</button>)}
        </div>
      )}
      <div className="sx-grid">
        <div className="sx-main">
          <div className="sx-seg disk-frames" role="group" aria-label={tr("觀看的參考系", "Viewing frame")}>
            <button type="button" aria-pressed={frame === "ground"} onClick={() => setFrame("ground")}>{tr("固定視角（地面慣性系）", "Fixed view (ground, inertial)")}</button>
            <button type="button" aria-pressed={frame === "disk"} onClick={() => setFrame("disk")}>{tr("隨盤旋轉（旋轉參考系）", "Riding the disk (rotating)")}</button>
          </div>
          <DiskStage key={locale} id="rotating-disk" disk={disk} layers={shownLayers} frame={frame} selected={puck?.id ?? null} onSelect={setSelected} probe={probe} rootRef={stage} bar={time}
            onFlick={(w) => setFlick(tr(`撥盤：目標轉速 ${fmt(w)} rad/s`, `Flick: target speed ${fmt(w)} rad/s`))}
            onBrake={() => setFlick(tr("煞停：目標轉速 0 rad/s", "Brake: target speed 0 rad/s"))} />
          <p className="sx-sr" role="status" data-testid="flick">{flick}</p>
          {time}
          {!concepts && (
            <fieldset className="disk-layers">
              <legend className="sx-sr">{tr("圖層", "Layers")}</legend>
              {LAYERS.map((l) => (
                <label key={l} data-q={l === "friction" ? "F" : l === "velocity" ? "v" : l === "acceleration" ? "a" : undefined}>
                  <input type="checkbox" checked={layers.includes(l)} onChange={() => setLayers(layers.includes(l) ? layers.filter((x) => x !== l) : [...layers, l])} />
                  <i className={`disk-key ${l}`} aria-hidden />{layerName(l, tr)}
                </label>
              ))}
            </fieldset>
          )}
          {frame === "disk" && <p className="sx-muted" data-testid="frame-note">{tr("旋轉參考系：不畫虛構力（離心力、科氏力）。標為「地面」的速度與加速度是地面慣性系的量。", "Rotating frame: fictitious forces (centrifugal, Coriolis) are not drawn. Velocity and acceleration marked “ground” are measured in the inertial ground frame.")}</p>}
          <div className="sx-chips">
            <button type="button" className="sx-btn" onClick={() => disk.edit((s) => setTarget(s, 0))}><OctagonX size={18} aria-hidden />{tr("停轉", "Stop disk")}</button>
          </div>
          <p className="sx-muted">{tr("撥一下盤面讓它轉；按住盤面不動半秒再放開是煞停（鍵盤：按「停轉」）。拖圓片可以搬動或拿出盤外。", "Flick the disk to spin it; hold it still for half a second and let go to brake (keyboard: “Stop disk”). Drag pucks to move them or take them off.")}</p>
        </div>
        <aside className="sx-side">
          <SecondaryNav panels={["compare", "analysis"]} open={open} />
          {!concepts && <>
            <DiskControls disk={disk} />
            <PuckControls disk={disk} selected={selected} onSelect={setSelected} onTray={onTray} />
            {puck && <details className="sx-card" open><summary>{tr("互動方程式", "Interactive equations")}</summary>{centripetal}{critical}</details>}
          </>}
          {concepts && (
            <div className="sx-card disk-concept" data-testid={`concept-${tab}`}>
              <h2>{tabName(tab, tr)}</h2>
              <Note>{typeset(<span>{tabText(tab, tr)[0]}</span>)}</Note>
              {tab === "speed" && <>
                <TargetSpeed disk={disk} />
                <dl className="sx-now">{sim.pucks.map((p) => {
                  const k = kinematics(p, sim, sim.kappa);
                  const riding = p.state === "stuck" && !overLimit(p, sim);
                  return <div key={p.id} data-testid={`speed-${p.id}`}>
                    <dt>{riding ? tr(`圓片 ${p.id}：v = ωr（r = ${fmt(k.r)} m）`, `Puck ${p.id}: v = ωr (r = ${fmt(k.r)} m)`)
                      : p.state === "slide" ? tr(`圓片 ${p.id}：滑動中的實際速率（不是 ωr）`, `Puck ${p.id}: actual speed while sliding (not ωr)`)
                        : p.state === "gone" ? tr(`圓片 ${p.id}：已滑出盤面`, `Puck ${p.id}: left the disk`)
                          : tr(`圓片 ${p.id}：`, `Puck ${p.id}: `) + stateName(overLimit(p, sim) ? "over" : p.state, tr)}</dt>
                    <dd className="q-v">{p.state === "stuck" || p.state === "slide" ? typeset(`${fmt(Math.hypot(k.vx, k.vy))} m/s`) : "—"}</dd>
                  </div>;
                })}</dl>
              </>}
              {tab === "centripetal" && centripetal}
              {tab === "friction" && puck && <><TargetSpeed disk={disk} /><PuckReadout sim={sim} puck={puck} />{critical}</>}
              {tab === "tangential" && puck && <>
                <TargetSpeed disk={disk} /><MotorPush disk={disk} /><PuckReadout sim={sim} puck={puck} />
                <p className="sx-formula-main disk-formula">{typeset(<><span>f</span><i>=</i><span>m</span><span>r</span><Root><span>ω</span><sup>4</sup><i>+</i><span>α</span><sup>2</sup></Root></>)}</p>
              </>}
              {tab === "frames" && <><TargetSpeed disk={disk} />{puck && <PuckReadout sim={sim} puck={puck} />}</>}
              <DiskReadout sim={sim} />
              <p className="sx-muted">{typeset(tr("按「放回原位」可以重來一次。", "“Put pucks back” starts this again."))}</p>
              <button type="button" className="sx-btn" onClick={() => disk.load(CONCEPT[tab].setup, true)}>{tr("放回原位", "Put pucks back")}</button>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
