"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, CircleHelp, Maximize2, Minimize2, Minus, PanelLeft, PanelRight, Pause, Play, Plus, RotateCcw, Share2, SlidersHorizontal, Trash2 } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import { LabLayerDrawer, LayerGroup } from "@/components/layers/LabLayerDrawer";
import { useAppBarClearance } from "@/components/layers/useAppBarClearance";
import { ExplainRoot, Note, Term } from "@/components/periodic/explain";
import { BOHR_RADIUS_PM } from "@/lib/science/hydrogen";
import { radialHistogram } from "@/lib/science/orbitals/histogram";
import { sliceOrbital } from "@/lib/science/orbitals/slice";
import {
  BATCHES, CONTAINMENTS, FIXED_HALF_SIZE, MAX_SAMPLES, RATES, addSamples, deriveOrbital, initialOrbitalState, recommendedView, reseed, slicePlaneOf, type OrbitalState,
} from "@/models/orbitals";
import { decodeOrbitalShare, encodeOrbitalShare } from "@/models/orbitals-serialization";
import { orbitalRequest } from "./compute";
import { GLOSSARY } from "./glossary";
import ModelInfo from "./ModelInfo";
import OrbitalNotes from "./OrbitalNotes";
import OrbitalSelector, { CompactSelector, OrbitalName } from "./OrbitalSelector";
import { PROBABILITY_COLOR, SIGN_COLORS } from "./palette";
import RadialPlot from "./RadialPlot";
import { scaleBar } from "./scale";
import { setupOrbitalScene, type CameraView, type OrbitalScene } from "./scene";
import SliceView from "./SliceView";
import { useAccumulation } from "./useAccumulation";
import { useOrbitalResult } from "./useOrbitalResult";
import { useWorkspace } from "./useWorkspace";
import styles from "./OrbitalLab.module.css";

const PROBLEMS = {
  unavailable: "無法顯示 3D 畫面：這個瀏覽器或裝置沒有可用的 WebGL。請開啟硬體加速，或改用支援 WebGL 的瀏覽器。軌域選擇、取樣統計與截面圖仍可使用。",
  lost: "3D 畫面暫時中斷（WebGL context lost）。若沒有自動恢復，請重新整理頁面。其他圖表與設定不受影響。",
} as const;
const NOTICES = {
  none: "",
  shared: "已複製分享連結（含軌域、顯示方式、取樣與視角）。",
  uncopied: "無法複製；請直接複製網址列。",
  bad: "分享連結無法讀取，已改用預設設定。",
} as const;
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

