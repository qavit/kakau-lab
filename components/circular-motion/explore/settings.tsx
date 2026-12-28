"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Settings } from "lucide-react";

export type OmegaView = "disc" | "slices";
const KEY = "kakau-ucm-omega-view";
const CHANGED = "kakau-ucm-settings";

const subscribe = (notify: () => void) => {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener("storage", notify); };
};
/** The choice for this session when storage is unavailable. */
let fallback: OmegaView = "disc";
const read = (): OmegaView => {
  try { return window.localStorage.getItem(KEY) === "slices" ? "slices" : "disc"; } catch { return fallback; }
};

export const useOmegaView = () => useSyncExternalStore(subscribe, read, () => "disc" as OmegaView);
function setOmegaView(view: OmegaView) {
  fallback = view;
  try { window.localStorage.setItem(KEY, view); } catch { /* private mode: keep it for this session */ }
  window.dispatchEvent(new Event(CHANGED));
}

export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const view = useOmegaView();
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
      <button type="button" className="ex-btn" aria-label="設定" aria-expanded={open} onClick={() => setOpen(!open)}><Settings size={18} aria-hidden /></button>
      {open && (
        <fieldset className="ex-settings-panel">
          <legend className="ex-sr">設定</legend>
          <p>角速度表示</p>
          {([["disc", "轉盤與箭頭"], ["slices", "每秒色帶"]] as const).map(([value, label]) => (
            <label key={value}><input type="radio" name="omega-view" checked={view === value} onChange={() => setOmegaView(value)} />{label}</label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
