"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { House, Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react";
import PeriodicShell from "@/components/periodic/PeriodicShell";
import { Note, Term } from "@/components/periodic/explain";
import { useLocale, useT } from "@/components/circular-motion/explore/locale";
import type { Locale } from "@/lib/i18n";
import { AIR_RANGE_NM, SPECTRUM_MODEL_VERSION, airWavelength, energyOf, photonConvert, seriesLimitEnergy, spectralLine } from "@/lib/science/hydrogenSpectrum";
import {
  MAX_UPPER, SERIES, crowdedFrom, initialSpectrumState, lineName, magnification, selectSeries, selectUpper, showWholeSeries, zoomStep, zoomToLimit, type Axis, type Process, type SpectrumState,
} from "@/models/hydrogen-spectrum";
import { decodeSpectrumShare, encodeSpectrumShare, isOtherVersion } from "@/models/hydrogen-spectrum-serialization";
import { GLOSSARY } from "./glossary";
import LevelView from "./LevelView";
import { rich } from "./math";
import SpectrumView, { CROWDED_PX, Overview } from "./SpectrumView";
import { regionText, signed, useSize, type Tr, type Update } from "./shared";
import { references, theory } from "./theory";
import styles from "./HydrogenSpectrumLab.module.css";

export default function HydrogenSpectrumLab({ locale = "zh-TW", share }: { locale?: Locale; share?: string | string[] }) {
  const [shared] = useState(() => (typeof share === "string" ? decodeSpectrumShare(share) : null));
  const [state, setState] = useState(shared ?? initialSpectrumState);
  const tr: Tr = (zh, en) => (locale === "en" ? en : zh);
  return (
    <PeriodicShell
      locale={locale}
      path="/chemistry/hydrogen-spectrum"
      className={styles.lab}
      title={tr("氫原子光譜探索器", "Hydrogen Spectrum Explorer")}
      encode={() => encodeSpectrumShare(state)}
      badShare={share !== undefined && !shared}
      notices={{
        shared: tr("已複製分享連結（含選取的譜線、橫軸、過程與縮放）。", "Link copied (with the selected line, axis, process and zoom)."),
        bad: typeof share === "string" && isOtherVersion(share)
          ? tr("這個連結由其他版本的模型建立，數值可能不同，因此沒有套用；已改用預設設定。", "This link was made with another version of the model, whose values may differ, so it was not applied; showing the default setup.")
          : undefined,
      }}
      onReset={() => {
        setState(initialSpectrumState());
        history.replaceState(null, "", location.pathname);
      }}
      glossary={GLOSSARY}
      theory={{ paragraphs: theory(tr), version: SPECTRUM_MODEL_VERSION, references: references(tr) }}
    >
      <Workspace state={state} update={setState} />
    </PeriodicShell>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: ReadonlyArray<{ value: T; text: string; short?: string }>; onChange: (value: T) => void }) {
  return (
    <div className={`sx-seg ${styles.choice}`} role="group" aria-label={label}>
      {options.map(({ value: option, text, short }) => (
        <button key={option} type="button" aria-pressed={option === value} aria-label={short && text} onClick={() => onChange(option)}>
          {short ? <><span className={styles.long}>{text}</span><span className={styles.short}>{short}</span></> : text}
        </button>
      ))}
    </div>
  );
}

