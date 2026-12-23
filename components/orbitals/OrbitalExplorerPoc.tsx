"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import { BOHR_RADIUS_PM } from "@/lib/science/hydrogen";
import { sliceOrbital } from "@/lib/science/orbitals/slice";
import {
  CONTAINMENTS, FIXED_HALF_SIZE, ORBITALS, POINT_COUNTS, deriveOrbital, initialOrbitalState, selectOrbital, type OrbitalState,
} from "@/models/orbitals";
import type { OrbitalRequest } from "./compute";
import { SIGN_COLORS } from "./palette";
import RadialPlot from "./RadialPlot";
import { setupOrbitalScene, type OrbitalScene } from "./scene";
import SliceView from "./SliceView";
import { useOrbitalResult } from "./useOrbitalResult";
import styles from "./OrbitalExplorerPoc.module.css";

const SLICE_PIXELS = 240;

const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** 1.43×10⁻⁵ */
function scientific(value: number) {
  const [mantissa, exponent] = value.toExponential(2).split("e");
  const digits = [...String(Math.abs(Number(exponent)))].map((digit) => SUPERSCRIPTS[Number(digit)]).join("");
  return `${mantissa}×10${Number(exponent) < 0 ? "⁻" : ""}${digits}`;
}
const errorText = (error: number) => (error < 1e-4 ? "< 0.01" : (error * 100).toFixed(2));

