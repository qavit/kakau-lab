"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { BookOpen, Maximize2, Minimize2, Pause, Play, RotateCcw, SlidersHorizontal, Trash2 } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import { LabLayerDrawer, LayerGroup, LayerToggle } from "@/components/layers/LabLayerDrawer";
import { useAppBarClearance } from "@/components/layers/useAppBarClearance";
import { BOHR_RADIUS_PM } from "@/lib/science/hydrogen";
import { radialHistogram } from "@/lib/science/orbitals/histogram";
import { sliceOrbital } from "@/lib/science/orbitals/slice";
import {
  BATCHES, CONTAINMENTS, FIXED_HALF_SIZE, MAX_SAMPLES, RATES, addSamples, deriveOrbital, initialOrbitalState, reseed, slicePlaneOf, type OrbitalState,
} from "@/models/orbitals";
import { orbitalRequest } from "./compute";
import OrbitalNotes from "./OrbitalNotes";
import OrbitalSelector, { OrbitalName } from "./OrbitalSelector";
import { PROBABILITY_COLOR, SIGN_COLORS } from "./palette";
import RadialPlot from "./RadialPlot";
import { tickStep } from "./scale";
import { setupOrbitalScene, type CameraView, type OrbitalScene } from "./scene";
import SliceView from "./SliceView";
import { useAccumulation } from "./useAccumulation";
import { useOrbitalResult } from "./useOrbitalResult";
import styles from "./OrbitalLab.module.css";

const SLICE_PIXELS = 240;
const HISTOGRAM_BINS = 40;
const CAMERA_VIEWS: ReadonlyArray<readonly [CameraView, string]> = [["iso", "等角"], ["xy", "xy"], ["xz", "xz"], ["yz", "yz"]];
const NUDGES: Record<string, readonly [number, number, number]> = {
  ArrowLeft: [-Math.PI / 18, 0, 1], ArrowRight: [Math.PI / 18, 0, 1], ArrowUp: [0, -Math.PI / 18, 1], ArrowDown: [0, Math.PI / 18, 1],
  "+": [0, 0, 1.2], "=": [0, 0, 1.2], "-": [0, 0, 1 / 1.2],
};

const count = (value: number) => value.toLocaleString("en-US");
const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** 1.43×10⁻⁵ */
function scientific(value: number) {
  const [mantissa, exponent] = value.toExponential(2).split("e");
  const digits = [...String(Math.abs(Number(exponent)))].map((digit) => SUPERSCRIPTS[Number(digit)]).join("");
  return `${mantissa}×10${Number(exponent) < 0 ? "⁻" : ""}${digits}`;
}
const errorText = (error: number) => (error < 1e-4 ? "< 0.01" : (error * 100).toFixed(2));

