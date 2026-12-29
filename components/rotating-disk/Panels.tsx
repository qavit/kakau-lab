"use client";

import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { Eraser, Trash2, Undo2 } from "lucide-react";
import { useT } from "@/components/circular-motion/explore/locale";
import { Term } from "@/components/periodic/explain";
import { ParamSlider, fmt } from "@/components/spring-oscillator/ported/parts";
import { typeset } from "@/components/spring-oscillator/ported/typeset";
import { DISK, frictionCheck, kinematics, overLimit, toGround } from "@/lib/science/rotatingDisk";
import {
  ALPHA_MAX, KAPPA, MATERIALS, MAX_PUCKS, MU, OMEGA, PUCK_MASS, clearTrails, placeAt, placedRadius, removePuck, restore, setMotor, setPuck, setTarget,
  type DiskPuck, type DiskState, type Material,
} from "@/models/rotating-disk";
import { materialName, materialOf, stateName } from "./copy";
import type { Disk } from "./useDisk";

export function TargetSpeed({ disk }: { disk: Disk }) {
  const tr = useT();
  const { target } = disk.state;
  return <ParamSlider q="w" name={tr("目標轉速", "Target speed")} label={tr("目標轉速 ω*", "Target speed ω*")} term={<Term k="omega">{typeset(<span>{tr("目標轉速 ω", "Target speed ω")}</span>)}</Term>}
    value={target} min={OMEGA.min} max={OMEGA.max} step={0.05} text={`${fmt(target)} rad/s`} onChange={(w) => { disk.edit((s) => setTarget(s, w)); disk.setPlaying(true); }} />;
}
export function MotorPush({ disk }: { disk: Disk }) {
  const tr = useT();
  const { alphaMax } = disk.state;
  return <ParamSlider q="alpha" name={tr("馬達角加速度上限", "Motor acceleration limit")} label={tr("馬達角加速度上限 |α|", "Motor acceleration limit |α|")} term={<Term k="alpha">{typeset(<span>{tr("馬達加速上限 α", "Motor limit α")}</span>)}</Term>}
    value={alphaMax} min={ALPHA_MAX.min} max={ALPHA_MAX.max} step={0.1} text={`${fmt(alphaMax, 1)} rad/s²`} onChange={(v) => disk.edit((s) => setMotor(s, { alphaMax: v }))} />;
}

export function DiskReadout({ sim }: { sim: DiskState }) {
  const tr = useT();
  return (
    <dl className="sx-now" data-testid="disk-now">
      <div><dt>{tr("現在 ω（地面系）", "ω now (ground)")}</dt><dd className="q-w">{typeset(`${fmt(sim.omega)} rad/s`)}</dd></div>
      <div><dt>{tr("現在 α", "α now")}</dt><dd>{typeset(`${fmt(sim.alpha)} rad/s²`)}</dd></div>
      <div><dt>{tr("週期", "Period")}</dt><dd>{Math.abs(sim.omega) > 0.01 ? typeset(`${fmt((2 * Math.PI) / Math.abs(sim.omega))} s`) : tr("靜止", "At rest")}</dd></div>
    </dl>
  );
}

export function DiskControls({ disk }: { disk: Disk }) {
  const tr = useT();
  return (
    <fieldset className="sx-card">
      <legend>{tr("轉盤", "Disk")}</legend>
      <TargetSpeed disk={disk} />
      <div className="sx-chips">
        <button type="button" className="sx-btn" onClick={() => { disk.setPlaying(false); disk.restartWith(restore); }}><Undo2 size={18} aria-hidden />{tr("放回原位", "Put pucks back")}</button>
        <button type="button" className="sx-btn" onClick={() => disk.edit(clearTrails)}><Eraser size={18} aria-hidden />{tr("擦掉痕跡", "Clear marks")}</button>
      </div>
      <DiskReadout sim={disk.state} />
      <details>
        <summary>{tr("模型設定", "Model settings")}</summary>
        <MotorPush disk={disk} />
        <ParamSlider q="mu" name={tr("動靜摩擦比", "Kinetic/static ratio")} label="μk / μs" value={disk.state.kappa} min={KAPPA.min} max={KAPPA.max} step={0.05} text={fmt(disk.state.kappa)}
          onChange={(v) => disk.edit((s) => setMotor(s, { kappa: v }))} />
        <p className="sx-muted">{typeset(tr("μk = 0.8 μs 是示意預設值，不是普遍的物理定律。", "μk = 0.8 μs is an illustrative preset, not a physical law."))}</p>
      </details>
    </fieldset>
  );
}