function Choices<T extends string | number | boolean>({ label, value, options, onChange }: {
  label: string; value: T; options: ReadonlyArray<readonly [T, ReactNode]>; onChange: (value: T) => void;
}) {
  return (
    <div className={styles.choices} role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        {options.map(([option, text]) => (
          <button key={String(option)} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

export default function OrbitalExplorerPoc() {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<OrbitalScene | null>(null);
  const [state, setState] = useState<OrbitalState>(initialOrbitalState);
  const patch = (change: Partial<OrbitalState>) => setState((current) => ({ ...current, ...change }));

  const { orbitalId, view, containment, points, seed, plane, quantity, scale, size, cutaway } = state;
  const derived = useMemo(() => deriveOrbital(orbitalId), [orbitalId]);
  const { orbital } = derived;
  const halfSize = size === "fixed" ? FIXED_HALF_SIZE : derived.autoHalfSize;
  const { n, l, component } = orbital;
  const request: OrbitalRequest = view === "cloud"
    ? { kind: "cloud", orbital: { n, l, component }, count: points, seed }
    : { kind: "surface", orbital: { n, l, component }, probability: containment };
  const { answer, pending } = useOrbitalResult(request);
  // While a new result is pending nothing old is shown, so no view can contradict the readouts.
  const result = pending ? null : answer?.result ?? null;
  const slice = useMemo(() => sliceOrbital(orbital, plane, halfSize, SLICE_PIXELS), [orbital, plane, halfSize]);

  useEffect(() => {
    if (!hostRef.current) return;
    const scene = setupOrbitalScene(hostRef.current);
    sceneRef.current = scene;
    return () => {
      sceneRef.current = null;
      scene.dispose();
    };
  }, []);
  useEffect(() => sceneRef.current?.setFrame({ halfSize, plane, cutaway }), [halfSize, plane, cutaway]);
  useEffect(() => sceneRef.current?.setResult(result), [result]);

  const name = `${orbital.symbol}${orbital.subscript}`;
  const surface = result?.kind === "surface" ? result : null;
  const signs = l === 0 && derived.radialNodes.length === 0 ? "ψ 處處同號" : "橘：ψ > 0，藍：ψ < 0";
  const status = pending
    ? "計算中…"
    : result?.kind === "cloud"
      ? `${(result.positions.length / 3).toLocaleString("en-US")} 個獨立抽樣點，種子 ${seed}`
      : surface
        ? `|ψ|² ≥ ${scientific(surface.level.density)} a₀⁻³ 的區域含 ${containment * 100}% 機率（數值積分誤差估計 ${errorText(surface.level.probabilityError)} 個百分點）`
        : "";

  return (
    <main className={`lab-shell lab-c2 ${styles.shell}`} data-result={pending ? "pending" : answer?.source} data-ms={answer?.result.ms.toFixed(1)}>
      <header className="topbar">
        <div>
          <Link href="/" className="lab-brand" aria-label="Kakau Lab 模型目錄"><KakauLabMark /></Link>
          <h1>原子軌域探索器</h1>
        </div>
        <div className="header-actions">
          <button type="button" onClick={() => { setState(initialOrbitalState()); sceneRef.current?.resetCamera(); }}><RotateCcw size={14} aria-hidden /> 重設</button>
          <ThemeToggle />
        </div>
      </header>
      <p className={styles.notice}>技術 PoC，僅供開發環境使用。科學內容尚未經教師審查。</p>

      <nav className={styles.orbitals} aria-label="選擇軌域">
        {ORBITALS.map((entry) => (
          <button key={entry.id} type="button" aria-pressed={entry.id === orbitalId} data-orbital={entry.id} onClick={() => setState((current) => selectOrbital(current, entry.id))}>
            {entry.symbol}{entry.subscript && <sub>{entry.subscript}</sub>}
          </button>
        ))}
      </nav>

      <div className={styles.grid}>
        <section className={styles.panel} aria-labelledby="orbital-3d">
          <h2 id="orbital-3d">{view === "cloud" ? "機率點雲" : `包含 ${containment * 100}% 機率的等值面`}</h2>
          <div className={styles.canvas}>
            <div className="canvas-host" ref={hostRef} role="img" aria-label={`${name} 的三維${view === "cloud" ? "機率點雲" : "等值面"}，可拖曳旋轉、滾輪縮放。角節面：${orbital.angularNodes}。${signs}。`} />
            <p className={styles.legend}>
              <span><i style={{ background: SIGN_COLORS.positive }} />ψ &gt; 0</span>
              <span><i style={{ background: SIGN_COLORS.negative }} />ψ &lt; 0</span>
            </p>
          </div>
          <p className={styles.status} role="status">{status}</p>
          <div className={styles.controls}>
            <Choices label="顯示" value={view} options={[["cloud", "點雲"], ["surface", "等值面"]]} onChange={(value) => patch({ view: value })} />
            {view === "cloud"
              ? <Choices label="點數" value={points} options={POINT_COUNTS.map((count) => [count, count.toLocaleString("en-US")] as const)} onChange={(value) => patch({ points: value })} />
              : <Choices label="包含機率" value={containment} options={CONTAINMENTS.map((value) => [value, `${value * 100}%`] as const)} onChange={(value) => patch({ containment: value })} />}
            <Choices label="剖開" value={cutaway} options={[[false, "完整"], [true, "沿截面剖開"]]} onChange={(value) => patch({ cutaway: value })} />
            <Choices label="尺度" value={size} options={[["auto", "依軌域"], ["fixed", `固定 ±${FIXED_HALF_SIZE} a₀`]]} onChange={(value) => patch({ size: value })} />
            {view === "cloud" && <button type="button" onClick={() => patch({ seed: seed + 1 })}>重新抽樣</button>}
          </div>
        </section>

        <section className={styles.panel} aria-labelledby="orbital-2d">
          <h2 id="orbital-2d">{plane} 截面：{quantity === "density" ? "機率密度 |ψ|²" : "波函數 ψ"}</h2>
          <SliceView slice={slice} quantity={quantity} scale={scale} contour={surface?.level.density} name={name} />
          <div className={styles.controls}>
            <Choices label="平面" value={plane} options={[["xy", "xy"], ["xz", "xz"], ["yz", "yz"]]} onChange={(value) => patch({ plane: value })} />
            <Choices label="數值" value={quantity} options={[["density", "|ψ|²"], ["psi", "ψ"]]} onChange={(value) => patch({ quantity: value })} />
            <Choices label="色階" value={scale} options={[["linear", "線性"], ["log", "對數"]]} onChange={(value) => patch({ scale: value })} />
          </div>
        </section>

        <section className={styles.panel} aria-labelledby="orbital-radial">
          <h2 id="orbital-radial">徑向機率分布 P(r) = r²R²</h2>
          <RadialPlot derived={derived} name={name} halfSize={halfSize} positions={result?.kind === "cloud" ? result.positions : undefined} />
          <p className={styles.note}>
            曲線由波函數計算{view === "cloud" ? "，長條是 3D 點雲的實際距離統計" : ""}；虛線是徑向節面，圓點是最大值。P(r) 是「每單位距離」的機率，和「每單位體積」的 |ψ|² 不同。
          </p>
        </section>

        <section className={styles.panel} aria-labelledby="orbital-data">
          <h2 id="orbital-data">{orbital.symbol}{orbital.subscript && <sub>{orbital.subscript}</sub>} 的資料</h2>
          <dl className={styles.data}>
            <div><dt>主量子數 n</dt><dd>{n}</dd></div>
            <div><dt>角量子數 ℓ</dt><dd>{l}</dd></div>
            <div><dt>磁量子數 mℓ</dt><dd>{orbital.magnetic}</dd></div>
            <div><dt>能量（氫原子）</dt><dd>{derived.energyEv.toFixed(3).replace("-", "−")} eV，只由 n 決定</dd></div>
            <div><dt>徑向節面</dt><dd>{derived.radialNodes.length ? derived.radialNodes.map((r) => `${r.toFixed(2)} a₀（${(r * BOHR_RADIUS_PM).toFixed(0)} pm）`).join("、") : "無"}</dd></div>
            <div><dt>角節面</dt><dd>{orbital.angularNodes}</dd></div>
            <div><dt>P(r) 最大處</dt><dd>{derived.mostProbableRadius.toFixed(2)} a₀</dd></div>
            <div><dt>平均距離 ⟨r⟩</dt><dd>{derived.meanRadius} a₀</dd></div>
          </dl>
          <p className={styles.note}>
            正負號是波函數 ψ 的相對符號，不是電荷；整個 ψ 同乘 −1 仍是同一個狀態。機率密度 |ψ|² 沒有正負，兩色區域的機率用同一個標準比較。
            模型：非相對論、單電子、原子核視為無限重的點電荷；a₀ = {BOHR_RADIUS_PM.toFixed(1)} pm。
          </p>
        </section>
      </div>
    </main>
  );
}
