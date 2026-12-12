"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import { Compare, Conditions, Derivation, Dock, Layers, Readouts, Stage, fmt } from "@/components/circular-motion/ws/Panels";
import { wsCopy, type WsCopy } from "@/components/circular-motion/ws/copy";
import { useWorkspace } from "@/components/circular-motion/ws/useWorkspace";
import { localizedPath, type Locale } from "@/lib/i18n";
import { magnitude } from "@/lib/science/circularMotion";

export type Variant = "a" | "b" | "c";
const BASE = "/circular-motion/workspace";

/** Same threshold as the stylesheet's `min-width: 56.25rem`: the breakpoint is in rem, so a larger browser text size
 *  switches to the narrow arrangement earlier instead of squeezing the wide one. */
function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 56.25 * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16));
    on(); window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return narrow;
}

/** A non-modal panel: bottom sheet on narrow screens (the stage stays visible and operable above it), a side
 *  drawer inside the stage card on wide screens. */
function Sheet({ title, closeLabel, onClose, children }: { title: string; closeLabel: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector<HTMLElement>("button")?.focus(); }, []);
  return (
    <div className="ws-sheet" role="dialog" aria-label={title} ref={ref} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div className="ws-sheet-head"><strong>{title}</strong><button className="ws-btn" onClick={onClose}>{closeLabel}</button></div>
      <div className="ws-sheet-body">{children}</div>
    </div>
  );
}

function Chips({ ws, copy }: { ws: ReturnType<typeof useWorkspace>; copy: WsCopy }) {
  const { kin, period, comp } = ws;
  const items: [string, string][] = [
    ["v", `${fmt(kin.speed)} m/s`], ["a", `${fmt(kin.centripetal)} m/s²`], ["T", period === null ? "—" : `${fmt(period)} s`],
    ["Δθ", `${fmt((Math.abs(comp.turnAngle) * 180) / Math.PI, 1)}°`], ["|Δv|", `${fmt(magnitude(comp.dv))} m/s`], ["|Δv/Δt|", `${fmt(magnitude(comp.averageAcceleration))} m/s²`],
  ];
  return <dl className="ws-chipline" aria-label={copy.chips}>{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export default function CircularMotionWorkspace({ locale, variant }: { locale: Locale; variant: Variant }) {
  const copy = wsCopy[locale];
  const ws = useWorkspace();
  const narrow = useNarrow();
  const shellRef = useRef<HTMLElement>(null);
  const [swapped, setSwapped] = useState(false);
  const [openRaw, setOpen] = useState<null | "conditions" | "compare" | "readouts" | "layers">(null);
  useEffect(() => { shellRef.current?.setAttribute("data-interactive", "true"); }, []);
  // Panels open on demand only where this candidate has no permanent home for them.
  const open = narrow || variant === "b" ? openRaw : null;

  const mode: "split" | "inset" = variant === "b" || narrow ? "inset" : "split";
  const path = (v: Variant) => `${localizedPath(locale, BASE)}?v=${v}`;
  const other = locale === "en" ? "zh-TW" : "en";
  const close = () => setOpen(null);
  const sheetBody = (key: NonNullable<typeof open>) => key === "conditions" ? <Conditions ws={ws} copy={copy} ids="s" />
    : key === "compare" ? <Compare ws={ws} copy={copy} ids="sm" /> : key === "layers" ? <Layers ws={ws} copy={copy} />
    : variant === "c" ? <><Readouts ws={ws} copy={copy} /><Derivation ws={ws} copy={copy} /></> : <Readouts ws={ws} copy={copy} />;
  const sheetTitle = (key: NonNullable<typeof open>) => key === "conditions" ? (variant === "b" ? copy.panels.params : copy.panels.conditions) : key === "compare" ? copy.panels.compare : key === "layers" ? copy.panels.layers : copy.panels.readouts;

  // Which panels live permanently on screen for this candidate and width, which open on demand.
  const barKeys: NonNullable<typeof open>[] = narrow ? ["conditions", "compare", variant === "b" ? "layers" : "readouts"] : variant === "b" ? ["conditions", "layers"] : [];

  return (
    <main ref={shellRef} className={`lab-shell lab-c2 ucm-ws ws-${variant}${narrow ? " is-narrow" : ""}`} lang={locale === "en" ? "en" : "zh-Hant"}>
      <nav className="ws-protobar" aria-label={copy.proto}>
        <span>{copy.proto}</span>
        {(["a", "b", "c"] as const).map((v) => <Link key={v} href={path(v)} aria-current={v === variant ? "page" : undefined}>{copy.variants[v]}</Link>)}
      </nav>
      <header className="ws-head">
        <Link className="ws-brand" href="/" aria-label="Kakau Lab"><KakauLabMark /></Link>
        <div className="ws-title"><span className="ws-eyebrow">{copy.eyebrow}</span><h1>{copy.title}</h1></div>
        <div className="ws-actions">
          <Link className="ws-btn" href={`${localizedPath(other, BASE)}?v=${variant}`} hrefLang={other} aria-label={copy.lang}>{other === "en" ? "EN" : "中"}</Link>
          <ThemeToggle locale={locale} />
        </div>
      </header>

      {variant === "c" && !narrow && (
        <section className="ws-strip" aria-label={copy.conditions.title}>
          <Conditions ws={ws} copy={copy} ids="k" />
          <Compare ws={ws} copy={copy} ids="kc" showT1={false} quick="core" />
        </section>
      )}

      <div className="ws-body">
        <div className="ws-main-col">
          <section className="ws-stagecard">
            <Stage ws={ws} copy={copy} mode={mode} swapped={swapped} onSwap={() => setSwapped((s) => !s)}
              overlay={variant === "b" && !narrow ? <div className="ws-overlay-compare"><Compare ws={ws} copy={copy} ids="oc" showT1={false} quick="core" /></div> : null} />
            {barKeys.length > 0 && !narrow && (
              <div className="ws-drawer-buttons">{barKeys.map((k) => <button key={k} className="ws-btn" aria-pressed={open === k} onClick={() => setOpen(open === k ? null : k)}>{sheetTitle(k)}</button>)}</div>
            )}
            {open && <Sheet title={sheetTitle(open)} closeLabel={copy.panels.close} onClose={close}>{sheetBody(open)}</Sheet>}
          </section>
          {(narrow || variant === "b") && <Chips ws={ws} copy={copy} />}
          <Dock ws={ws} copy={copy} />
          {narrow && (
            <div className="ws-actionbar" role="toolbar" aria-label={copy.panels.params}>
              {barKeys.map((k) => <button key={k} className="ws-btn" aria-pressed={open === k} onClick={() => setOpen(open === k ? null : k)}>{sheetTitle(k)}</button>)}
            </div>
          )}
        </div>

        {!narrow && variant === "a" && (
          <aside className="ws-inspector" aria-label={copy.panels.params}>
            <section><h2>{copy.conditions.title}</h2><Conditions ws={ws} copy={copy} /></section>
            <section><h2>{copy.compare.title}</h2><Compare ws={ws} copy={copy} showT1={false} quick="core" /></section>
            <section><h2>{copy.read.title}</h2><Readouts ws={ws} copy={copy} core /></section>
          </aside>
        )}
        {!narrow && variant === "c" && (
          <aside className="ws-inspector" aria-label={copy.derive.title}>
            <section><h2>{copy.derive.title}</h2><Derivation ws={ws} copy={copy} /></section>
          </aside>
        )}
      </div>
      <p className="ws-foot">{copy.notBuilt}</p>
    </main>
  );
}