/** Selected puck: what it needs and what friction can give, with the frame each number is measured in. */
export function PuckReadout({ sim, puck }: { sim: DiskState; puck: DiskPuck }) {
  const tr = useT();
  const k = kinematics(puck, sim, sim.kappa);
  const check = frictionCheck(k.r, puck.mu, sim.omega, sim.alpha);
  const over = overLimit(puck, sim);
  const state = over ? "over" : puck.state === "stuck" && check.kind === "critical" ? "critical" : puck.state;
  const force = k.friction ? Math.hypot(...k.friction) : null;
  return (
    <div data-testid="puck-readout">
      <p className="disk-state" role="status" data-state={state}>{tr(`圓片 ${puck.id}：`, `Puck ${puck.id}: `)}{stateName(state, tr)}</p>
      <dl className="sx-now">
        <div><dt>{tr("離轉軸 r", "Distance r")}</dt><dd className="q-R">{typeset(`${fmt(k.r, 3)} m`)}</dd></div>
        {puck.state === "stuck" && <>
          {over
            ? <div><dt>{tr("需要的力（盤面給不起）", "Force needed (more than friction can give)")}</dt><dd data-testid="friction-needed">{typeset(`${fmt(puck.m * check.required, 3)} N`)}</dd></div>
            : <div><dt><Term k="friction">{tr("靜摩擦力（需要）", "Static friction (needed)")}</Term></dt><dd className="q-F" data-testid="friction">{typeset(`${fmt(force ?? 0, 3)} N`)}</dd></div>}
          <div><dt><Term k="max">{tr("最大靜摩擦力 μs·mg", "Maximum μs·mg")}</Term></dt><dd className="q-F" data-testid="friction-max">{typeset(`${fmt(puck.mu * puck.m * DISK.g, 3)} N`)}</dd></div>
          <div><dt>{tr("徑向 ω²r", "Radial ω²r")}</dt><dd className="q-a">{typeset(`${fmt(check.radial)} m/s²`)}</dd></div>
          <div><dt>{tr("切向 |α|r", "Tangential |α|r")}</dt><dd className="q-a">{typeset(`${fmt(Math.abs(check.tangential))} m/s²`)}</dd></div>
          <div><dt>{tr("速率（地面系）", "Speed (ground)")}</dt><dd className="q-v">{typeset(`${fmt(Math.hypot(k.vx, k.vy))} m/s`)}</dd></div>
        </>}
        {puck.state === "slide" && <>
          <div><dt>{tr("動摩擦力", "Kinetic friction")}</dt><dd className="q-F" data-testid="friction">{typeset(`${fmt(force ?? 0, 3)} N`)}</dd></div>
          <div><dt>{tr("速率（地面系）", "Speed (ground)")}</dt><dd className="q-v">{typeset(`${fmt(Math.hypot(k.vx, k.vy))} m/s`)}</dd></div>
          <div><dt>{tr("速率（盤面系）", "Speed (disk frame)")}</dt><dd>{typeset(`${fmt(Math.hypot(k.relx, k.rely))} m/s`)}</dd></div>
        </>}
      </dl>
      {puck.state === "held" && <p className="sx-muted">{tr("在手上時沒有接觸盤面，不畫摩擦力。", "In the hand there is no contact, so no friction is drawn.")}</p>}
    </div>
  );
}

