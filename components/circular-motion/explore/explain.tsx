"use client";

import { createContext, useContext, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type SyntheticEvent } from "react";
import { GLOSSARY, type Entry, type TermKey } from "./glossary";

interface Open { key: TermKey; x: number; y: number; top: number; pinned: boolean }
const Ctx = createContext<{ on: boolean; open: (key: TermKey, el: Element, pinned: boolean) => void; leave: () => void }>({ on: false, open: () => {}, leave: () => {} });

/** Explanation Mode. Off: terms and figures look and behave as usual. On: each explainable item is marked; hover or
 *  press it to read what it means. */
export function ExplainRoot({ on, children }: { on: boolean; children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const shown = on ? open : null;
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
    open: (key: TermKey, el: Element, pinned: boolean) => {
      const r = el.getBoundingClientRect();
      setOpen((current) => (current?.pinned && !pinned ? current : { key, x: r.left, y: r.bottom, top: r.top, pinned }));
    },
    leave: () => setOpen((current) => (current?.pinned ? current : null)),
  };
  const entry: Entry | null = shown ? GLOSSARY[shown.key] : null;
  const below = shown ? shown.y + 220 < window.innerHeight : true;
  return (
    <Ctx.Provider value={value}>
      {children}
      {shown && entry && (
        <div ref={card} className="ex-explain" role="dialog" aria-label={`${entry.name}的說明`}
          style={{ left: Math.max(8, Math.min(shown.x, window.innerWidth - 328)), ...(below ? { top: shown.y + 6 } : { bottom: window.innerHeight - shown.top + 6 }) }}>
          <div className="ex-explain-head">
            <strong>{entry.name}{entry.symbol && <span>　{entry.symbol}</span>}{entry.unit && <span className="ex-muted">　單位 {entry.unit}</span>}</strong>
            {shown.pinned && <button type="button" className="ex-btn" onClick={() => setOpen(null)}>關閉</button>}
          </div>
          <p>{entry.plain}</p>
          {entry.eq && <p className="ex-explain-eq">{entry.eq}</p>}
          {entry.note && <p className="ex-muted">{entry.note}</p>}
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
  return <button type="button" className="ex-term" {...handlers}>{children}</button>;
}

/** The same mark inside a figure: a small "?" next to the element it explains. */
export function Mark({ k, x, y }: { k: TermKey; x: number; y: number }) {
  const { on } = useContext(Ctx);
  const handlers = useTermHandlers(k);
  if (!on) return null;
  const key = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") handlers.onClick(e); };
  return (
    <g className="ex-mark" role="button" tabIndex={0} aria-label={`解說：${GLOSSARY[k].name}`} onKeyDown={key} {...handlers}>
      <circle cx={x} cy={y} r={0.45} fill="transparent" />
      <circle cx={x} cy={y} r={0.25} fill="#fff" stroke="#081c2c" strokeWidth={0.06} />
      <text x={x} y={y + 0.12} textAnchor="middle" fontSize={0.34} fontWeight={800} fill="#081c2c">?</text>
    </g>
  );
}