function Choices<T extends string | number>({ label, term, value, options, onChange }: {
  label: string; term?: string; value: T; options: ReadonlyArray<readonly [T, ReactNode]>; onChange: (value: T) => void;
}) {
  return (
    <div className={styles.choices} role="group" aria-label={label}>
      <span>{term ? <Term k={term}>{label}</Term> : label}</span>
      <div>
        {options.map(([option, text]) => (
          <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

/** A chart that folds to its title. The body stays mounted, so folding loses nothing. */
function Chart({ id, title, action, children }: { id: string; title: ReactNode; action?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <div className={styles.panelHead}>
        <h2>
          <button id={id} type="button" className={styles.fold} aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen(!open)}>
            <ChevronDown size={16} aria-hidden /><span>{title}</span>
          </button>
        </h2>
        {open && action}
      </div>
      <div id={`${id}-body`} className={styles.chartBody} hidden={!open}>{children}</div>
    </section>
  );
}

export default function OrbitalLab({ share }: { share?: string | string[] }) {
  const [shared] = useState(() => (typeof share === "string" ? decodeOrbitalShare(share) : null));
  const shellRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const barLineRef = useRef<HTMLElement>(null);
  const barTextRef = useRef<HTMLSpanElement>(null);
  const sceneRef = useRef<OrbitalScene | null>(null);
  const focusRef = useRef<HTMLButtonElement>(null);
  const advancedRef = useRef<HTMLButtonElement>(null);
  const notesRef = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<OrbitalState>(shared?.state ?? initialOrbitalState);
  const [notice, setNotice] = useState<keyof typeof NOTICES>(share !== undefined && !shared ? "bad" : "none");
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(null);
  const [explain, setExplain] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [notes, setNotes] = useState(false);
  const workspace = useWorkspace();
  const { focused, setFocused } = workspace;
  const focusedRef = useRef(focused);
  useEffect(() => { focusedRef.current = focused; }, [focused]);
  const patch = (change: Partial<OrbitalState>) => setState((current) => ({ ...current, ...change }));
  const select = (id: string) => patch({ orbitalId: id });
  useAppBarClearance(shellRef, barRef);

  const { orbitalId, view, signed, containment, total, seed, rate, theory, scale, size, cutaway, outline } = state;
  const derived = useMemo(() => deriveOrbital(orbitalId), [orbitalId]);
  const { orbital } = derived;
  const plane = slicePlaneOf(state);
  const halfSize = size === "fixed" ? FIXED_HALF_SIZE : derived.autoHalfSize;
  const { answer, pending, failed, retry } = useOrbitalResult(orbitalRequest(state));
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
  const running = playing && cloud !== null && !full;
  useAccumulation(running, rate, useCallback((added: number) => setState((current) => addSamples(current, added)), []));

  useEffect(() => {
    if (!hostRef.current) return;
    let scene: OrbitalScene;
    try {
      if (new URLSearchParams(location.search).get("nowebgl") === "1") throw new Error("WebGL disabled by ?nowebgl=1");
      scene = setupOrbitalScene(hostRef.current, {
        // Written straight to the DOM: zooming changes it on every frame.
        scale: (pixelsPerBohr) => {
          const length = scaleBar(pixelsPerBohr);
          if (barLineRef.current) barLineRef.current.style.width = `${length * pixelsPerBohr}px`;
          if (barTextRef.current) barTextRef.current.textContent = `${length} a₀`;
        },
        wheelAlways: () => focusedRef.current,
        lost: (lost) => setProblem(lost ? "lost" : null),
      });
    } catch (error) {
      console.warn(error);
      queueMicrotask(() => setProblem("unavailable"));
      return;
    }
    if (shared?.camera) scene.setCamera(shared.camera);
    sceneRef.current = scene;
    return () => {
      sceneRef.current = null;
      scene.dispose();
    };
  }, [shared]);
  useEffect(() => sceneRef.current?.setFrame({ halfSize, plane, cutaway, outline }), [halfSize, plane, cutaway, outline]);
  useEffect(() => sceneRef.current?.setSigned(signed), [signed]);
  useEffect(() => sceneRef.current?.setSampleCount(total), [total]);
  useEffect(() => sceneRef.current?.setResult(result), [result]);

  /* Focus mode works without the Fullscreen API (iPhone has none); where it exists, the browser's own
   * chrome disappears too. Escape leaves both. */
  const focus = (next: boolean) => {
    setFocused(next);
    if (next) shellRef.current?.requestFullscreen?.()?.catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen();
  };
  // A panel opened in focus mode may close with it, so the keyboard returns to the button.
  const leaveFocus = useRef(() => {});
  useEffect(() => { leaveFocus.current = () => { setFocused(false); focusRef.current?.focus({ preventScroll: true }); }; });
  useEffect(() => {
    if (!focused) return;
    const onFullscreen = () => { if (!document.fullscreenElement) leaveFocus.current(); };
    const onKey = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape" && !document.fullscreenElement) leaveFocus.current(); };
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("keydown", onKey);
    };
  }, [focused]);

  const copyLink = async () => {
    const url = `${location.origin}${location.pathname}?s=${encodeOrbitalShare({ state, camera: sceneRef.current?.camera() ?? null })}`;
    history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url);
      setNotice("shared");
    } catch {
      setNotice("uncopied");
    }
  };
  const reset = () => {
    setState(initialOrbitalState());
    setPlaying(false);
    setNotice("none");
    sceneRef.current?.resetCamera();
  };

  const onCanvasKey = (event: KeyboardEvent) => {
    const nudge = NUDGES[event.key];
    if (!nudge || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    sceneRef.current?.nudge(...nudge);
  };

  const name = `${orbital.symbol}${orbital.subscript}`;
  const oneSign = orbital.l === 0 && derived.radialNodes.length === 0;
  const phase = failed ? "failed" : pending ? "computing" : running ? "sampling" : cloud && total === 0 ? "idle" : "done";
  const status = {
    failed: "計算失敗，目前沒有可以顯示的結果。",
    computing: view === "cloud" ? "正在計算取樣位置…" : "正在計算等值面…",
    idle: "尚未開始取樣。",
    sampling: `取樣中：${count(total)} 次獨立的位置取樣`,
    done: surface
      ? `在等值面圍住的區域內找到電子的機率是 ${containment * 100}%，在外面是 ${Math.round((1 - containment) * 100)}%。`
      : `${count(total)} 次獨立的位置取樣${full ? "，已達上限" : ""}`,
  }[phase];
  const histogramNote = {
    failed: "計算失敗，沒有可以統計的取樣。",
    computing: view === "cloud" ? "正在計算取樣位置，完成後顯示統計。" : null,
    idle: "還沒有取樣。",
    sampling: null,
    done: null,
  }[phase];
  const radialNodeText = derived.radialNodes.length ? derived.radialNodes.map((r) => `${r.toFixed(2)} a₀`).join("、") : "無";

  return (
    <main ref={shellRef} className={`lab-shell lab-c2 ${styles.lab}`} data-focus={focused || undefined} data-left={workspace.leftAttribute} data-right={workspace.right ? "open" : "closed"}
      data-result={pending ? "pending" : answer?.source} data-ms={answer?.result?.ms.toFixed(1)}>
      <header ref={barRef} className={styles.head}>
        <div>
          <Link href="/" className="lab-brand" aria-label="Kakau Lab 模型目錄"><KakauLabMark /></Link>
          <h1>原子軌域探索器</h1>
        </div>
        <nav aria-label="頁面功能">
          <button type="button" aria-pressed={explain} aria-label="解說" title="解說" onClick={() => setExplain(!explain)}><CircleHelp size={18} aria-hidden /><span>解說</span></button>
          <button type="button" aria-label="分享" title="分享" onClick={() => void copyLink()}><Share2 size={18} aria-hidden /><span>分享</span></button>
          <button type="button" aria-label="重設" title="重設" onClick={reset}><RotateCcw size={18} aria-hidden /><span>重設</span></button>
          <button ref={advancedRef} type="button" aria-label="進階" title="進階" aria-expanded={drawer} aria-controls="orbital-advanced" onClick={() => setDrawer((open) => !open)}><SlidersHorizontal size={18} aria-hidden /><span>進階</span></button>
          <ThemeToggle />
        </nav>
      </header>

      <ExplainRoot on={explain} glossary={GLOSSARY}>
      <p className={styles.message} role="status" data-testid="share-status">{NOTICES[notice]}</p>
      <div className={styles.toolbar} role="group" aria-label="工作區">
        <button type="button" aria-expanded={workspace.left} aria-controls="orbital-side" aria-label="軌域面板" title={workspace.left ? "收合軌域面板" : "展開軌域面板"} onClick={() => workspace.toggle("left")}><PanelLeft size={16} aria-hidden /> 軌域</button>
        <CompactSelector orbitalId={orbitalId} onSelect={select} />
        <button type="button" className={styles.toRight} aria-expanded={workspace.right} aria-controls="orbital-plots" aria-label="分析面板" title={workspace.right ? "收合分析面板" : "展開分析面板"} onClick={() => workspace.toggle("right")}><PanelRight size={16} aria-hidden /> 分析</button>
        <button ref={focusRef} type="button" aria-pressed={focused} aria-label="專注觀察" onClick={() => focus(!focused)}>
          {focused ? <Minimize2 size={16} aria-hidden /> : <Maximize2 size={16} aria-hidden />} 專注
        </button>
      </div>
      {explain && (
        <div className={styles.explainBar}>
          <p>點有虛線的詞，就地看說明。</p>
          <button ref={notesRef} type="button" onClick={() => setNotes(true)}><BookOpen size={16} aria-hidden /> 怎麼看這些圖</button>
        </div>
      )}
      <div className={styles.grid}>
        <div id="orbital-side" className={styles.side}>
          <OrbitalSelector orbitalId={orbitalId} onSelect={select} />
          <dl className={styles.facts} aria-label={`${name} 的特徵`}>
            <div><dt><Term k="angularNode">角節面</Term></dt><dd>{orbital.angularNodes}</dd></div>
            <div><dt><Term k="radialNode">徑向節面</Term></dt><dd>{derived.radialNodes.length ? `r = ${radialNodeText}` : "無"}</dd></div>
            <div><dt><Term k="mostProbable">最可能半徑</Term></dt><dd>{derived.mostProbableRadius.toFixed(2)} a₀</dd></div>
            <div><dt><Term k="mean">平均距離 ⟨r⟩</Term></dt><dd>{derived.meanRadius.toFixed(2)} a₀</dd></div>
            <div><dt><Term k="magnetic">磁量子數 mℓ</Term></dt><dd>{orbital.magnetic}</dd></div>
          </dl>
        </div>

        <section className={`${styles.panel} ${styles.space}`} aria-labelledby="orbital-3d">
          <div className={styles.title}>
            <h2 id="orbital-3d"><OrbitalName {...orbital} /> {view === "cloud" ? <Term k="cloud">機率點雲</Term> : <>{containment * 100}% <Term k="surface">等值面</Term></>}</h2>
            <p><Term k="model">氫原子模型</Term>（H，Z = 1），單電子系統</p>
          </div>
          <div className={styles.controls}>
            <Choices label="顯示" value={view} options={[["cloud", "點雲"], ["surface", "等值面"]]} onChange={(value) => { setPlaying(false); patch({ view: value }); }} />
            <label className={styles.toggle}><input type="checkbox" checked={signed} onChange={() => patch({ signed: !signed })} /><Term k="sign">波函數符號</Term></label>
            <p className={styles.monoNote}>此頁不提供灰階：波函數的正負只靠橘、藍兩色分辨，轉成灰階會看不出差別，所以保留彩色。</p>
          </div>
          <div className={styles.canvas}>
            <div className="canvas-host" ref={hostRef} hidden={problem === "unavailable"} role="application" tabIndex={0} onKeyDown={onCanvasKey}
              aria-label={`${name} 的三維${view === "cloud" ? "機率點雲" : "等值面"}。角節面：${orbital.angularNodes}。拖曳或用方向鍵旋轉；加減鍵，或按住 Ctrl（⌘）轉動滾輪縮放。`} />
            {problem ? <p className={styles.problem} role="alert">{PROBLEMS[problem]}</p> : (
              <div className={styles.tools} role="group" aria-label="縮放">
                <button type="button" aria-label="放大" title="放大（Ctrl 或 ⌘ + 滾輪）" onClick={() => sceneRef.current?.nudge(0, 0, 1.25)}><Plus size={18} aria-hidden /></button>
                <button type="button" aria-label="縮小" title="縮小（Ctrl 或 ⌘ + 滾輪）" onClick={() => sceneRef.current?.nudge(0, 0, 0.8)}><Minus size={18} aria-hidden /></button>
              </div>
            )}
            <p className={styles.legend} hidden={problem !== null}>
              {signed ? (
                <>
                  <span><i style={{ background: SIGN_COLORS.positive }} />ψ &gt; 0</span>
                  {!oneSign && <span><i style={{ background: SIGN_COLORS.negative }} />ψ &lt; 0</span>}
                  <span>不是電荷，也不是機率的正負</span>
                </>
              ) : <span><i style={{ background: PROBABILITY_COLOR }} />{view === "cloud" ? "一點＝一次獨立取樣；空間中越密，機率密度越大" : "機率密度達門檻的區域邊界，不是外殼"}</span>}
            </p>
            <p className={styles.gauge} hidden={problem !== null}><span className={styles.srOnly}>比例尺 </span><span ref={barTextRef} /><i ref={barLineRef} aria-hidden="true" /></p>
          </div>
          {view === "cloud" && (
            <div className={`${styles.controls} ${styles.experiment}`} role="group" aria-label="取樣實驗">
              <div className={styles.choices} role="group" aria-label="加取樣">
                <span><Term k="sample">加取樣</Term></span>
                <div>{BATCHES.map((batch) => <button key={batch} type="button" disabled={full || failed} onClick={() => setState((current) => addSamples(current, batch))}>+{count(batch)}</button>)}</div>
              </div>
              <div className={styles.transport}>
                <button type="button" className={styles.primary} disabled={full || failed} onClick={() => setPlaying(!running)}>
                  {running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />} {running ? "暫停" : "連續取樣"}
                </button>
                <label className={styles.rate}><span>連續速率</span>
                  <select value={rate} onChange={(event) => patch({ rate: Number(event.target.value) })}>{RATES.map((value) => <option key={value} value={value}>{count(value)} 次／秒</option>)}</select>
                </label>
                <button type="button" onClick={() => { setPlaying(false); patch({ total: 0 }); }}><Trash2 size={16} aria-hidden /> 清空</button>
              </div>
            </div>
          )}
          {view === "surface" && (
            <div className={`${styles.controls} ${styles.experiment}`}>
              <Choices label="包覆機率" term="containment" value={containment} options={CONTAINMENTS.map((value) => [value, `${value * 100}%`] as const)} onChange={(value) => patch({ containment: value })} />
            </div>
          )}
          {/* Silent while counting up, so a screen reader is not flooded. */}
          <p className={styles.status} role="status" aria-live={running ? "off" : "polite"} data-total={total} data-phase={phase}>{status}{failed && <button type="button" onClick={retry}>重新計算</button>}</p>
          <div className={styles.controls}>
            <div className={styles.choices} role="group" aria-label="視角">
              <span>視角</span>
              <div>
                <button type="button" title="正對這個軌域的波瓣" disabled={problem !== null} onClick={() => sceneRef.current?.setView(recommendedView(orbital))}>推薦</button>
                {CAMERA_VIEWS.map(([id, text]) => <button key={id} type="button" disabled={problem !== null} onClick={() => sceneRef.current?.setView(id)}>{text}</button>)}
                <button type="button" disabled={problem !== null} onClick={() => sceneRef.current?.resetCamera()}>重設視角</button>
              </div>
            </div>
            <Choices label="尺度" value={size} options={[["auto", "配合軌域"], ["fixed", `固定 ±${FIXED_HALF_SIZE} a₀`]]} onChange={(value) => patch({ size: value })} />
            <div className={styles.toggles}>
              <label className={styles.toggle}><input type="checkbox" checked={outline} onChange={() => patch({ outline: !outline })} />顯示 {plane} 平面</label>
              <label className={styles.toggle}><input type="checkbox" checked={cutaway} onChange={() => patch({ cutaway: !cutaway })} />沿 {plane} 平面剖開</label>
            </div>
          </div>
        </section>

        <div id="orbital-plots" className={styles.plots}>
          <Chart id="orbital-radial" title="離原子核多遠？"
            action={<label className={styles.toggle}><input type="checkbox" checked={theory} onChange={() => patch({ theory: !theory })} />理論曲線</label>}>
            <RadialPlot derived={derived} name={name} halfSize={halfSize} theory={theory} histogram={histogram} />
            <Note>縱軸 P(r) 是<Term k="radial">徑向機率分布</Term>，看的是每單位距離的機率，和每單位體積的<Term k="density">機率密度</Term>不同。圓點標出<Term k="mostProbable">最可能半徑</Term>{derived.radialNodes.length > 0 && <>，虛線是<Term k="radialNode">徑向節面</Term></>}。</Note>
            <p className={styles.note}>
              {histogramNote ?? (histogram?.distance != null
                ? `長條是目前 ${count(total)} 次取樣的統計，與理論相差 ${(histogram.distance * 100).toFixed(1)}%${histogram.outside ? `；另有 ${count(histogram.outside)} 次在圖外` : ""}。`
                : "曲線由波函數計算；切到點雲可和取樣結果比對。")}
            </p>
          </Chart>

          <Chart id="orbital-2d" title={<>{plane} 截面：{signed ? "波函數 ψ" : "機率密度 |ψ|²"}</>}>
            <Note>{signed ? <>顏色是<Term k="psi">波函數</Term>的正負與大小</> : <>顏色是<Term k="density">機率密度</Term>，每單位體積的機率</>}，單位長度是<Term k="bohr">波耳半徑 a₀</Term>。</Note>
            <SliceView slice={slice} quantity={signed ? "psi" : "density"} scale={scale} contour={surface?.level.density} name={name} />
            <Choices label="截面" term="slice" value={state.plane} options={[["auto", "自動"], ["xy", "xy"], ["xz", "xz"], ["yz", "yz"]]} onChange={(value) => patch({ plane: value })} />
            <details className={styles.more}>
              <summary>色階設定</summary>
              <Choices label="截面色階" value={scale} options={[["linear", "線性"], ["log", "對數"]]} onChange={(value) => patch({ scale: value })} />
            </details>
          </Chart>
        </div>
      </div>
      <ModelInfo />

      <LabLayerDrawer open={drawer} id="orbital-advanced" title="進階設定" className={styles.drawer} onClose={() => setDrawer(false)} returnFocusRef={advancedRef}>
        <LayerGroup title="取樣">
          <p className={styles.note}>種子 {seed}。同一個種子與軌域，第 k 次取樣的結果固定：分批加或一次取完，得到的點完全相同；清空後重來也相同。切換軌域會沿用取樣總數。</p>
          <button type="button" onClick={() => setState(reseed)}>換一組亂數</button>
        </LayerGroup>
        <LayerGroup title="科學資料">
          <dl className={styles.facts}>
            <div><dt>模型</dt><dd>非相對論氫原子解析解：H，Z = 1，單一電子，不含自旋</dd></div>
            <div><dt>量子數</dt><dd>n = {orbital.n}，ℓ = {orbital.l}</dd></div>
            <div><dt><Term k="magnetic">磁量子數 mℓ</Term></dt><dd>{orbital.magnetic}</dd></div>
            <div><dt>能量</dt><dd>{derived.energyEv.toFixed(3).replace("-", "−")} eV，氫原子中只由 n 決定</dd></div>
            <div><dt><Term k="mostProbable">最可能半徑</Term></dt><dd>{derived.mostProbableRadius.toFixed(2)} a₀</dd></div>
            <div><dt><Term k="mean">平均距離 ⟨r⟩</Term></dt><dd>{derived.meanRadius.toFixed(2)} a₀</dd></div>
            <div><dt>角節面</dt><dd>{orbital.angularNodes}</dd></div>
            <div><dt>徑向節面</dt><dd>{derived.radialNodes.length ? derived.radialNodes.map((r) => `${r.toFixed(2)} a₀（${(r * BOHR_RADIUS_PM).toFixed(0)} pm）`).join("、") : "無"}</dd></div>
            {surface && <div><dt>等值面密度</dt><dd>|ψ|² = {scientific(surface.level.density)} a₀⁻³；機率的數值誤差估計 {errorText(surface.level.probabilityError)} 個百分點</dd></div>}
          </dl>
        </LayerGroup>
      </LabLayerDrawer>
      {notes && <OrbitalNotes onClose={() => { setNotes(false); notesRef.current?.focus(); }} />}
      </ExplainRoot>
    </main>
  );
}