export function PuckControls({ disk, selected, onSelect, onTray }: {
  disk: Disk; selected: number | null; onSelect: (id: number | null) => void;
  onTray: { down: (m: Material, e: ReactPointerEvent) => void; move: (e: ReactPointerEvent) => void; up: (m: Material, e: ReactPointerEvent) => void; click: (m: Material) => void };
}) {
  const tr = useT();
  const sim = disk.state;
  const puck = sim.pucks.find((p) => p.id === selected) ?? null;
  const full = sim.pucks.length >= MAX_PUCKS;
  const k = puck ? kinematics(puck, sim, sim.kappa) : null;
  const phi = puck && k ? (puck.state === "stuck" ? puck.phi : Math.atan2(k.y, k.x) - sim.theta) : 0;
  const keys = (e: KeyboardEvent, p: DiskPuck) => {
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); disk.edit((s) => removePuck(s, p.id)); onSelect(null); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const now = kinematics(p, sim, sim.kappa);
    const step = e.shiftKey ? 0.05 : 0.01;
    // arrows move in disk coordinates: left/right and up/down of the unturned disk
    const [gx, gy] = toGround(d[0] * step, d[1] * step, sim.theta);
    const x = now.x + gx, y = now.y + gy;
    onSelect(p.id);
    disk.edit((s) => placeAt(s, p.id, Math.hypot(x, y), Math.atan2(y, x) - s.theta));
  };
  return (
    <fieldset className="sx-card">
      <legend>{tr("圓片", "Pucks")}</legend>
      <div className="sx-chips disk-tray" role="group" aria-label={tr("放上圓片（點一下，或拖到盤上）", "Add a puck (click, or drag onto the disk)")}>
        {(Object.keys(MATERIALS) as Material[]).map((m) => (
          <button key={m} type="button" className="sx-btn" data-material={m} disabled={full}
            onPointerDown={(e) => onTray.down(m, e)} onPointerMove={onTray.move} onPointerUp={(e) => onTray.up(m, e)} onClick={() => onTray.click(m)}>
            <i className={`disk-dot ${m}`} aria-hidden />＋{materialName(m, tr)}<small>μs {MATERIALS[m]}</small>
          </button>
        ))}
      </div>
      <div className="sx-chips" role="group" aria-label={tr("盤上的圓片：方向鍵移動，Delete 移除", "Pucks on the disk: arrows move, Delete removes")}>
        {sim.pucks.map((p) => (
          <button key={p.id} type="button" className="sx-btn" aria-pressed={p.id === selected} data-testid={`puck-${p.id}`} data-state={p.state} onClick={() => onSelect(p.id)} onKeyDown={(e) => keys(e, p)}>
            {p.id}<small>{stateName(overLimit(p, sim) ? "over" : p.state, tr).split(/（| \(/)[0]}</small>
          </button>
        ))}
        {sim.pucks.length === 0 && <span className="sx-muted">{tr("盤上沒有圓片。", "No pucks on the disk.")}</span>}
      </div>
      {puck && k && <>
        <PuckReadout sim={sim} puck={puck} />
        {/* remounted when it is switched off or on: Chromium otherwise keeps a stale zero height inside the fieldset */}
        <div className="disk-place" key={puck.state === "stuck" ? "on" : "off"}>
        <ParamSlider q="R" name={tr("半徑", "Radius")} label={tr("放置半徑 r", "Placed at radius r")} value={placedRadius(puck)} min={0} max={DISK.radius} step={0.005} text={`${fmt(placedRadius(puck), 3)} m`} disabled={puck.state !== "stuck"}
          onChange={(r) => disk.edit((s) => setPuck(s, puck.id, { r }))} />
        <ParamSlider q="theta" name={tr("盤上方位角", "Angle on the disk")} label={tr("盤上方位角 φ", "Angle on the disk φ")} value={Math.round(((phi * 180) / Math.PI % 360 + 360) % 360)} min={0} max={359} step={1}
          text={`${Math.round(((phi * 180) / Math.PI % 360 + 360) % 360)}°`} disabled={puck.state !== "stuck"} onChange={(deg) => disk.edit((s) => placeAt(s, puck.id, placedRadius(puck), (deg * Math.PI) / 180))} />
        </div>
        {(puck.state === "slide" || puck.state === "gone") && <p className="sx-muted">{tr("滑動或離盤後，位置滑桿停用，以免清掉痕跡。按「放回原位」可再調整。", "While sliding or off the disk the position sliders are off, so the mark is not erased. “Put pucks back” enables them.")}</p>}
        <ParamSlider q="mu" name={tr("靜摩擦係數", "Static friction coefficient")} label="μs" term={<Term k="mu">{materialOf(puck.mu) ? `μs（${materialName(materialOf(puck.mu)!, tr)}）` : "μs"}</Term>} value={puck.mu} min={MU.min} max={MU.max} step={0.01} text={fmt(puck.mu)}
          onChange={(mu) => disk.edit((s) => setPuck(s, puck.id, { mu }))} />
        <ParamSlider q="m" name={tr("質量", "Mass")} label={tr("質量 m", "Mass m")} value={puck.m} min={PUCK_MASS.min} max={PUCK_MASS.max} step={0.05} text={`${fmt(puck.m)} kg`}
          onChange={(m) => disk.edit((s) => setPuck(s, puck.id, { m }))} />
        <button type="button" className="sx-btn" onClick={() => { disk.edit((s) => removePuck(s, puck.id)); onSelect(null); }}><Trash2 size={18} aria-hidden />{tr("拿走這顆", "Remove this puck")}</button>
      </>}
    </fieldset>
  );
}
