"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { LayoutGrid, Pause, Play, RotateCcw } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import type { Vec2 } from "@/lib/science/circularMotion";
import { typeset } from "./typeset";
import { EXPLORE_LIMITS, moveTo, resetBody, step, type Body } from "@/models/circular-motion-explore";
import { useAngleUnit } from "./settings";
import { Q } from "./visual";
import { useT } from "./locale";

export const TAU = 2 * Math.PI;
export const fmt = (x: number, digits = 2) => (Math.abs(x) < 0.5 * 10 ** -digits ? 0 : x).toFixed(digits);
export const deg = (rad: number) => (rad * 180) / Math.PI;
/** Position angle folded into [0, 2π). */
export const fold = (theta: number) => ((theta % TAU) + TAU) % TAU;
/** Fixed arrow scales (stage units per m/s and per m/s²): lengths of one quantity stay comparable across changes. */
export const V_SCALE = 0.4;
/** At the ω limit a centripetal arrow just reaches the centre and never passes it. */
export const A_SCALE = 0.16;

/** Bodies plus the animation clock. Starts playing unless the reader asked for reduced motion. */
const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (notify: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

export function useBodies(initial: () => Body[]) {
  const [bodies, setBodies] = useState(initial);
  const [choice, setPlaying] = useState<boolean | null>(null);
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia(REDUCED).matches, () => true);
  const playing = choice ?? !reduced;
  const heldRef = useRef<number | null>(null);
  const [rate, setRate] = useState(1);
  useEffect(() => {
    if (!playing) return;
    let last: number | null = null;
    let id = requestAnimationFrame(function tick(now) {
      const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      setBodies((list) => list.map((b, i) => (heldRef.current === i ? b : step(b, dt * rate))));
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, rate]);
  const reset = () => setBodies((list) => list.map(resetBody));
  /** Advance every body by the same simulated time. */
  const stepOnce = () => { setPlaying(false); setBodies((list) => list.map((b) => step(b, 0.1))); };
  return { bodies, setBodies, playing, setPlaying, heldRef, reset, rate, setRate, stepOnce };
}

export function Transport({ playing, setPlaying, reset, resetLabel }: { playing: boolean; setPlaying: (next: boolean) => void; reset: () => void; resetLabel?: string }) {
  const tr = useT();
  return (
    <div className="ex-transport ex-timectl">
      <button type="button" className="ex-btn ex-play" onClick={() => setPlaying(!playing)}>{playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}{playing ? tr("暫停", "Pause") : tr("播放", "Play")}</button>
      <button type="button" className="ex-btn" onClick={reset}><RotateCcw size={18} aria-hidden />{resetLabel ?? tr("重新起跑", "Restart")}</button>
    </div>
  );
}

/** World point (y up) under a pointer, from the SVG's own transform. */
function worldPoint(svg: SVGSVGElement, e: PointerEvent): [number, number] {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
  return [p.x, -p.y];
}

const VECTOR_Q: Record<string, string> = { [Q.velocity]: "v", [Q.acceleration]: "a", [Q.dv]: "dv" };

export function Vector({ from, to, color, dash, label, testId }: { from: Vec2; to: Vec2; color: string; dash?: string; label?: string; testId?: string }) {
  const [x1, y1, x2, y2] = [from[0], -from[1], to[0], -to[1]];
  const length = Math.hypot(x2 - x1, y2 - y1);
  if (length < 0.05) return null;
  const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
  const h = Math.min(0.38, length * 0.6);
  const [bx, by] = [x2 - ux * h, y2 - uy * h];
  return (
    <g data-testid={testId} data-q={VECTOR_Q[color]}>
      <line x1={x1} y1={y1} x2={bx} y2={by} stroke={color} strokeWidth={0.11} strokeDasharray={dash} />
      <polygon points={`${x2},${y2} ${bx - uy * h * 0.45},${by + ux * h * 0.45} ${bx + uy * h * 0.45},${by - ux * h * 0.45}`} fill={color} />
      {label && typeset(<text className="ex-svg-label" x={x2 + ux * 0.3} y={y2 + uy * 0.3 + 0.12} fill={color} textAnchor="middle">{label}</text>, true)}
    </g>
  );
}

/** Counter-clockwise arc from angle `a` through `sweep` radians (< 2π), as an SVG path in world coordinates. */
/** Trigonometry differs in the last digit between the server and the browser, which would break hydration. */
export const snap = (x: number) => Math.round(x * 1e4) / 1e4;

export function arcPath(cx: number, r: number, a: number, sweep: number) {
  const s = Math.min(sweep, TAU - 1e-4);
  const p = (t: number) => `${snap(cx + r * Math.cos(t))} ${snap(-r * Math.sin(t))}`;
  return `M ${p(a)} A ${r} ${r} 0 ${s > Math.PI ? 1 : 0} 0 ${p(a + s)}`;
}

/**
 * One circle: the ring is dragged to change the radius, the body to change where it is, and a flick of the body to
 * change how fast it turns. Both also work from the keyboard.
 */
type Handle = "body" | "ring";
/** Gesture help shown beside the thing being pointed at; `learned` is called once the gesture has been made. */
export interface Coach { explain: boolean; show: Record<Handle, boolean>; learned: (kind: Handle) => void; bounds: [number, number] }

function Bubble({ x, y, text, bounds }: { x: number; y: number; text: string; bounds: [number, number] }) {
  /* CJK glyphs are about twice as wide as Latin ones. */
  const width = [...text].reduce((sum, c) => sum + (c.charCodeAt(0) > 0x2e80 ? 0.32 : 0.18), 0) + 0.4;
  const left = Math.max(bounds[0], Math.min(bounds[1] - width, x - width / 2));
  const top = y - 1.15 < -3.7 ? y + 0.6 : y - 1.15;
  return (
    <g pointerEvents="none" data-testid="coach">
      <rect x={snap(left)} y={snap(top)} width={snap(width)} height={0.56} rx={0.28} fill="#e8f1f6" />
      <text x={snap(left + width / 2)} y={snap(top + 0.39)} textAnchor="middle" fontSize={0.32} fontWeight={700} fill="#081c2c">{text}</text>
    </g>
  );
}

export function Orbit({ svg, index, body, cx, color, shape = "circle", name, heldRef, onBody, onRadius, onOmega, children, over, coach, radiusHeld }: { radiusHeld?: boolean;
  coach?: Coach;
  svg: React.RefObject<SVGSVGElement | null>; index: number; body: Body; cx: number; color: string; shape?: "circle" | "square"; name: string;
  heldRef: React.RefObject<number | null>; onBody: (next: (b: Body) => Body) => void; onRadius: (r: number) => void; onOmega: (w: number) => void; children?: ReactNode;
  /** Drawn above the body (vectors), without catching the pointer. */
  over?: ReactNode;
}) {
  const drag = useRef<{ kind: "body" | "ring"; samples: { t: number; theta: number }[]; travel: number; theta: number } | null>(null);
  const [pointed, setPointed] = useState<{ kind: Handle; keyboard: boolean } | null>(null);
  const tr = useT();
  const R = body.radius;
  const [x, y] = [cx + R * Math.cos(body.theta), -R * Math.sin(body.theta)];
  const start = (kind: "body" | "ring", e: PointerEvent) => {
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { kind, samples: [], travel: 0, theta: body.theta };
    setPointed({ kind, keyboard: false });
    if (kind === "body") heldRef.current = index;
    move(e);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || !svg.current) return;
    const [wx, wy] = worldPoint(svg.current, e);
    if (d.kind === "ring") {
      const next = Math.round(Math.hypot(wx - cx, wy) * 20) / 20;
      if (Math.abs(next - R) > 0.2) coach?.learned("ring");
      return onRadius(next);
    }
    const phi = Math.atan2(wy, wx - cx);
    const delta = phi - d.theta - TAU * Math.round((phi - d.theta) / TAU);
    d.theta += delta;
    d.travel += Math.abs(delta);
    if (d.travel > 0.3) coach?.learned("body");
    d.samples = [...d.samples.filter((s) => e.timeStamp - s.t < 90), { t: e.timeStamp, theta: d.theta }];
    onBody((b) => moveTo(b, phi));
  };
  const end = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (e.pointerType !== "mouse") setPointed(null);
    if (!d || d.kind !== "body") return;
    heldRef.current = null;
    // A flick sets a new angular velocity; a tap, or placing the body and holding still, keeps the old one.
    const last = d.samples[d.samples.length - 1];
    if (d.travel < 0.3 || !last || e.timeStamp - last.t > 120) return;
    const [first] = d.samples.filter((s) => last.t - s.t < 90);
    if (!first || last.t - first.t < 8) return;
    const w = (last.theta - first.theta) / ((last.t - first.t) / 1000);
    if (Math.abs(w) > 0.4) onOmega(Math.round(w * 10) / 10);
  };
  const handlers = { onPointerMove: move, onPointerUp: end, onPointerCancel: end };
  const pointing = (kind: Handle) => ({
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse") setPointed({ kind, keyboard: false }); },
    onPointerLeave: () => { if (!drag.current) setPointed(null); },
  });
  const focusing = (kind: Handle) => ({
    onFocus: (e: React.FocusEvent) => { if (e.currentTarget.matches(":focus-visible")) setPointed({ kind, keyboard: true }); },
    onBlur: () => setPointed(null),
  });
  const bodyKey = (e: KeyboardEvent) => {
    const turn = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
    const spin = { ArrowUp: 0.25, ArrowDown: -0.25 }[e.key];
    if (turn !== undefined) onBody((b) => moveTo(b, b.theta + (turn * Math.PI) / 36));
    else if (spin !== undefined) onOmega(Math.round((body.omega + spin) * 4) / 4);
    else return;
    e.preventDefault();
  };
  const ringKey = (e: KeyboardEvent) => {
    const d = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    onRadius(Math.round((R + d) * 10) / 10);
  };
  const h = Math.PI * 1.25;
  // The radius handle only appears when the orbit is pointed at or focused; Explanation Mode keeps it on show.
  const handle = pointed?.kind === "ring" || coach?.explain === true;
  const [hx, hy] = [cx + R * Math.cos(h), -R * Math.sin(h)];
  return (
    <g>
      <circle cx={cx} cy={0} r={0.07} fill="#8fb3c9" />
      <circle cx={cx} cy={0} r={R} fill="none" stroke="#8fb3c9" strokeWidth={0.05} strokeDasharray="0.18 0.14" />
      <circle cx={cx} cy={0} r={R} fill="none" stroke="transparent" strokeWidth={0.7} className="ex-grab" onPointerDown={(e) => start("ring", e)} {...handlers} {...pointing("ring")} />
      {children}
      <g className="ex-grab ex-focusable" tabIndex={0} role="slider" aria-label={tr(`${name}的半徑`, `Radius of ${name}`)} aria-valuemin={EXPLORE_LIMITS.radius.min} aria-valuemax={EXPLORE_LIMITS.radius.max} aria-valuenow={R} aria-valuetext={tr(`${fmt(R)} 公尺`, `${fmt(R)} metres`)} onKeyDown={(e) => { if (/^Arrow/.test(e.key)) setPointed({ kind: "ring", keyboard: true }); ringKey(e); }} onPointerDown={(e) => start("ring", e)} {...handlers} {...pointing("ring")} {...focusing("ring")} data-testid={`ring-${index}`}>
        <circle cx={hx} cy={hy} r={0.55} fill="transparent" />
        <rect data-testid={`handle-${index}`} opacity={handle ? 1 : 0} x={hx - 0.17} y={hy - 0.17} width={0.34} height={0.34} fill="#081c2c" stroke={color} strokeWidth={0.08} transform={`rotate(45 ${hx} ${hy})`} />
      </g>
      <g className="ex-grab ex-focusable" tabIndex={0} role="slider" aria-label={tr(`${name}的位置（左右鍵移動，上下鍵改轉速）`, `Position of ${name} (left/right moves it, up/down changes ω)`)} aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(deg(fold(body.theta)))} aria-valuetext={tr(`${Math.round(deg(fold(body.theta)))} 度，角速度 ${fmt(body.omega)} 弧度每秒`, `${Math.round(deg(fold(body.theta)))} degrees, angular velocity ${fmt(body.omega)} radians per second`)} onKeyDown={bodyKey} onPointerDown={(e) => start("body", e)} {...handlers} {...pointing("body")} {...focusing("body")} data-testid={`body-${index}`}>
        <circle cx={x} cy={y} r={0.8} fill="transparent" />
        {shape === "square"
          ? <rect x={x - 0.2} y={y - 0.2} width={0.4} height={0.4} fill={color} stroke="#081c2c" strokeWidth={0.07} />
          : <circle cx={x} cy={y} r={0.22} fill={color} stroke="#fff" strokeWidth={0.07} />}
      </g>
      <g pointerEvents="none">{over}</g>
      {coach && pointed && (coach.show[pointed.kind] || (pointed.kind === "ring" && radiusHeld)) && (pointed.kind === "body"
        ? <Bubble x={x} y={y} bounds={coach.bounds} text={pointed.keyboard ? tr("←→ 移動　↑↓ 角速度", "←→ move   ↑↓ ω") : tr("拖曳移動　快撥改角速度", "Drag to move, flick to spin")} />
        : <Bubble x={hx} y={hy} bounds={coach.bounds} text={radiusHeld ? tr("半徑已固定", "Radius is held") : pointed.keyboard ? tr("↑↓ 改半徑", "↑↓ radius") : tr("拖曳改半徑", "Drag to resize")} />)}
    </g>
  );
}

