"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CircleHelp, Hand, RotateCcw, Ruler, Share2 } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import Concepts from "@/components/spring-oscillator/Concepts";
import Explore from "@/components/spring-oscillator/Explore";
import { springCopy } from "@/components/spring-oscillator/copy";
import { ExplainRoot } from "@/components/spring-oscillator/ported/explain";
import { useLinkedHighlight } from "@/components/spring-oscillator/ported/linked";
import { LocaleCtx } from "@/components/spring-oscillator/ported/locale";
import { useOperationListeners } from "@/components/spring-oscillator/ported/operation";
import { typeset } from "@/components/spring-oscillator/ported/typeset";
import { SettingsMenu } from "@/components/spring-oscillator/settings";
import { localizedPath, type Locale } from "@/lib/i18n";
import { SHM_MODEL_VERSION } from "@/lib/science/springOscillator";
import { initialConcept } from "@/models/spring-concept";
import { createExperiment, experimentFrom } from "@/models/spring-oscillator";
import { decodeSpringShare, encodeSpringShare, type Layer, type Mode, type Tab } from "@/models/spring-oscillator-serialization";

const REFERENCES = [
  ["OpenStax, University Physics Volume 1, §15.1 Simple Harmonic Motion", "https://openstax.org/books/university-physics-volume-1/pages/15-1-simple-harmonic-motion"],
  ["OpenStax, University Physics Volume 1, §15.2 Energy in Simple Harmonic Motion", "https://openstax.org/books/university-physics-volume-1/pages/15-2-energy-in-simple-harmonic-motion"],
  ["OpenStax, University Physics Volume 1, §15.3 Comparing Simple Harmonic Motion and Circular Motion", "https://openstax.org/books/university-physics-volume-1/pages/15-3-comparing-simple-harmonic-motion-and-circular-motion"],
] as const;

export default function SpringOscillatorLab({ locale = "zh-TW", share }: { locale?: Locale; share?: string | string[] }) {
  const copy = springCopy[locale];
  const tr = <T,>(zh: T, en: T) => (locale === "en" ? en : zh);
  const shared = useMemo(() => (typeof share === "string" ? decodeSpringShare(share) : null), [share]);
  const [experiment, setExperiment] = useState(() => (shared ? experimentFrom(shared.osc) : createExperiment()));
  const [layers, setLayers] = useState<Layer[]>(shared?.layers ?? []);
  const [scales, setScales] = useState(shared?.scales ?? { v: 1, a: 5 });
  const [mode, setMode] = useState<Mode>(shared?.view?.mode ?? "explore");
  const [tab, setTab] = useState<Tab>(shared?.view?.tab ?? "displacement");
  const [concept, setConcept] = useState(shared?.view?.concept ?? initialConcept);
  const [conceptPlaying, setConceptPlaying] = useState(false);
  const [notice, setNotice] = useState<string>(share !== undefined && !shared ? copy.badShare : "");
  const [explain, setExplain] = useState(false);
  const [generation, setGeneration] = useState(0);
  useOperationListeners();
  useLinkedHighlight();

  const code = () => encodeSpringShare({
    osc: experiment.oscillators.map((o) => ({ m: o.m, k: o.k, x0: o.start.x, v0: o.start.v })),
    layers, scales, view: { mode, tab, concept },
  });
  const shareLink = async () => {
    const url = `${location.origin}${localizedPath(locale, "/spring-oscillator")}?s=${code()}`;
    history.replaceState(null, "", url);
    try { await navigator.clipboard.writeText(url); setNotice(copy.shared); } catch { setNotice(copy.copyFailed); }
  };
  const reset = () => {
    setExperiment(createExperiment()); setConcept(initialConcept); setConceptPlaying(false); setLayers([]); setScales({ v: 1, a: 5 });
    setNotice(""); setGeneration(generation + 1);
  };
  const choose = (next: Mode) => {
    setMode(next);
    setConceptPlaying(false);
    setExperiment((e) => (e.playing ? { ...e, playing: false } : e));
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
            {/* The other language is a full page load: the state travels in the address. */}
            <a className="sx-nav" href={localizedPath(other, "/spring-oscillator")} hrefLang={other === "en" ? "en" : "zh-Hant"} lang={other === "en" ? "en" : "zh-Hant"} aria-label={tr("English version", "中文版")}
              onClick={(event) => { event.preventDefault(); location.assign(`${localizedPath(other, "/spring-oscillator")}?s=${code()}`); }}>{tr("EN", "中")}</a>
            <button type="button" className="sx-nav" aria-label={copy.share} title={copy.share} onClick={() => void shareLink()}><Share2 size={18} aria-hidden /><span>{copy.share}</span></button>
            <button type="button" className="sx-nav" aria-label={copy.reset} title={copy.reset} onClick={reset}><RotateCcw size={18} aria-hidden /><span>{copy.reset}</span></button>
            <ThemeToggle locale={locale} />
          </nav>
        </header>

        <ExplainRoot on={explain}>
          <div className="sx-modes">
            <div className="sx-seg sx-mode" role="group" aria-label={tr("模式", "Mode")}>
              <button type="button" aria-pressed={mode === "concepts"} onClick={() => choose("concepts")}><Ruler size={18} aria-hidden />{tr("認識物理量", "Quantities")}</button>
              <button type="button" aria-pressed={mode === "explore"} onClick={() => choose("explore")}><Hand size={18} aria-hidden />{tr("自由探索", "Explore")}</button>
            </div>
            <button type="button" className="sx-btn" aria-pressed={explain} onClick={() => setExplain(!explain)}><CircleHelp size={18} aria-hidden />{tr("解說", "Explain")}</button>
            <SettingsMenu />
          </div>
          {mode === "concepts" && notice && <p className="spring-status" role="status">{notice}</p>}
          {mode === "concepts"
            ? <Concepts key={generation} concept={concept} setConcept={setConcept} tab={tab} setTab={setTab} playing={conceptPlaying} setPlaying={setConceptPlaying} scales={scales} setScales={setScales} />
            : <Explore key={generation} experiment={experiment} setExperiment={setExperiment} layers={layers} setLayers={setLayers} scales={scales} setScales={setScales} notice={notice} setNotice={setNotice} />}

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