function Choices<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: ReadonlyArray<readonly [T, ReactNode]>; onChange: (value: T) => void;
}) {
  return (
    <div className={styles.choices} role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        {options.map(([option, text]) => (
          <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

export default function OrbitalLab() {
  const shellRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<OrbitalScene | null>(null);
  const advancedRef = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<OrbitalState>(initialOrbitalState);
  const [playing, setPlaying] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [notes, setNotes] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const patch = (change: Partial<OrbitalState>) => setState((current) => ({ ...current, ...change }));
  useAppBarClearance(shellRef, barRef);

  const { orbitalId, view, signed, containment, total, seed, rate, theory, scale, size, cutaway } = state;
  const derived = useMemo(() => deriveOrbital(orbitalId), [orbitalId]);
  const { orbital } = derived;
  const plane = slicePlaneOf(state);
  const halfSize = size === "fixed" ? FIXED_HALF_SIZE : derived.autoHalfSize;
  const { answer, pending } = useOrbitalResult(orbitalRequest(state));
  // While a new result is pending nothing old is shown, so no view can contradict the readouts.
  const result = pending ? null : answer?.result ?? null;
  const cloud = result?.kind === "cloud" ? result : null;
  const surface = result?.kind === "surface" ? result : null;
  const slice = useMemo(() => sliceOrbital(orbital, plane, halfSize, SLICE_PIXELS), [orbital, plane, halfSize]);
  const histogram = useMemo(
    () => (cloud && total > 0 ? radialHistogram(cloud.radii, total, halfSize, HISTOGRAM_BINS, derived.table) : null),
    [cloud, total, halfSize, derived],
  );

  const full = total >= MAX_SAMPLES;
  const running = playing && view === "cloud" && !pending && !full;
  useAccumulation(running, rate, useCallback((added: number) => setState((current) => addSamples(current, added)), []));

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
  useEffect(() => sceneRef.current?.setSigned(signed), [signed]);
  useEffect(() => sceneRef.current?.setSampleCount(total), [total]);
  useEffect(() => sceneRef.current?.setResult(result), [result]);

  /* Enlarging works without the Fullscreen API (iPhone has none); where it exists, the browser's own
   * chrome disappears too. Escape leaves both. */
  const enlarge = (next: boolean) => {
    setEnlarged(next);
    if (next) shellRef.current?.requestFullscreen?.()?.catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen();
  };
  useEffect(() => {
    if (!enlarged) return;
    const onFullscreen = () => { if (!document.fullscreenElement) setEnlarged(false); };
    const onKey = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape" && !document.fullscreenElement) setEnlarged(false); };
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("keydown", onKey);
    };
  }, [enlarged]);

  const onCanvasKey = (event: KeyboardEvent) => {
    const nudge = NUDGES[event.key];
    if (!nudge || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    sceneRef.current?.nudge(...nudge);
  };

  const name = `${orbital.symbol}${orbital.subscript}`;
  const oneSign = orbital.l === 0 && derived.radialNodes.length === 0;
  const status = pending
    ? "計算中…"
    : surface
      ? `在這個表面內找到電子的機率是 ${containment * 100}%，在外面是 ${Math.round((1 - containment) * 100)}%。`
      : `${count(total)} 次獨立的位置取樣${full ? "，已達上限" : ""}`;
  const radialNodeText = derived.radialNodes.length ? derived.radialNodes.map((r) => `${r.toFixed(2)} a₀`).join("、") : "無";

  return (
    <main ref={shellRef} className={`lab-shell lab-c2 ${styles.lab}`} data-enlarged={enlarged || undefined}
      data-result={pending ? "pending" : answer?.source} data-ms={answer?.result.ms.toFixed(1)}>
      <header ref={barRef} className="topbar">
        <div>
          <Link href="/" className="lab-brand" aria-label="Kakau Lab 模型目錄"><KakauLabMark /></Link>
          <h1>原子軌域探索器</h1>
        </div>
        <div className="header-actions">
          <button type="button" onClick={() => setNotes(true)}><BookOpen size={16} aria-hidden /> 怎麼看</button>
          <button ref={advancedRef} type="button" aria-expanded={drawer} aria-controls="orbital-advanced" onClick={() => setDrawer((open) => !open)}><SlidersHorizontal size={16} aria-hidden /> 進階</button>
          <button type="button" onClick={() => { setState(initialOrbitalState()); setPlaying(false); sceneRef.current?.resetCamera(); }}><RotateCcw size={16} aria-hidden /> 重設</button>
          <ThemeToggle />
        </div>
      </header>

      <div className={styles.grid}>
        <div className={styles.side}>
          <OrbitalSelector orbitalId={orbitalId} onSelect={(id) => patch({ orbitalId: id })} />
          <dl className={styles.facts} aria-label={`${name} 的特徵`}>
            <div><dt>角節面</dt><dd>{orbital.angularNodes}</dd></div>
            <div><dt>徑向節面</dt><dd>{derived.radialNodes.length ? `r = ${radialNodeText}` : "無"}</dd></div>
            <div><dt>最常量到的距離</dt><dd>{derived.mostProbableRadius.toFixed(2)} a₀</dd></div>
          </dl>
        </div>

        <section className={`${styles.panel} ${styles.space}`} aria-labelledby="orbital-3d">
          <div className={styles.panelHead}>
            <h2 id="orbital-3d"><OrbitalName {...orbital} /> {view === "cloud" ? "機率點雲" : `${containment * 100}% 等值面`}</h2>
            <button type="button" aria-pressed={enlarged} onClick={() => enlarge(!enlarged)}>
              {enlarged ? <Minimize2 size={16} aria-hidden /> : <Maximize2 size={16} aria-hidden />} {enlarged ? "結束放大" : "放大"}
            </button>
          </div>
          <div className={styles.controls}>
            <Choices label="顯示" value={view} options={[["cloud", "點雲"], ["surface", "等值面"]]} onChange={(value) => { setPlaying(false); patch({ view: value }); }} />
            <Choices label="尺度" value={size} options={[["auto", "適合軌域"], ["fixed", `固定 ±${FIXED_HALF_SIZE} a₀`]]} onChange={(value) => patch({ size: value })} />
            <label className={styles.toggle}><input type="checkbox" checked={signed} onChange={() => patch({ signed: !signed })} />波函數符號</label>
          </div>
          <div className={styles.canvas}>
            <div className="canvas-host" ref={hostRef} role="application" tabIndex={0} onKeyDown={onCanvasKey}
              aria-label={`${name} 的三維${view === "cloud" ? "機率點雲" : "等值面"}。角節面：${orbital.angularNodes}。拖曳或用方向鍵旋轉，滾輪或加減鍵縮放。`} />
            <p className={styles.legend}>
              {signed ? (
                <>
                  <span><i style={{ background: SIGN_COLORS.positive }} />ψ &gt; 0</span>
                  {!oneSign && <span><i style={{ background: SIGN_COLORS.negative }} />ψ &lt; 0</span>}
                  <span>不是電荷，也不是機率的正負</span>
                </>
              ) : <span><i style={{ background: PROBABILITY_COLOR }} />{view === "cloud" ? "一點＝一次量測；越密，機率越大" : "密度相同的面，不是外殼"}</span>}
            </p>
            <p className={styles.gauge}>刻度 {tickStep(halfSize)} a₀</p>
          </div>
          <div className={styles.controls}>
            <div className={styles.choices} role="group" aria-label="視角">
              <span>視角</span>
              <div>
                {CAMERA_VIEWS.map(([id, text]) => <button key={id} type="button" onClick={() => sceneRef.current?.setView(id)}>{text}</button>)}
                <button type="button" onClick={() => sceneRef.current?.resetCamera()}>重設視角</button>
              </div>
            </div>
            {view === "surface" && <Choices label="包含機率" value={containment} options={CONTAINMENTS.map((value) => [value, `${value * 100}%`] as const)} onChange={(value) => patch({ containment: value })} />}
          </div>
          {view === "cloud" && (
            <div className={`${styles.controls} ${styles.experiment}`} role="group" aria-label="取樣實驗">
              <div className={styles.choices} role="group" aria-label="加取樣">
                <span>加取樣</span>
                <div>{BATCHES.map((batch) => <button key={batch} type="button" disabled={full} onClick={() => setState((current) => addSamples(current, batch))}>+{count(batch)}</button>)}</div>
              </div>
              <Choices label="連續速率（次／秒）" value={rate} options={RATES.map((value) => [value, count(value)] as const)} onChange={(value) => patch({ rate: value })} />
              <div className={styles.transport}>
                <button type="button" className={styles.primary} disabled={full} onClick={() => setPlaying(!running)}>
                  {running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />} {running ? "暫停" : "連續取樣"}
                </button>
                <button type="button" onClick={() => { setPlaying(false); patch({ total: 0 }); }}><Trash2 size={16} aria-hidden /> 清空</button>
              </div>
            </div>
          )}
          {/* Silent while counting up, so a screen reader is not flooded. */}
          <p className={styles.status} role="status" aria-live={running ? "off" : "polite"} data-total={total}>{status}</p>
        </section>

        <div className={styles.plots}>
          <section className={styles.panel} aria-labelledby="orbital-radial">
            <div className={styles.panelHead}>
              <h2 id="orbital-radial">離原子核多遠？</h2>
              <label className={styles.toggle}><input type="checkbox" checked={theory} onChange={() => patch({ theory: !theory })} />理論曲線</label>
            </div>
            <RadialPlot derived={derived} name={name} halfSize={halfSize} theory={theory} histogram={histogram} />
            <p className={styles.note}>
              {histogram?.distance != null
                ? `長條是目前 ${count(total)} 次取樣的統計，與理論相差 ${(histogram.distance * 100).toFixed(1)}%${histogram.outside ? `；另有 ${count(histogram.outside)} 次在圖外` : ""}。`
                : view === "cloud" ? "還沒有取樣。" : "曲線由波函數計算；切到點雲可和取樣結果比對。"}
            </p>
          </section>

          <section className={styles.panel} aria-labelledby="orbital-2d">
            <h2 id="orbital-2d">{plane} 截面：{signed ? "波函數 ψ" : "機率密度 |ψ|²"}</h2>
            <SliceView slice={slice} quantity={signed ? "psi" : "density"} scale={scale} contour={surface?.level.density} name={name} />
            <Choices label="截面" value={state.plane} options={[["auto", "自動"], ["xy", "xy"], ["xz", "xz"], ["yz", "yz"]]} onChange={(value) => patch({ plane: value })} />
          </section>
        </div>
      </div>
      <p className={styles.notice}>開發中版本：科學與教學內容尚未經教師審查。</p>

      <LabLayerDrawer open={drawer} id="orbital-advanced" title="進階設定" className={styles.drawer} onClose={() => setDrawer(false)} returnFocusRef={advancedRef}>
        <LayerGroup title="圖像">
          <div className="layer-list"><LayerToggle checked={cutaway} label="沿截面剖開 3D" onChange={() => patch({ cutaway: !cutaway })} /></div>
          <Choices label="截面色階" value={scale} options={[["linear", "線性"], ["log", "對數"]]} onChange={(value) => patch({ scale: value })} />
        </LayerGroup>
        <LayerGroup title="取樣">
          <p className={styles.note}>種子 {seed}。同一個種子與軌域，第 k 次取樣的結果固定：分批加或一次取完，得到的點完全相同；清空後重來也相同。切換軌域會沿用取樣總數。</p>
          <button type="button" onClick={() => setState(reseed)}>換一組亂數</button>
        </LayerGroup>
        <LayerGroup title="科學資料">
          <dl className={styles.facts}>
            <div><dt>量子數</dt><dd>n = {orbital.n}，ℓ = {orbital.l}</dd></div>
            <div><dt>磁量子數 mℓ</dt><dd>{orbital.magnetic}</dd></div>
            <div><dt>能量</dt><dd>{derived.energyEv.toFixed(3).replace("-", "−")} eV，氫原子中只由 n 決定</dd></div>
            <div><dt>平均距離 ⟨r⟩</dt><dd>{derived.meanRadius} a₀</dd></div>
            <div><dt>徑向節面</dt><dd>{derived.radialNodes.length ? derived.radialNodes.map((r) => `${r.toFixed(2)} a₀（${(r * BOHR_RADIUS_PM).toFixed(0)} pm）`).join("、") : "無"}</dd></div>
            {surface && <div><dt>等值面密度</dt><dd>|ψ|² = {scientific(surface.level.density)} a₀⁻³；機率的數值誤差估計 {errorText(surface.level.probabilityError)} 個百分點</dd></div>}
          </dl>
        </LayerGroup>
      </LabLayerDrawer>
      {notes && <OrbitalNotes onClose={() => setNotes(false)} />}
    </main>
  );
}
