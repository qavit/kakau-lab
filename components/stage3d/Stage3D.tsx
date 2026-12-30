"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { House, Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react";
import { useT } from "@/components/circular-motion/explore/locale";
import { createEngine, type BuildContext, type DragHandlers, type Engine, type Memory, type SceneHandle, type StageLabel, type TapInfo, type ViewPreset } from "./engine";
import { NO_ADJUST, ZOOM, type Projection } from "./math";
import "./stage3d.css";

export interface Stage3DProps<S> {
  /** Also the `data-stage3d` test hook and the key under which the camera is remembered. */
  id: string;
  /** Accessible name of the stage: say what is shown and what can be dragged. */
  label: string;
  /** The first is the default. */
  views: ViewPreset[];
  /** Whatever the scene draws from. A new render redraws; the stage never changes it. */
  state: S;
  /** Called once per mount. Change the React `key` to rebuild. */
  build: (context: BuildContext) => SceneHandle<S>;
  labels?: StageLabel[];
  drag?: DragHandlers;
  /** A press and release on nothing draggable, without moving. */
  onTap?: (info: TapInfo) => void;
  /** Controls kept on the stage in full screen, usually the time bar. */
  bar?: ReactNode;
  initialProjection?: Projection;
  className?: string;
  children?: ReactNode;
}

/** Where the reader left each camera, so opening a sub view and coming back does not reset it. */
const remembered = new Map<string, Memory>();

export default function Stage3D<S>(props: Stage3DProps<S>) {
  const { id, label, views, labels = [], bar, className = "", children } = props;
  const tr = useT();
  const latest = useRef(props);
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [memory] = useState<Memory>(() => {
    const kept = remembered.get(id) ?? { view: views[0].id, projection: props.initialProjection ?? "perspective", adjust: NO_ADJUST };
    remembered.set(id, kept);
    return kept;
  });
  const [ui, setUi] = useState({ view: memory.view, projection: memory.projection });
  const [problem, setProblem] = useState<"unavailable" | "lost" | null>(null);
  const [full, setFull] = useState(false);
  const fullRef = useRef(full);

  useEffect(() => {
    latest.current = props;
    fullRef.current = full;
    engine.current?.invalidate();
  });

  useEffect(() => {
    let made: Engine | null = null;
    let handle: SceneHandle<S> | null = null;
    try {
      if (new URLSearchParams(location.search).get("nowebgl") === "1") throw new Error("WebGL disabled by ?nowebgl=1");
      made = createEngine(root.current!, host.current!, memory, {
        views: () => latest.current.views,
        labels: () => latest.current.labels ?? [],
        drag: () => latest.current.drag,
        tap: () => latest.current.onTap,
        render: (frame) => handle?.update(latest.current.state, frame),
        wheelAlways: () => fullRef.current,
        lost: (lost) => setProblem(lost ? "lost" : null),
      });
      handle = latest.current.build(made.context());
      engine.current = made;
      made.start();
    } catch (error) {
      console.warn(error);
      queueMicrotask(() => setProblem("unavailable"));
    }
    return () => {
      engine.current = null;
      handle?.dispose?.();
      made?.dispose();
    };
  }, [memory]);

  const leave = useCallback(() => {
    setFull(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }, []);
  useEffect(() => {
    if (!full) return;
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") leave(); };
    const changed = () => { if (!document.fullscreenElement) setFull(false); };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", key);
      document.removeEventListener("fullscreenchange", changed);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, [full, leave]);
  const enter = () => {
    setFull(true);
    // the whole document goes full screen, so explanation cards stay visible; without the API the overlay fills the window
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const keys = (e: KeyboardEvent) => {
    delete host.current?.dataset.pointer;
    if (e.ctrlKey || e.metaKey || e.altKey || e.target !== host.current) return;
    if (engine.current?.controls.key(e.key, e.shiftKey)) e.preventDefault();
  };
  const setView = (view: string) => { engine.current?.controls.setView(view); setUi((u) => ({ ...u, view })); };
  const setProjection = (projection: Projection) => { engine.current?.controls.setProjection(projection); setUi((u) => ({ ...u, projection })); };
  const button = (name: string, onClick: () => void, icon: ReactNode) => <button type="button" className="sx-view-btn" aria-label={name} title={name} onClick={onClick}>{icon}</button>;

  return (
    <div ref={root} className={`sx-stage sx-viewer s3 ${className}${full ? " is-full" : ""}`} data-stage3d={id}>
      {!problem && (
        <div className="s3-toolbar" data-obstacle>
          {/* one row that scrolls sideways, so large text never stacks buttons over the scene */}
          <div className="s3-row">
          <div className="s3-views" role="group" aria-label={tr("視角", "View")}>
            {views.map((v) => <button key={v.id} type="button" className="s3-chip" data-view-id={v.id} aria-pressed={ui.view === v.id} onClick={() => setView(v.id)}>{tr(...v.label)}</button>)}
          </div>
          <button type="button" className="s3-chip" aria-pressed={ui.projection === "orthographic"} onClick={() => setProjection(ui.projection === "orthographic" ? "perspective" : "orthographic")}>{tr("正交投影", "Orthographic")}</button>
          </div>
          {full ? button(tr("離開全螢幕", "Exit full screen"), leave, <Minimize2 size={20} aria-hidden />) : button(tr("全螢幕", "Full screen"), enter, <Maximize2 size={20} aria-hidden />)}
        </div>
      )}
      <div className="s3-body">
        <div ref={host} className="s3-canvas" role="application" tabIndex={problem ? -1 : 0} onKeyDown={keys}
          aria-label={`${label}${tr("。方向鍵旋轉視角，Shift 加方向鍵平移，加減鍵縮放，0 回預設視角。", ". Arrow keys orbit, Shift with arrows pans, plus and minus zoom, 0 resets the view.")}`} />
        {!problem && <div className="s3-labels">
          {labels.map((l) => <span key={l.id} data-label={l.id} className="s3-label" style={l.q ? { color: `var(--q-${l.q})` } : undefined}>{l.text}</span>)}
        </div>}
        {!problem && (
          <div className="s3-tools" data-obstacle>
            {button(tr("放大", "Zoom in"), () => engine.current?.controls.zoom(ZOOM.step), <ZoomIn size={20} aria-hidden />)}
            {button(tr("縮小", "Zoom out"), () => engine.current?.controls.zoom(1 / ZOOM.step), <ZoomOut size={20} aria-hidden />)}
            {button(tr("回預設視角", "Reset view"), () => engine.current?.controls.reset(), <House size={20} aria-hidden />)}
          </div>
        )}
        {problem && (
          <p className="s3-problem" role="alert" data-testid="stage3d-problem" data-problem={problem}>
            {problem === "lost"
              ? tr("3D 畫面暫時中斷（WebGL context lost）。若沒有自動恢復，請重新整理頁面。", "The 3D view was interrupted (WebGL context lost). Reload the page if it does not come back.")
              : tr("無法顯示 3D 畫面：這個瀏覽器或裝置沒有可用的 WebGL。請開啟硬體加速，或改用支援 WebGL 的瀏覽器。", "The 3D view cannot be shown: WebGL is not available in this browser or on this device. Turn on hardware acceleration, or use a browser with WebGL.")}
          </p>
        )}
        {children}
      </div>
      {full && bar && <div className="s3-bar">{bar}</div>}
    </div>
  );
}

/** Follows the reader's reduced-motion setting; open paused and do not auto-play when true. */
export { useReducedMotion } from "./useReducedMotion";