/** An icon button, named the same way for the eye (tooltip) and for a screen reader. */
const Tool = ({ label, className = "", children, ...rest }: { label: string; className?: string; disabled?: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" className={`sx-btn ${styles.tool} ${className}`} aria-label={label} title={label} {...rest}>{children}</button>
);

/** Fills the window, and the screen where the browser allows it: the behaviour of the figures in the periodic labs. */
function useFull() {
  const [full, setFull] = useState(false);
  const leave = useCallback(() => {
    setFull(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }, []);
  useEffect(() => {
    if (!full) return;
    // An open explanation takes the first Escape.
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".sx-explain")) leave(); };
    const changed = () => { if (!document.fullscreenElement) setFull(false); };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", key, true);
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("fullscreenchange", changed);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, [full, leave]);
  const enter = () => {
    setFull(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  };
  return { full, enter, leave };
}

function Workspace({ state, update }: { state: SpectrumState; update: Update }) {
  const tr = useT();
  const locale = useLocale();
  const { full, enter, leave } = useFull();
  const [stripRef, { width }] = useSize<HTMLDivElement>();
  const spectrum = useRef<HTMLElement>(null);
  const { lower, upper, process, axis } = state;
  const line = spectralLine(upper, lower);
  const next = upper < MAX_UPPER ? spectralLine(upper + 1, lower) : null;
  const limit = photonConvert(seriesLimitEnergy(lower));
  const air = airWavelength(line.wavelength);
  const name = lineName(line);
  const series = SERIES[lower - 1];
  const scale = magnification(state);
  const zoomed = scale >= 1.01;
  const crowded = width ? crowdedFrom(state, width, CROWDED_PX) : MAX_UPPER;
  const emission = process === "emission";

  // Enough digits that neighbouring levels print differently, and that the printed subtraction can be checked.
  const digits = upper > 9 ? 4 : 3;
  const [high, low, photon] = [energyOf(upper), energyOf(lower), line.photonEnergy].map((e) => Number(e.toFixed(digits)));
  const exact = Math.abs(high - low - photon) < 10 ** -digits / 2;
  const nm = (value: number) => value.toFixed(upper > 15 ? 3 : 2);

  /** Puts the present view in the address bar, so that the Back button returns to it. */
  const keepInAddress = () => history.replaceState(null, "", `${location.pathname}?s=${encodeSpectrumShare(state)}`);
  /** The button just pressed may be gone or disabled now; the keyboard carries on from the spectrum. */
  const toSpectrum = () => spectrum.current?.querySelector<SVGElement>("[role=slider]")?.focus({ preventScroll: true });

  // Beside the readout where there is room, otherwise after the one-screen workspace.
  const details = (
    <>
      <dl className={styles.facts}>
        <div><dt>{tr("與下一條的距離", "To the next line")}</dt><dd>{next ? `${(line.wavelength - next.wavelength).toFixed(3)} nm` : "—"}</dd></div>
        <div><dt>{tr(<>與<Term k="limit">系限</Term> {limit.toFixed(2)} nm 的距離</>, <>To the <Term k="limit">series limit</Term>, {limit.toFixed(2)} nm</>)}</dt><dd>{(line.wavelength - limit).toFixed(3)} nm</dd></div>
        <div><dt><Term k="air">{tr("空氣中的波長", "Wavelength in air")}</Term></dt><dd>{air ? `${nm(air)} nm` : tr(`只列 ${AIR_RANGE_NM[0]}–${AIR_RANGE_NM[1]} nm`, `${AIR_RANGE_NM[0]}–${AIR_RANGE_NM[1]} nm only`)}</dd></div>
      </dl>
      <p className={styles.note}>{emission
        ? rich(tr(`電子由 {n} = ${upper} 降到 {n} = ${lower}，原子放出一個光子。`, `The electron drops from {n} = ${upper} to {n} = ${lower} and the atom emits one photon.`))
        : rich(tr(`原子吸收一個光子，電子由 {n} = ${lower} 升到 {n} = ${upper}。`, `The atom absorbs one photon and the electron rises from {n} = ${lower} to {n} = ${upper}. `)
          + (lower > 1 ? tr(`原子要先處在 {n} = ${lower}；室溫下的氫原子幾乎都在 {n} = 1。`, `It must start in {n} = ${lower}; at room temperature nearly all hydrogen atoms are in {n} = 1.`) : ""))}</p>
      <p className={styles.note}>{tr(<><Term k="spectrum">譜線</Term>只標示位置；粗細、高度與顏色深淺都不代表<Term k="intensity">強度</Term>。</>, <><Term k="spectrum">Lines</Term> show position only; their width, height and depth of colour do not mean <Term k="intensity">intensity</Term>.</>)}</p>
      <p className={styles.note}><Link href="/chemistry/orbitals" hrefLang="zh-Hant" onClick={keepInAddress}>{rich(tr("看 {n} = 1 到 3 的軌域形狀 →", "See the orbital shapes for {n} = 1 to 3 (in Chinese) →"))}</Link></p>
    </>
  );

  return (
    <>
      <Note>
        <span className={styles.terms}>
          <span>{tr("點有虛線的詞看說明：", "Select an underlined term:")}</span>
          <Term k="spectrum">{tr("譜線", "Line")}</Term><Term k="level">{tr("能階", "Level")}</Term><Term k="series">{tr("譜系", "Series")}</Term><Term k="limit">{tr("系限", "Limit")}</Term><Term k="ionised">{tr("游離", "Ionisation")}</Term><Term k="emission">{tr("放射", "Emission")}</Term><Term k="absorption">{tr("吸收", "Absorption")}</Term><Term k="reducedMass">{tr("約化質量", "Reduced mass")}</Term>
        </span>
      </Note>
      <div className={styles.workspace} data-full={full || undefined} data-testid="workspace">
        <section ref={spectrum} className={styles.spectrum} aria-labelledby="spectrum-title">
          <div className={styles.seriesRow}>
            <h2 id="spectrum-title">{tr("光譜", "Spectrum")}</h2>
            <div className={`sx-seg ${styles.series}`} role="group" aria-label={tr("光譜系列（較低能階）", "Series (lower level)")}>
              {SERIES.map((entry) => (
                <button key={entry.lower} type="button" aria-pressed={entry.lower === lower} aria-label={tr(`${entry.name}系，較低能階 n = ${entry.lower}`, `${entry.latin} series, lower level n = ${entry.lower}`)} onClick={() => update((s) => selectSeries(s, entry.lower))}>
                  <span>{tr<string>(entry.name, entry.latin)}</span><small>{rich(`{n} = ${entry.lower}`)}</small>
                </button>
              ))}
            </div>
            <Tool label={full ? tr("離開全螢幕", "Exit full screen") : tr("全螢幕", "Full screen")} onClick={full ? leave : enter} className={styles.fullButton}>{full ? <Minimize2 size={20} aria-hidden /> : <Maximize2 size={20} aria-hidden />}</Tool>
          </div>
          <Overview state={state} update={update} />
          <div className={styles.tools} data-zoomed={zoomed || undefined}>
            <Choice<Axis> label={tr("橫軸", "Horizontal axis")} value={axis} onChange={(value) => update((s) => ({ ...s, axis: value }))}
              options={[{ value: "wavelength", text: tr("真空波長", "Vacuum wavelength"), short: tr("真空波長", "Wavelength") }, { value: "energy", text: tr("光子能量", "Photon energy"), short: tr("光子能量", "Energy") }]} />
            <div className={styles.zoom}>
              {crowded < MAX_UPPER - 8
                ? <button type="button" className={`sx-btn ${styles.limitButton}`} aria-label={tr(`放大 n ≥ ${crowded}`, `Zoom to n ≥ ${crowded}`)} onClick={() => { update((s) => zoomToLimit(s, crowded)); toSpectrum(); }}><span className={styles.long}>{tr("放大", "Zoom to")}</span> <span>{rich(`{n} ≥ ${crowded}`)}</span></button>
                : <span className={styles.densest}>{rich(tr(`{n} > ${MAX_UPPER} 不逐條列出`, `{n} > ${MAX_UPPER} not listed`))}</span>}
              <Tool label={tr("縮小", "Zoom out")} disabled={!zoomed} className={styles.whenZoomed} onClick={() => update((s) => zoomStep(s, 0.5))}><ZoomOut size={20} aria-hidden /></Tool>
              <span className={styles.scale} data-testid="scale">{zoomed ? `×${scale < 10 ? scale.toFixed(1) : scale.toFixed(0)}` : tr("全系", "All")}</span>
              <Tool label={tr("放大", "Zoom in")} onClick={() => update((s) => zoomStep(s, 2))}><ZoomIn size={20} aria-hidden /></Tool>
              <Tool label={tr("回到整個譜系", "Show the whole series")} disabled={!zoomed} className={styles.whenZoomed} onClick={() => { update(showWholeSeries); toSpectrum(); }}><House size={20} aria-hidden /></Tool>
            </div>
          </div>
          <div ref={stripRef} className={`${styles.canvas} ${styles.detailBox}`}><SpectrumView state={state} update={update} /></div>
        </section>

        <section className={`${styles.canvas} ${styles.levelPanel}`} aria-label={tr("能階圖", "Level diagram")}>
          <LevelView state={state} update={update} />
        </section>

        <section className={styles.readout} aria-label={tr("選取的躍遷", "Selected transition")}>
          <div className={styles.transition}>
            <h2 data-testid="transition">{name && <span>{name}</span>} {rich(`{n} = ${emission ? upper : lower} → ${emission ? lower : upper}`)}</h2>
            <p data-testid="region">{tr(`${series.name}系（${series.latin}）・${regionText(line, tr)}`, `${series.latin} series · ${regionText(line, tr)}`)}</p>
          </div>
          <div className={styles.steps}>
            <button type="button" className="sx-btn" disabled={upper <= lower + 1} onClick={() => update((s) => selectUpper(s, s.upper - 1))} aria-label={tr(`較低的上能階，n = ${upper - 1}`, `Lower upper level, n = ${upper - 1}`)}>{rich("{n} − 1")}</button>
            <button type="button" className="sx-btn" disabled={!next} onClick={() => update((s) => selectUpper(s, s.upper + 1))} aria-label={tr(`較高的上能階，n = ${upper + 1}`, `Higher upper level, n = ${upper + 1}`)}>{rich("{n} + 1")}</button>
          </div>
          <Choice<Process> label={tr("過程", "Process")} value={process} options={[{ value: "emission", text: tr("放射", "Emission") }, { value: "absorption", text: tr("吸收", "Absorption") }]} onChange={(value) => update((s) => ({ ...s, process: value }))} />
          <p className={styles.equation} data-testid="equation">
            <span>{rich(`{E}_[${upper}] − {E}_[${lower}]`)}</span> <span>= {signed(high, digits)} − (−{Math.abs(low).toFixed(digits)})</span> <strong>{exact ? "=" : "≈"} {photon.toFixed(digits)} eV</strong>
          </p>
          <dl className={styles.photon} data-locale={locale}>
            <div><dt><Term k="photon">{tr("光子能量", "Photon energy")}</Term> <span className={styles.definition}>{rich("{E}")}</span></dt><dd data-testid="energy">{photon.toFixed(digits)} <small>eV</small></dd></div>
            <div><dt><Term k="frequency">{tr("頻率", "Frequency")}</Term> <span className={styles.definition}>{rich("{f} = {E}/{h}")}</span></dt><dd data-testid="frequency">{(line.frequency / 1e12).toFixed(line.frequency > 1e15 ? 0 : 1)} <small>THz</small></dd></div>
            <div><dt><Term k="wavelength">{tr("真空波長", "Wavelength")}</Term> <span className={styles.definition}>{rich("{λ} = {c}/{f}")}</span></dt><dd data-testid="wavelength">{nm(line.wavelength)} <small>nm</small></dd></div>
          </dl>
          <div className={styles.beside}>{details}</div>
        </section>
      </div>
      <div className={styles.below}>{details}</div>
    </>
  );
}
