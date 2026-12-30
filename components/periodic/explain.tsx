"use client";

// Explanation Mode with the glossary passed in. The behaviour is that of spring-oscillator/ported/explain, whose
// glossary is fixed to the spring model (tech debt: one of the two should go once a released page may be touched).
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type SyntheticEvent } from "react";
import { X } from "lucide-react";
import { useLocale, useT } from "@/components/circular-motion/explore/locale";
import { typeset } from "@/components/spring-oscillator/ported/typeset";
import type { Locale } from "@/lib/i18n";

/** Text parts may be nodes, for formulas with real subscripts; plain strings are typeset as before. */
export interface Entry { name: string; symbol?: ReactNode; unit?: string; plain: ReactNode; eq?: ReactNode; note?: ReactNode }
export type Glossary = Record<Locale, Record<string, Entry>>;
interface Open { key: string; anchor: Element; pinned: boolean }
const Ctx = createContext<{ on: boolean; open: (key: string, el: Element, pinned: boolean) => void; leave: () => void }>({ on: false, open: () => {}, leave: () => {} });

function place(card: HTMLElement, anchor: Element) {
  const edge = 8, screenW = document.documentElement.clientWidth, screenH = window.innerHeight;
  const at = anchor.getBoundingClientRect();
  card.style.width = `${Math.min(320, screenW - 2 * edge)}px`;
  card.style.left = `${Math.max(edge, Math.min(at.left, screenW - edge - card.offsetWidth))}px`;
  const below = at.bottom + 6;
  const top = below + card.offsetHeight <= screenH - edge ? below : at.top - 6 - card.offsetHeight;
  card.style.top = `${Math.max(edge, Math.min(top, screenH - edge - card.offsetHeight))}px`;
}

export function ExplainRoot({ on, glossary, children }: { on: boolean; glossary: Glossary; children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const tr = useT();
  const locale = useLocale();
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
    if (!shown) return;
    const down = (e: Event) => { const el = e.target as Element; if (!card.current?.contains(el) && !el.closest("[data-term]")) setOpen(null); };
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [shown]);
  const value = {
    on,
    open: (key: string, anchor: Element, pinned: boolean) => setOpen((c) => (c?.pinned && !pinned ? c : { key, anchor, pinned })),
    leave: () => setOpen((c) => (c?.pinned ? c : null)),
  };
  const entry = shown ? glossary[locale][shown.key] : undefined;
  return (
    <Ctx.Provider value={value}>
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

/** A term in running text or a label (`k` is a glossary key). Not to be placed inside another button. */
export function Term({ k, children }: { k: string; children: ReactNode }) {
  const { on, open, leave } = useContext(Ctx);
  if (!on) return <>{children}</>;
  return (
    <button type="button" className="sx-term" data-term={k}
      onClick={(e: SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); open(k, e.currentTarget, true); }}
      onPointerDown={(e: PointerEvent) => e.stopPropagation()}
      onPointerEnter={(e: PointerEvent) => { if (e.pointerType === "mouse") open(k, e.currentTarget, false); }}
      onPointerLeave={leave}>{children}</button>
  );
}

/** Explanatory prose: shown only in Explanation Mode. */
export function Note({ children }: { children: ReactNode }) {
  return useContext(Ctx).on ? <p className="sx-muted">{children}</p> : null;
}