export function Slider({ label, time, value, min, max, stepBy, unit, shown, onChange }: { shown?: string; time?: boolean; label: string; value: number; min: number; max: number; stepBy: number; unit: string; onChange: (v: number) => void }) {
  // Angles are held in radians; only what is written follows the chosen unit.
  const degrees = useAngleUnit() === "deg" && (unit === "rad" || unit === "rad/s");
  const text = shown ?? (degrees ? `${fmt(deg(value), 0)}${unit === "rad" ? "°" : "°/s"}` : `${fmt(value)} ${unit}`);
  return (
    <label className={time ? "ex-slider ex-timectl" : "ex-slider"}>
      <span>{typeset(<span>{label}</span>)}<b>{typeset(text)}</b></span>
      <input type="range" data-param min={min} max={max} step={stepBy} value={value} aria-label={label} aria-valuetext={text} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Shell({ title, other, nav, brand, children }: { title: string; other?: { href: string; label: string }; nav?: ReactNode; brand?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const tr = useT();
  useEffect(() => { ref.current?.setAttribute("data-interactive", "true"); }, []);
  return (
    <main ref={ref} className="lab-shell lab-c2 ex" lang={tr("zh-Hant", "en")}>
      <header className="ex-head">
        <div className="ex-brand">{brand}<h1>{title}</h1></div>
        {nav ?? (
          <nav aria-label="原型切換">
            <Link className="ex-btn" href="/circular-motion/explore"><LayoutGrid size={18} aria-hidden />總覽</Link>
            {other && <Link className="ex-btn" href={other.href}>{other.label}</Link>}
            <ThemeToggle />
          </nav>
        )}
      </header>
      {children}
    </main>
  );
}
