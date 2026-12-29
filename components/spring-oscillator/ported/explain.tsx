"use client";

// Ported from UCM (feat/circular-motion-ucm, b48f8df + working tree of 2026-12-29):
// components/circular-motion/explore/explain.tsx. Keep behaviour in step; see docs/audits.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type SyntheticEvent } from "react";
import { X } from "lucide-react";
import { GLOSSARY as G, type GlossaryEntry as Entry, type TermId as TermKey } from "../glossary";
import { typeset } from "./typeset";
import { useT } from "@/components/circular-motion/explore/locale";

const GLOSSARY = G["zh-TW"];
const GLOSSARY_EN = G.en;
interface Open { key: TermKey; anchor: Element; pinned: boolean }
const Ctx = createContext<{ on: boolean; open: (key: TermKey, el: Element, pinned: boolean) => void; leave: () => void }>({ on: false, open: () => {}, leave: () => {} });

/** Keep the card beside its anchor, inside the panel that holds the anchor and inside the screen. */
function place(card: HTMLElement, anchor: Element) {
  const edge = 8;
  const screenW = document.documentElement.clientWidth;
  const screenH = window.innerHeight;
  const at = anchor.getBoundingClientRect();
  const panel = anchor.closest(".sx-card, .sx-stage")?.getBoundingClientRect();
  const left = Math.max(edge, panel?.left ?? edge);
  const right = Math.min(screenW - edge, panel?.right ?? screenW - edge);
  const [from, to] = right - left >= 240 ? [left, right] : [edge, screenW - edge];
  card.style.width = `${Math.min(320, to - from)}px`;
  card.style.left = `${Math.max(from, Math.min(at.left, to - card.offsetWidth))}px`;
  const below = at.bottom + 6;
  const top = below + card.offsetHeight <= screenH - edge ? below : at.top - 6 - card.offsetHeight;
  card.style.top = `${Math.max(edge, Math.min(top, screenH - edge - card.offsetHeight))}px`;
}

/** The how-to line, floating for a moment when Explanation Mode is switched on. */
function Hint() {
  const [shown, setShown] = useState(true);
  const tr = useT();
  useEffect(() => {
    const id = window.setTimeout(() => setShown(false), 2600);
    return () => window.clearTimeout(id);
  }, []);
  return shown ? <p className="sx-toast" role="status">{tr("點虛線名詞或「?」看說明", "Tap a dotted term or “?” to read about it")}</p> : null;
}

/** Explanation Mode. Off: terms and figures look and behave as usual. On: each explainable item is marked; hover or
 *  press it to read what it means. */
export function ExplainRoot({ on, children }: { on: boolean; children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const tr = useT();
  const shown = on ? open : null;
  useLayoutEffect(() => {
    if (!shown) return;
    const update = () => { if (card.current) place(card.current, shown.anchor); };
    update();
    window.addEventListener("scroll", update, { capture: true, passive: true });
    window.addEventListener("resize", update);
    return () => { window.removeEventListener("scroll", update, { capture: true }); window.removeEventListener("resize", update); };
  }, [shown]);
  useEffect(() => {
    if (!shown?.pinned) return;
    const down = (e: Event) => { const el = e.target as Element; if (!card.current?.contains(el) && !el.closest("[data-term]")) setOpen(null); };
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [shown?.pinned]);
  const value = {
    on,
    open: (key: TermKey, anchor: Element, pinned: boolean) => setOpen((current) => (current?.pinned && !pinned ? current : { key, anchor, pinned })),
    leave: () => setOpen((current) => (current?.pinned ? current : null)),
  };
  const entry: Entry | null = shown ? tr<Record<TermKey, Entry>>(GLOSSARY, GLOSSARY_EN)[shown.key] : null;
  return (
    <Ctx.Provider value={value}>
      {on && <Hint />}
      {children}
      {shown && entry && typeset(
        <div ref={card} className="sx-explain" role="dialog" aria-label={tr(`${entry.name}的說明`, `About ${entry.name}`)}>
          <div className="sx-explain-head">
            <strong>{entry.name}{entry.symbol && <span>　{entry.symbol}</span>}{entry.unit && <span className="sx-muted">{tr("　單位 ", "   unit ")}{entry.unit}</span>}</strong>
            {shown.pinned && <button type="button" className="sx-btn" aria-label={tr("關閉", "Close")} onClick={() => setOpen(null)}><X size={18} aria-hidden /></button>}
          </div>
          <p>{entry.plain}</p>
          {entry.eq && <p className="sx-explain-eq">{entry.eq}</p>}
          {entry.note && <p className="sx-muted">{entry.note}</p>}
        </div>
      )}
    </Ctx.Provider>
  );
}

function useTermHandlers(k: TermKey) {
  const { open, leave } = useContext(Ctx);
  return {
    "data-term": k,
    onClick: (e: SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); open(k, e.currentTarget, true); },
    onPointerDown: (e: PointerEvent) => e.stopPropagation(),
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse") open(k, e.currentTarget, false); },
    onPointerLeave: leave,
  };
}

/** A term in running text or a label. Not to be placed inside another button. */
export function Term({ k, children }: { k: TermKey; children: ReactNode }) {
  const { on } = useContext(Ctx);
  const handlers = useTermHandlers(k);
  if (!on) return <>{children}</>;
  return <button type="button" className="sx-term" {...handlers}>{children}</button>;
}

/** Explanatory prose: shown only in Explanation Mode. */
export function Note({ children }: { children: ReactNode }) {
  const { on } = useContext(Ctx);
  return on ? <p className="sx-muted">{children}</p> : null;
}

/** The same mark inside a figure: a small "?" next to the element it explains. */
export function Mark({ k, x, y }: { k: TermKey; x: number; y: number }) {
  const tr = useT();
  const { on } = useContext(Ctx);
  const handlers = useTermHandlers(k);
  if (!on) return null;
  const key = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") handlers.onClick(e); };
  return (
    <g className="sx-mark" role="button" tabIndex={0} aria-label={tr(`解說：${GLOSSARY[k].name}`, `Explain: ${GLOSSARY_EN[k].name}`)} onKeyDown={key} {...handlers}>
      <circle cx={x} cy={y} r={0.45} fill="transparent" />
      <circle cx={x} cy={y} r={0.25} fill="#fff" stroke="#081c2c" strokeWidth={0.06} />
      <text x={x} y={y + 0.12} textAnchor="middle" fontSize={0.34} fontWeight={800} fill="#081c2c">?</text>
    </g>
  );
}
