"use client";

// Ported from UCM (feat/circular-motion-ucm, b48f8df + working tree of 2026-12-29):
// components/circular-motion/explore/equation.tsx — Sym, sign and ParamSlider. The UCM solver was not taken.
import type { ReactNode } from "react";
import { Lock, LockOpen } from "lucide-react";
import { useT } from "@/components/circular-motion/explore/locale";
import type { Trend } from "./operation";
import { typeset } from "./typeset";

/** A symbol in a formula: its colour is its quantity, a neutral disc says it is held, an arrow behind it says which
 *  way the current operation has moved it. None of these change its size. */
export function Sym({ q, children, held, trend, onHold, name }: { q: string; children: string; held?: boolean; trend: Trend; onHold?: () => void; name: string }) {
  const tr = useT();
  const inner = (
    <>
      {trend !== 0 && (
        <svg className="sx-trend" data-testid={`trend-${q}`} data-dir={trend > 0 ? "up" : "down"} viewBox="0 0 20 28" preserveAspectRatio="none" aria-hidden>
          <path d={trend > 0 ? "M10 1 L19 12 H13.5 V27 H6.5 V12 H1 Z" : "M10 27 L1 16 H6.5 V1 H13.5 V16 H19 Z"} />
        </svg>
      )}
      <span>{typeset(<span>{children}</span>)}</span>
    </>
  );
  const props = { className: `sx-q q-${q}`, "data-q": q, "data-held": held || undefined };
  return onHold
    ? <button type="button" {...props} aria-pressed={Boolean(held)} aria-label={`${tr("固定", "Hold ")}${name} ${children}`} onClick={onHold}>{inner}</button>
    : <span {...props}>{inner}</span>;
}

export const fmt = (x: number, digits = 2) => (Math.abs(x) < 0.5 * 10 ** -digits ? 0 : x).toFixed(digits);
/** "=" only when the rounded numbers on screen really satisfy it. */
export const sign = (shown: number, fromShown: number, digits = 2) => (Math.abs(Number(fmt(fromShown, digits)) - Number(fmt(shown, digits))) < 1e-9 ? "=" : "≈");
export const Frac = ({ top, bottom }: { top: ReactNode; bottom: ReactNode }) => <span className="sx-frac"><span>{top}</span><span>{bottom}</span></span>;

/** Limits worked out from a held quantity rarely fall on a step; the step grid must still start from zero. */
const snapTo = (x: number, step: number, round: (n: number) => number) => Number((round(x / step + (round === Math.floor ? 1e-9 : -1e-9)) * step).toFixed(4));

/** Slider with an optional hold. Held: it cannot be dragged, and its value stays while the others change. */
export function ParamSlider({ q, label, term, value, min, max, step, text, held, disabled, onHold, onChange, name }: {
  q: string; label: string; term?: ReactNode; value: number; min: number; max: number; step: number; text: string; name: string;
  held?: boolean; disabled?: boolean; onHold?: () => void; onChange: (v: number) => void;
}) {
  const tr = useT();
  return (
    <div className="sx-param" data-q={q}>
      <div className="sx-param-head">
        <span>{term ?? typeset(<span>{label}</span>)}</span>
        <b>{typeset(text)}</b>
        {onHold
          ? <button type="button" className="sx-lock" aria-pressed={Boolean(held)} aria-label={held ? tr(`已固定${name}`, `${name} is held`) : tr(`固定${name}`, `Hold ${name}`)} title={held ? tr(`${name}固定中`, `${name} is held`) : tr(`固定${name}`, `Hold ${name}`)} onClick={onHold}>{held ? <Lock size={18} aria-hidden /> : <LockOpen size={18} aria-hidden />}</button>
          : <span />}
      </div>
      <input type="range" data-param className={`q-${q}`} min={snapTo(min, step, Math.floor)} max={snapTo(max, step, Math.ceil)} step={step} value={value} disabled={held || disabled} aria-label={label} aria-valuetext={text} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}
