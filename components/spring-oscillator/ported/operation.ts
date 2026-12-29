"use client";

// Ported from UCM (feat/circular-motion-ucm, b48f8df + working tree of 2026-12-29):
// components/circular-motion/explore/operation.ts. Keep behaviour in step; see docs/audits.
import { useEffect, useState, useSyncExternalStore } from "react";

/* One "operation" is a hand on a parameter: a slider or a handle in a figure held down, or arrow keys pressed. It is
 * what the increase/decrease arrows compare against. Time passing, a lock or a unit change are not operations. */
const PARAM = "[data-param], .sx-grab, .sx-focusable";
const KEYS = /^(Arrow|Page|Home|End)/;
const IDLE = { seq: 0, active: false };
let op = IDLE;
let timer = 0;
const listeners = new Set<() => void>();
const publish = (next: typeof op) => { op = next; listeners.forEach((l) => l()); };

function begin(fresh: boolean) {
  window.clearTimeout(timer);
  if (fresh || !op.active) publish({ seq: op.seq + 1, active: true });
}
function end(linger: number) {
  window.clearTimeout(timer);
  if (op.active) timer = window.setTimeout(() => publish({ ...op, active: false }), linger);
}

/** Mount once: watches the whole page for operations. */
export function useOperationListeners() {
  useEffect(() => {
    let held = false;
    const hits = (e: Event) => (e.target as Element | null)?.closest?.(PARAM);
    const down = (e: Event) => { if (hits(e)) { held = true; begin(true); } };
    const up = () => { if (held) { held = false; end(600); } };
    const key = (e: KeyboardEvent) => { if (KEYS.test(e.key) && hits(e)) { begin(false); end(900); } };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
      document.removeEventListener("keydown", key, true);
    };
  }, []);
}

export type Trend = 1 | -1 | 0;
const same = (a: Record<string, number>, b: Record<string, number>) => Object.keys(a).every((k) => Object.is(a[k], b[k]));

/** For each value, whether the current operation has raised or lowered it from where the operation started. */
export function useTrend<K extends string>(values: Record<K, number>): Record<K, Trend> {
  const now = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => op, () => IDLE);
  const [seen, setSeen] = useState({ seq: now.seq, base: values, last: values });
  if (seen.seq !== now.seq || !same(seen.last, values)) setSeen({ seq: now.seq, base: seen.seq !== now.seq ? seen.last : seen.base, last: values });
  const out = {} as Record<K, Trend>;
  for (const k of Object.keys(values) as K[]) {
    const d = values[k] - seen.base[k];
    out[k] = !now.active || !(Math.abs(d) > 1e-9) ? 0 : d > 0 ? 1 : -1;
  }
  return out;
}
