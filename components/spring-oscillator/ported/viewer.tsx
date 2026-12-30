"use client";

// Ported from UCM (feat/circular-motion-ucm, b48f8df + working tree of 2026-12-29):
// components/circular-motion/explore/viewer.tsx. Keep behaviour in step; see docs/audits.
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";
import { House, Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react";
import { useT } from "@/components/circular-motion/explore/locale";

export type Box = [x: number, y: number, w: number, h: number];
interface View { z: number; x: number; y: number }
const HOME: View = { z: 1, x: 0, y: 0 };
const ZOOM = { min: 0.5, max: 5, step: 1.4 };
/** Things on a figure that have their own pointer behaviour; a press anywhere else pans. */
const OWN = ".sx-grab, [tabindex], [data-term]";
/** Where the reader left each camera, so opening a sub view and coming back does not reset it. */
const remembered = new Map<string, View>();

/** A figure that can be zoomed, panned, returned to its default view and filled to the screen. Only the camera
 *  changes: quantities keep their scale relative to one another. */
export default function Viewer({ box, label, className, svgRef, bar, children }: {
  box: Box; label: string; className: string; svgRef?: RefObject<SVGSVGElement | null>; bar?: ReactNode; children: ReactNode;
}) {
  const own = useRef<SVGSVGElement>(null);
  const tr = useT();
  const svg = svgRef ?? own;
  const [view, setView] = useState<View>(() => remembered.get(label) ?? HOME);
  useEffect(() => { remembered.set(label, view); }, [label, view]);
  const [full, setFull] = useState(false);
  const pointers = useRef(new Map<number, [number, number]>());
  const [x, y, w, h] = box;

  const clamp = useCallback((v: View): View => {
    const z = Math.min(ZOOM.max, Math.max(ZOOM.min, v.z));
    return { z, x: Math.min(w / 2, Math.max(-w / 2, v.x)), y: Math.min(h / 2, Math.max(-h / 2, v.y)) };
  }, [w, h]);

  /** Zoom by `factor`, keeping the point under the screen position (cx, cy) where it is. */
  const zoom = useCallback((factor: number, cx?: number, cy?: number) => {
    const m = svg.current?.getScreenCTM();
    setView((v) => {
      const next = clamp({ ...v, z: v.z * factor });
      if (cx === undefined || cy === undefined || !m) return next;
      const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
      const keep = 1 - v.z / next.z;
      return clamp({ z: next.z, x: v.x + (p.x - (x + w / 2 + v.x)) * keep, y: v.y + (p.y - (y + h / 2 + v.y)) * keep });
    });
  }, [clamp, svg, x, y, w, h]);

  const pan = (dx: number, dy: number) => setView((v) => clamp({ z: v.z, x: v.x + dx, y: v.y + dy }));

  // The page keeps its own scrolling: the wheel zooms only with Ctrl/⌘ (a trackpad pinch), or in full screen.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey || full)) return;
      e.preventDefault();
      zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [full, zoom, svg]);

  const leave = useCallback(() => {
    setFull(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }, []);
  useEffect(() => {
    if (!full) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") leave(); };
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
    // The whole document goes full screen, so explanation cards stay visible; without the API the overlay still fills the window.
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const down = (e: PointerEvent) => {
    if ((e.target as Element).closest(OWN) || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
  };
  const move = (e: PointerEvent) => {
    const last = pointers.current.get(e.pointerId);
    const m = svg.current?.getScreenCTM();
    if (!last || !m) return;
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(last[0] - other[0], last[1] - other[1]);
      const after = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
      if (before > 0) zoom(after / before, (e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2);
    } else pan((last[0] - e.clientX) / m.a, (last[1] - e.clientY) / m.d);
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
  };
  const up = (e: PointerEvent) => { pointers.current.delete(e.pointerId); };
  const arrows = (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    pan((d[0] * w) / view.z / 10, (d[1] * h) / view.z / 10);
  };

  const [vw, vh] = [w / view.z, h / view.z];
  const viewBox = [x + (w - vw) / 2 + view.x, y + (h - vh) / 2 + view.y, vw, vh].map((n) => Math.round(n * 1000) / 1000).join(" ");
  const button = (name: string, onClick: () => void, icon: ReactNode) => <button type="button" className="sx-view-btn" aria-label={name} title={name} onClick={onClick}>{icon}</button>;
  return (
    <div className={`${className} sx-viewer${full ? " is-full" : ""}`}>
      <svg ref={svg} viewBox={viewBox} role="group" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>{children}</svg>
      <div className="sx-view-top" onKeyDown={arrows}>{full ? button(tr("離開全螢幕", "Exit full screen"), leave, <Minimize2 size={20} aria-hidden />) : button(tr("全螢幕", "Full screen"), enter, <Maximize2 size={20} aria-hidden />)}</div>
      <div className="sx-view-tools" onKeyDown={arrows}>
        <div className="sx-view-zoom">
          {button(tr("放大", "Zoom in"), () => zoom(ZOOM.step), <ZoomIn size={20} aria-hidden />)}
          {button(tr("縮小", "Zoom out"), () => zoom(1 / ZOOM.step), <ZoomOut size={20} aria-hidden />)}
        </div>
        {button(tr("回預設視角", "Reset view"), () => setView(HOME), <House size={20} aria-hidden />)}
      </div>
      {full && bar && <div className="sx-view-bar">{bar}</div>}
    </div>
  );
}
