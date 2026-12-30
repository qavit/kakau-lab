"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CircleHelp, RotateCcw, Share2 } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import type { Relation } from "./spring-oscillator/Equations";
import type { Concept as SpringMotion } from "@/models/spring-concept";
import Explore from "@/components/spring-oscillator/Explore";
import { springCopy } from "@/components/spring-oscillator/copy";
import { ExplainRoot } from "@/components/spring-oscillator/ported/explain";
import { useLinkedHighlight } from "@/components/spring-oscillator/ported/linked";
import { LocaleCtx } from "@/components/circular-motion/explore/locale";
import { useOperationListeners } from "@/components/spring-oscillator/ported/operation";
import { typeset } from "@/components/spring-oscillator/ported/typeset";
import { SettingsMenu } from "@/components/spring-oscillator/settings";
import { localizedPath, type Locale } from "@/lib/i18n";
import { SHM_MODEL_VERSION } from "@/lib/science/springOscillator";
import { createExperiment, experimentFrom } from "@/models/spring-oscillator";
import { decodeSpringShare, encodeSpringShare, type Layer, type Tab } from "@/models/spring-oscillator-serialization";

const REFERENCES = [
  ["OpenStax, University Physics Volume 1, §15.1 Simple Harmonic Motion", "https://openstax.org/books/university-physics-volume-1/pages/15-1-simple-harmonic-motion"],
  ["OpenStax, University Physics Volume 1, §15.2 Energy in Simple Harmonic Motion", "https://openstax.org/books/university-physics-volume-1/pages/15-2-energy-in-simple-harmonic-motion"],
  ["OpenStax, University Physics Volume 1, §15.3 Comparing Simple Harmonic Motion and Circular Motion", "https://openstax.org/books/university-physics-volume-1/pages/15-3-comparing-simple-harmonic-motion-and-circular-motion"],
] as const;

const FORMER_PAGES: Record<Tab, { layers: Layer[]; relation: Relation }> = {
  displacement: { layers: ["circle"], relation: "force" },
  force: { layers: ["force"], relation: "force" },
  period: { layers: [], relation: "system" },
  motion: { layers: ["velocity", "acceleration"], relation: "vmax" },
  energy: { layers: ["energy"], relation: "energy" },
};
const startOf = ({ m, k, A, theta }: SpringMotion) => ({ m, k, x0: A * Math.cos(theta), v0: -A * Math.sqrt(k / m) * Math.sin(theta) });

export default function SpringOscillatorLab({ locale = "zh-TW", share }: { locale?: Locale; share?: string | string[] }) {
  const copy = springCopy[locale];
  const tr = <T,>(zh: T, en: T) => (locale === "en" ? en : zh);
  const shared = useMemo(() => (typeof share === "string" ? decodeSpringShare(share) : null), [share]);
  // A link made on one of the former quantity pages opens that page's motion with its layers and relation.
  const legacy = shared?.view?.mode === "concepts" ? shared.view : null;
  const [experiment, setExperiment] = useState(() => (legacy ? experimentFrom([startOf(legacy.concept)]) : shared ? experimentFrom(shared.osc) : createExperiment()));
  const [layers, setLayers] = useState<Layer[]>(legacy ? FORMER_PAGES[legacy.tab].layers : shared?.layers ?? []);
  const [scales, setScales] = useState(shared?.scales ?? { v: 1, a: 5 });
  const [notice, setNotice] = useState<string>(share !== undefined && !shared ? copy.badShare : "");
  const [explain, setExplain] = useState(false);
  const [generation, setGeneration] = useState(0);
  useOperationListeners();
  useLinkedHighlight();

  const code = () => encodeSpringShare({
    osc: experiment.oscillators.map((o) => ({ m: o.m, k: o.k, x0: o.start.x, v0: o.start.v })),
    layers, scales,
  });
  const shareLink = async () => {
    const url = `${location.origin}${localizedPath(locale, "/spring-oscillator")}?s=${code()}`;
    history.replaceState(null, "", url);
    try { await navigator.clipboard.writeText(url); setNotice(copy.shared); } catch { setNotice(copy.copyFailed); }
  };
  const reset = () => {
    setExperiment(createExperiment()); setLayers([]); setScales({ v: 1, a: 5 });
    setNotice(""); setGeneration(generation + 1);
  };
  const other: Locale = locale === "en" ? "zh-TW" : "en";

  return (
    <LocaleCtx.Provider value={locale}>
      <main className="sx lab-c2 spring-lab" lang={locale === "en" ? "en" : "zh-Hant"}>
        <header className="sx-head">
          <div className="sx-brand">
            <Link href={localizedPath(locale, "/")} aria-label={copy.catalog}><span className="sx-mark-wide"><KakauLabMark /></span><span className="sx-mark-narrow"><KakauLabMark compact /></span></Link>
            <h1>{copy.title}</h1>
          </div>
          <nav aria-label={tr("頁面功能", "Page")}>
            <button type="button" className="sx-nav" aria-pressed={explain} aria-label={tr("解說", "Explain")} title={tr("解說", "Explain")} onClick={() => setExplain(!explain)}><CircleHelp size={18} aria-hidden /><span>{tr("解說", "Explain")}</span></button>
            {/* The other language is a full page load: the state travels in the address. */}
            <a className="sx-nav" href={localizedPath(other, "/spring-oscillator")} hrefLang={other === "en" ? "en" : "zh-Hant"} lang={other === "en" ? "en" : "zh-Hant"} aria-label={tr("English version", "中文版")}
              onClick={(event) => { event.preventDefault(); location.assign(`${localizedPath(other, "/spring-oscillator")}?s=${code()}`); }}>{tr("EN", "中")}</a>
            <button type="button" className="sx-nav" aria-label={copy.share} title={copy.share} onClick={() => void shareLink()}><Share2 size={18} aria-hidden /><span>{copy.share}</span></button>
            <button type="button" className="sx-nav" aria-label={copy.reset} title={copy.reset} onClick={reset}><RotateCcw size={18} aria-hidden /><span>{copy.reset}</span></button>
            <SettingsMenu />
            <ThemeToggle locale={locale} mono />
          </nav>
        </header>

        <ExplainRoot on={explain}>
          <Explore key={generation} experiment={experiment} setExperiment={setExperiment} layers={layers} setLayers={setLayers} scales={scales} setScales={setScales} notice={notice} setNotice={setNotice} initialRelation={legacy ? FORMER_PAGES[legacy.tab].relation : undefined} />

          <details className="sx-theory">
            <summary>{copy.theory}</summary>
            {typeset(<div>{copy.theoryText.map((text) => <p key={text}>{text}</p>)}</div>)}
            <p data-testid="model-version">{tr("模型版本", "Model version")}：<code>{SHM_MODEL_VERSION}</code></p>
            <p>{tr("參考來源", "References")}</p>
            <ul>{REFERENCES.map(([name, url]) => <li key={url}><a href={url} rel="noreferrer" target="_blank">{name}</a></li>)}</ul>
          </details>
        </ExplainRoot>
      </main>
    </LocaleCtx.Provider>
  );
}
