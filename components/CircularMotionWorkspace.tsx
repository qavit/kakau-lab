"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { BookOpen, Layers3, Share2 } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import LabInfoDialog from "@/components/overlays/LabInfoDialog";
import { LabLayerDrawer, LayerToggle } from "@/components/layers/LabLayerDrawer";
import { MathProvider } from "@/components/math/MathJax";
import TheoryNotes from "@/components/circular-motion/TheoryNotes";
import { ucmCopy } from "@/components/circular-motion/copy";
import { Compare, Conditions, Derivation, Dock, Guided, Readouts, Stage, fmt, type Space } from "@/components/circular-motion/ws/Panels";
import { wsCopy, type WsCopy } from "@/components/circular-motion/ws/copy";
import { useWorkspace, type Workspace } from "@/components/circular-motion/ws/useWorkspace";
import { localizedPath, type Locale } from "@/lib/i18n";
import { magnitude } from "@/lib/science/circularMotion";
import { DEFAULT_LAYERS, type UcmLayers } from "@/models/circular-motion";
import { encodeUcmShare, type UcmShareInput } from "@/models/circular-motion-serialization";

const BASE = "/circular-motion";
type PanelKey = "task" | "conditions" | "compare" | "readouts";

/** Same threshold as the stylesheet's `56.25rem`: the breakpoint is in rem, so a larger browser text size switches to
 *  the narrow arrangement earlier instead of squeezing the wide one. Null until measured (server render, hydration):
 *  the stylesheet's media query arranges the page meanwhile, so a phone does not flash the desktop layout. */
function useNarrow() {
  const [narrow, setNarrow] = useState<boolean | null>(null);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 56.25 * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16));
    on(); window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return narrow;
}

/** A non-modal bottom sheet: the stage stays visible and operable above it. */
function Sheet({ title, closeLabel, onClose, children }: { title: string; closeLabel: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector<HTMLElement>("button")?.focus(); }, []);
  return (
    <div className="ws-sheet" role="dialog" aria-label={title} ref={ref} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div className="ws-sheet-head"><strong>{title}</strong><button type="button" className="ws-btn" onClick={onClose}>{closeLabel}</button></div>
      <div className="ws-sheet-body">{children}</div>
    </div>
  );
}

