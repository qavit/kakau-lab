"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Settings } from "lucide-react";
import { deg, fmt } from "./shared";
import { useT } from "./locale";

export type OmegaView = "disc" | "slices";
export type AngleUnit = "rad" | "deg";
const CHANGED = "kakau-ucm-settings";

const subscribe = (notify: () => void) => {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener("storage", notify); };
};

/** A choice kept in this browser; the first option is the default. */
function setting<T extends string>(key: string, options: readonly [T, T]) {
  /** The choice for this session when storage is unavailable. */
  let fallback: T = options[0];
  const read = (): T => {
    try { return window.localStorage.getItem(key) === options[1] ? options[1] : options[0]; } catch { return fallback; }
  };
  return {
    use: () => useSyncExternalStore(subscribe, read, () => options[0]),
    set: (value: T) => {
      fallback = value;
      try { window.localStorage.setItem(key, value); } catch { /* private mode: keep it for this session */ }
      window.dispatchEvent(new Event(CHANGED));
    },
  };
}

const omegaView = setting<OmegaView>("kakau-ucm-omega-view", ["disc", "slices"]);
const angleUnit = setting<AngleUnit>("kakau-ucm-angle-unit", ["rad", "deg"]);
export const useOmegaView = omegaView.use;
export const useAngleUnit = angleUnit.use;

/** An angular velocity held in rad/s, written in the chosen unit. */
export const rateText = (radps: number, unit: AngleUnit) => (unit === "rad" ? `${fmt(radps)} rad/s` : `${fmt(deg(radps), 1)}°/s`);

/** An angle held in radians, written in the chosen unit. */
export const angleText = (rad: number, unit: AngleUnit) => (unit === "rad" ? `${fmt(rad)} rad` : `${fmt(deg(rad), 0)}°`);

function Choice<T extends string>({ title, name, value, options, onChange }: { title: string; name: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={title}>
      <p>{title}</p>
      {options.map(([v, label]) => <label key={v}><input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} />{label}</label>)}
    </div>
  );
}

export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const tr = useT();
  const view = useOmegaView();
  const unit = useAngleUnit();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div className="ex-settings" ref={root}>
      <button type="button" className="ex-btn" aria-label={tr("設定", "Settings")} aria-expanded={open} onClick={() => setOpen(!open)}><Settings size={18} aria-hidden /></button>
      {open && (
        <fieldset className="ex-settings-panel">
          <legend className="ex-sr">{tr("設定", "Settings")}</legend>
          <Choice title={tr("角度單位", "Angle unit")} name="angle-unit" value={unit} options={[["rad", tr("弧度", "Radians")], ["deg", tr("度", "Degrees")]]} onChange={angleUnit.set} />
          <Choice title={tr("角速度表示", "Show ω as")} name="omega-view" value={view} options={[["disc", tr("角速度箭頭", "Arrow")], ["slices", tr("每秒色帶", "One-second bands")]]} onChange={omegaView.set} />
        </fieldset>
      )}
    </div>
  );
}
