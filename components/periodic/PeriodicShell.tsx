"use client";

// The page frame of the periodic-motion labs, after SpringOscillatorLab: header, modes, explanation, theory.
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { CircleHelp, Hand, RotateCcw, Ruler, Share2 } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import { LocaleCtx } from "@/components/circular-motion/explore/locale";
import { useLinkedHighlight } from "@/components/spring-oscillator/ported/linked";
import { useOperationListeners } from "@/components/spring-oscillator/ported/operation";
import { typeset } from "@/components/spring-oscillator/ported/typeset";
import { localizedPath, type Locale } from "@/lib/i18n";
import { ExplainRoot, type Glossary } from "./explain";

export type Mode = "concepts" | "explore";

export interface PeriodicShellProps {
  locale: Locale;
  /** e.g. "/rotating-disk" */
  path: string;
  /** Extra class on <main>, e.g. "disk-lab". */
  className?: string;
  title: string;
  mode: Mode;
  onMode: (mode: Mode) => void;
  /** The starting setup as the `s` parameter. */
  encode: () => string;
  /** An `s` parameter was given and could not be read. */
  badShare?: boolean;
  onReset: () => void;
  glossary: Glossary;
  /** Rendered at the end of the mode row (a settings menu). */
  settings?: ReactNode;
  theory: { paragraphs: string[]; version: string; references: readonly (readonly [name: string, url: string])[] };
  children: ReactNode;
}

export default function PeriodicShell(props: PeriodicShellProps) {
  const { locale, path, title, mode, onMode, encode, theory } = props;
  const tr = <T,>(zh: T, en: T) => (locale === "en" ? en : zh);
  const [explain, setExplain] = useState(false);
  const [notice, setNotice] = useState<"" | "shared" | "failed" | "bad">(props.badShare ? "bad" : "");
  useOperationListeners();
  useLinkedHighlight();

  const address = (l: Locale) => `${localizedPath(l, path)}?s=${encodeURIComponent(encode())}`;
  const share = async () => {
    const url = `${location.origin}${address(locale)}`;
    history.replaceState(null, "", url);
    try { await navigator.clipboard.writeText(url); setNotice("shared"); } catch { setNotice("failed"); }
  };
  const other: Locale = locale === "en" ? "zh-TW" : "en";
  const otherLang = other === "en" ? "en" : "zh-Hant";
  const messages = {
    "": "",
    shared: tr("已複製分享連結（含目前的起始設定）。", "Link copied (with the current starting setup)."),
    failed: tr("無法複製；請直接複製網址列。", "Could not copy; copy the address bar instead."),
    bad: tr("分享連結無法讀取，已改用預設設定。", "The shared link could not be read; showing the default setup."),
  };

  return (
    <LocaleCtx.Provider value={locale}>
      <main className={`sx lab-c2 ${props.className ?? ""}`} lang={locale === "en" ? "en" : "zh-Hant"}>
        <header className="sx-head">
          <div className="sx-brand">
            <Link href={localizedPath(locale, "/")} aria-label={tr("模型目錄", "Model catalog")}><span className="sx-mark-wide"><KakauLabMark /></span><span className="sx-mark-narrow"><KakauLabMark compact /></span></Link>
            <h1>{title}</h1>
          </div>
          <nav aria-label={tr("頁面功能", "Page")}>
            {/* The other language is a full page load: the setup travels in the address. */}
            <a className="sx-nav" href={localizedPath(other, path)} hrefLang={otherLang} lang={otherLang} aria-label={tr("English version", "中文版")}
              onClick={(event) => { event.preventDefault(); location.assign(address(other)); }}>{tr("EN", "中")}</a>
            <button type="button" className="sx-nav" aria-label={tr("分享", "Share")} title={tr("分享", "Share")} onClick={() => void share()}><Share2 size={18} aria-hidden /><span>{tr("分享", "Share")}</span></button>
            <button type="button" className="sx-nav" aria-label={tr("重設", "Reset")} title={tr("重設", "Reset")} onClick={() => { setNotice(""); props.onReset(); }}><RotateCcw size={18} aria-hidden /><span>{tr("重設", "Reset")}</span></button>
            <ThemeToggle locale={locale} />
          </nav>
        </header>

        <ExplainRoot on={explain} glossary={props.glossary}>
          <div className="sx-modes">
            <div className="sx-seg sx-mode" role="group" aria-label={tr("模式", "Mode")}>
              <button type="button" aria-pressed={mode === "concepts"} onClick={() => onMode("concepts")}><Ruler size={18} aria-hidden />{tr("認識物理量", "Quantities")}</button>
              <button type="button" aria-pressed={mode === "explore"} onClick={() => onMode("explore")}><Hand size={18} aria-hidden />{tr("自由探索", "Explore")}</button>
            </div>
            <button type="button" className="sx-btn" aria-pressed={explain} onClick={() => setExplain(!explain)}><CircleHelp size={18} aria-hidden />{tr("解說", "Explain")}</button>
            {props.settings}
          </div>
          <p className="sx-muted" role="status" data-testid="share-status">{messages[notice]}</p>
          {props.children}

          <details className="sx-theory">
            <summary>{tr("模型假設、限制與參考來源", "Model assumptions, limits and references")}</summary>
            {typeset(<div>{theory.paragraphs.map((text) => <p key={text}>{text}</p>)}</div>)}
            <p data-testid="model-version">{tr("模型版本", "Model version")}：<code>{theory.version}</code></p>
            <p>{tr("參考來源", "References")}</p>
            <ul>{theory.references.map(([name, url]) => <li key={url}><a href={url} rel="noreferrer" target="_blank">{name}</a></li>)}</ul>
          </details>
        </ExplainRoot>
      </main>
    </LocaleCtx.Provider>
  );
}
