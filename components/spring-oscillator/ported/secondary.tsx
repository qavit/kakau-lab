"use client";

// Ported from UCM (feat/circular-motion-ucm, b48f8df + working tree of 2026-12-29):
// components/circular-motion/explore/secondary.tsx. Keep behaviour in step; see docs/audits.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Columns3, Waypoints } from "lucide-react";
import { useT } from "@/components/circular-motion/explore/locale";

/* Comparisons and analyses are opened on request, one at a time, in the full width of the page. The concept view
 * that owns them keeps its own state, so going back finds it as it was; nothing closed is drawn or computed. */
export type Panel = "compare" | "analysis";
const PANELS = {
  compare: { label: ["大小與關係比較", "Compare sizes"], Icon: Columns3 },
  analysis: { label: ["圖形與推導分析", "Graphs and analysis"], Icon: Waypoints },
} satisfies Record<Panel, { label: [string, string]; Icon: unknown }>;

export function useSecondary() {
  const [panel, setPanel] = useState<Panel | null>(null);
  return { panel, open: setPanel, close: () => setPanel(null) };
}

/** The entries, and the return to whichever of them was used. */
export function SecondaryNav({ panels, open }: { panels: Panel[]; open: (p: Panel) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const tr = useT();
  useEffect(() => {
    const from = returnTo;
    returnTo = null;
    if (from) ref.current?.querySelector<HTMLElement>(`[data-panel="${from}"]`)?.focus();
  }, []);
  return (
    <div className="sx-secondary" ref={ref}>
      {panels.map((key) => {
        const { label, Icon } = PANELS[key];
        return <button key={key} type="button" className="sx-btn" data-panel={key} onClick={() => open(key)}><Icon size={18} aria-hidden />{tr(...label)}</button>;
      })}
    </div>
  );
}
let returnTo: Panel | null = null;

export function SubView({ panel, subject, state, close, controls, time, children }: {
  panel: Panel; subject: string; state: ReactNode; close: () => void; controls?: ReactNode; time?: ReactNode; children: ReactNode;
}) {
  const back = useRef<HTMLButtonElement>(null);
  const tr = useT();
  const leave = () => { returnTo = panel; close(); };
  useEffect(() => { back.current?.focus(); window.scrollTo({ top: 0 }); }, []);
  const title = `${subject}${tr("｜", " — ")}${tr(...PANELS[panel].label)}`;
  return (
    <section className="sx-sub" aria-label={title} onKeyDown={(e) => { if (e.key === "Escape" && !document.querySelector(".sx-viewer.is-full")) leave(); }}>
      <div className="sx-sub-head">
        <button type="button" className="sx-btn" ref={back} onClick={leave}><ArrowLeft size={18} aria-hidden />{tr("返回", "Back")}</button>
        <h2>{title}</h2>
        <p data-testid="sub-state">{tr("目前模型：", "Current model: ")}{state}</p>
      </div>
      {controls && <div className="sx-sub-controls">{controls}</div>}
      <div className="sx-sub-body">{children}</div>
      {/* Below the figures, so they start on the first screen; full-screen figures carry their own play button. */}
      {time}
    </section>
  );
}

/** Marks what is a fixed example, as against what follows the reader's model. */
export function Preset({ children }: { children: ReactNode }) {
  const tr = useT();
  return <span className="sx-preset">{tr("例示固定：", "Fixed examples: ")}{children}</span>;
}
