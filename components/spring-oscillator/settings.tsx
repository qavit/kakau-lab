"use client";

// Ported from UCM (feat/circular-motion-ucm): components/circular-motion/explore/settings.tsx, angle unit only.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Settings } from "lucide-react";
import { useT } from "@/components/circular-motion/explore/locale";

export type AngleUnit = "rad" | "deg";
const CHANGED = "kakau-spring-settings";
const KEY = "kakau-spring-angle-unit";
let fallback: AngleUnit = "rad";

const subscribe = (notify: () => void) => {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener("storage", notify); };
};
const read = (): AngleUnit => {
  try { return window.localStorage.getItem(KEY) === "deg" ? "deg" : "rad"; } catch { return fallback; }
};
const write = (value: AngleUnit) => {
  fallback = value;
  try { window.localStorage.setItem(KEY, value); } catch { /* private mode: keep it for this session */ }
  window.dispatchEvent(new Event(CHANGED));
};
export const useAngleUnit = () => useSyncExternalStore(subscribe, read, (): AngleUnit => "rad");
export const angleText = (rad: number, unit: AngleUnit) => (unit === "rad" ? `${rad.toFixed(2)} rad` : `${Math.round((rad * 180) / Math.PI)}°`);

export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const tr = useT();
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
    <div className="sx-settings" ref={root}>
      <button type="button" className="sx-btn" aria-label={tr("設定", "Settings")} aria-expanded={open} onClick={() => setOpen(!open)}><Settings size={18} aria-hidden /></button>
      {open && (
        <fieldset className="sx-settings-panel">
          <legend>{tr("相位的角度單位", "Phase angle unit")}</legend>
          {([["rad", tr("弧度", "Radians")], ["deg", tr("度", "Degrees")]] as const).map(([v, label]) => (
            <label key={v}><input type="radio" name="angle-unit" checked={unit === v} onChange={() => write(v)} />{label}</label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