function Chips({ ws, copy }: { ws: Workspace; copy: WsCopy }) {
  const { kin, period, comp, evidence } = ws;
  const cmp = (text: string) => (evidence.allowComparison ? text : "—");
  const items: [string, string][] = [
    ["v", `${fmt(kin.speed)} m/s`], ["a", evidence.showAcceleration ? `${fmt(kin.centripetal)} m/s²` : "—"], ["T", period === null ? "—" : `${fmt(period)} s`],
    ["Δθ", cmp(`${fmt((Math.abs(comp.turnAngle) * 180) / Math.PI, 1)}°`)], ["|Δv|", cmp(`${fmt(magnitude(comp.dv))} m/s`)], ["|Δv/Δt|", cmp(`${fmt(magnitude(comp.averageAcceleration))} m/s²`)],
  ];
  return <dl className="ws-chipline" aria-label={copy.chips}>{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export default function CircularMotionWorkspace({ locale, share, exploreHref }: { locale: Locale; share?: UcmShareInput; exploreHref?: string }) {
  const copy = wsCopy[locale];
  const ucm = ucmCopy[locale];
  const ws = useWorkspace(share);
  const narrow = useNarrow();
  const shellRef = useRef<HTMLElement>(null);
  const layerButtonRef = useRef<HTMLButtonElement>(null);
  const [swapped, setSwapped] = useState(false);
  const [openRaw, setOpen] = useState<PanelKey | null>(null);
  const [layersOpen, setLayersOpen] = useState(false);
  const [theoryOpen, setTheoryOpen] = useState(false);
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  const [expanded, setExpanded] = useState<Space | null>(null);
  const [toast, setToast] = useState<string | null>(ws.shareError ? ucm.shareErrors[ws.shareError] : null);
  useEffect(() => { shellRef.current?.setAttribute("data-interactive", "true"); }, []);
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 6000); return () => window.clearTimeout(id); }, [toast]);

  const closeExpanded = useCallback((space: Space | null) => {
    setExpanded(space);
    if (space === null && expanded) requestAnimationFrame(() => shellRef.current?.querySelector<HTMLElement>(`[data-enlarge="${expanded}"]`)?.focus());
  }, [expanded]);
  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") closeExpanded(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [expanded, closeExpanded]);

  const session = ws.session;
  const open = narrow ? (openRaw === "task" && !session ? null : openRaw === "conditions" && session ? null : openRaw) : null;
  const startTask = () => { ws.startTask(); setOpen("task"); };
  const leaveTask = () => { ws.leaveTask(); setLeaveConfirm(false); setOpen(null); };
  const requestLeave = () => { if (session && session.phase !== "predict") setLeaveConfirm(true); else leaveTask(); };

  const shareHref = (target: Locale) => `${localizedPath(target, BASE)}?s=${encodeURIComponent(encodeUcmShare(ws.state, ws.layers))}`;
  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(new URL(shareHref(locale), window.location.origin).toString());
      setToast(ucm.actions.copied);
    } catch { setToast(ucm.actions.shareFailed); }
  };
  const other = locale === "en" ? "zh-TW" : "en";
  const otherLang = other === "en" ? "en" : "zh-Hant";

  const summary = ws.state.playing || !ws.evidence.showAcceleration ? ""
    : ucm.readout.summary(fmt(ws.state.time), fmt(((ws.kin.theta * 180) / Math.PI % 360 + 360) % 360, 0), fmt(ws.kin.speed), fmt(ws.kin.centripetal));

  const derivation = (
    <details className="ws-details">
      <summary>{copy.derive.title}</summary>
      <Derivation ws={ws} copy={copy} />
    </details>
  );
  const compare = ws.evidence.allowComparison ? <Compare ws={ws} copy={copy} /> : <p className="ws-note">{copy.compare.locked}</p>;
  const panelTitle: Record<PanelKey, string> = { task: copy.task, conditions: copy.panels.conditions, compare: copy.panels.compare, readouts: copy.panels.readouts };
  const barKeys: PanelKey[] = session ? ["task", "compare", "readouts"] : ["conditions", "compare", "readouts"];

  return (
    <MathProvider>
      <main ref={shellRef} className={`lab-shell lab-c2 ucm-ws${narrow ? " is-narrow" : ""}${expanded ? " is-expanded" : ""}${open ? " has-sheet" : ""}`} data-layout={narrow === null ? "pending" : "ready"} lang={locale === "en" ? "en" : "zh-Hant"}>
        <header className="ws-head" inert={Boolean(expanded)}>
          <Link className="ws-brand" href={localizedPath(locale, "/")} aria-label={ucm.catalog}><KakauLabMark /></Link>
          <div className="ws-title"><span className="ws-eyebrow">{copy.eyebrow}</span><h1>{copy.title}</h1></div>
          <div className="ws-modes ws-seg" role="group" aria-label={ucm.modes.nav}>
            <button type="button" aria-pressed={!session} onClick={() => { if (session) requestLeave(); }}>{ucm.modes.free}</button>
            <button type="button" aria-pressed={Boolean(session)} onClick={() => { if (!session) startTask(); }}>{ucm.modes.tasks}</button>
          </div>
          <div className="ws-actions">
            {exploreHref && <Link className="ws-btn" href={exploreHref}>{locale === "en" ? "Back to explore" : "返回探索"}</Link>}
            <button type="button" className="ws-icon" aria-label={ucm.actions.theory} title={ucm.actions.theory} aria-haspopup="dialog" onClick={() => setTheoryOpen(true)}><BookOpen size={18} aria-hidden /></button>
            <button type="button" className="ws-icon" ref={layerButtonRef} aria-label={copy.layers.title} title={copy.layers.title} aria-expanded={layersOpen} aria-controls="ucm-layer-drawer" onClick={() => setLayersOpen((v) => !v)}><Layers3 size={18} aria-hidden /></button>
            <button type="button" className="ws-icon" aria-label={ws.evidence.allowShare ? ucm.actions.share : ucm.actions.shareLocked} title={ws.evidence.allowShare ? ucm.actions.share : ucm.actions.shareLocked} disabled={!ws.evidence.allowShare} onClick={copyShare}><Share2 size={18} aria-hidden /></button>
            <Link className="ws-btn" href={shareHref(other)} hrefLang={otherLang} lang={otherLang} aria-label={ucm.languages[other]}>{other === "en" ? "EN" : "中"}</Link>
            <ThemeToggle locale={locale} />
          </div>
        </header>

        {toast && <p className="ws-toast" role="status">{toast}</p>}
        {leaveConfirm && (
          <div className="ws-leave" role="alertdialog" aria-label={ucm.guided.leaveTitle} aria-describedby="ws-leave-text" onKeyDown={(e) => { if (e.key === "Escape") setLeaveConfirm(false); }}>
            <p id="ws-leave-text">{ucm.guided.leaveText}</p>
            <button type="button" className="ws-btn" autoFocus onClick={() => setLeaveConfirm(false)}>{ucm.guided.keepGoing}</button>
            <button type="button" className="ws-btn" onClick={leaveTask}>{ucm.guided.leave}</button>
          </div>
        )}

        <div className="ws-body">
          <div className="ws-main-col">
            <section className="ws-stagecard">
              <Stage ws={ws} copy={copy} mode={narrow ? "inset" : "split"} swapped={swapped} onSwap={() => setSwapped((s) => !s)} expanded={expanded} onExpand={closeExpanded} />
            </section>
            {narrow !== false && <div className="ws-narrow-only" inert={Boolean(expanded)}><Chips ws={ws} copy={copy} /></div>}
            <Dock ws={ws} copy={copy} />
            {narrow !== false && (
              <div className="ws-actionbar ws-narrow-only" role="toolbar" aria-label={copy.panels.params} inert={Boolean(expanded)}>
                {barKeys.map((k) => <button key={k} type="button" className="ws-btn" aria-pressed={open === k} onClick={() => setOpen(open === k ? null : k)}>{panelTitle[k]}</button>)}
              </div>
            )}
          </div>

          {narrow !== true && (
            <aside className="ws-inspector ws-wide-only" aria-label={copy.panels.params} inert={Boolean(expanded)}>
              {session && <section><Guided ws={ws} ucm={ucm} onLeave={leaveTask} /></section>}
              {!session && <section><h2>{copy.conditions.title}</h2><Conditions ws={ws} copy={copy} /></section>}
              <section><h2>{copy.compare.title}</h2>{ws.evidence.allowComparison ? <Compare ws={ws} copy={copy} showT1={false} quick="core" /> : compare}</section>
              <section><h2>{copy.read.title}</h2><Readouts ws={ws} copy={copy} core /></section>
              <section className="ws-derive-section">{derivation}</section>
            </aside>
          )}
        </div>
        <p className="ws-sr" aria-live="polite">{summary}</p>

        {open && !expanded && (
          <Sheet key={open} title={panelTitle[open]} closeLabel={copy.panels.close} onClose={() => setOpen(null)}>
            {open === "task" ? <Guided ws={ws} ucm={ucm} onLeave={leaveTask} />
              : open === "conditions" ? <Conditions ws={ws} copy={copy} ids="s" />
              : open === "compare" ? compare
              : <><Readouts ws={ws} copy={copy} />{derivation}</>}
          </Sheet>
        )}

        <LabLayerDrawer open={layersOpen} id="ucm-layer-drawer" title={copy.layers.title} closeLabel={copy.layers.close} onClose={() => setLayersOpen(false)} returnFocusRef={layerButtonRef}>
          <div className="layer-list ws-layer-list">
            {(Object.keys(DEFAULT_LAYERS) as (keyof UcmLayers)[]).map((key) => {
              const locked = key === "acceleration" && !ws.evidence.showAcceleration;
              return <LayerToggle key={key} label={copy.layers[key]} checked={ws.layers[key] && !locked} disabled={locked} onChange={() => ws.setLayers((l) => ({ ...l, [key]: !l[key] }))} />;
            })}
          </div>
        </LabLayerDrawer>
        {theoryOpen && <LabInfoDialog title={ucm.theory.title} onClose={() => setTheoryOpen(false)} closeLabel={ucm.theory.close}><TheoryNotes copy={ucm} /></LabInfoDialog>}
      </main>
    </MathProvider>
  );
}
