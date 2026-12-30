"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleHelp, Minus, Plus, RotateCcw, Share2 } from "lucide-react";
import KakauLabMark from "@/components/KakauLabMark";
import ThemeToggle from "@/components/ThemeToggle";
import { ExplainRoot, Term } from "@/components/periodic/explain";
import { AIR_RANGE_NM, BINDING_ENERGY_EV, airWavelength, energyOf, photonConvert, seriesLimitEnergy, spectralLine } from "@/lib/science/hydrogenSpectrum";
import {
  MAX_UPPER, SERIES, crowdedFrom, initialSpectrumState, lineName, magnification, selectSeries, selectUpper, seriesWindow, zoomAt, zoomToLimit, type Axis, type Process,
} from "@/models/hydrogen-spectrum";
import { decodeSpectrumShare, encodeSpectrumShare } from "@/models/hydrogen-spectrum-serialization";
import { GLOSSARY } from "./glossary";
import LevelView from "./LevelView";
import SpectrumView, { CROWDED_PX, Overview } from "./SpectrumView";
import { signed, useSize } from "./shared";
import styles from "./HydrogenSpectrumLab.module.css";

const NOTICES = {
  none: "",
  shared: "已複製分享連結（含選取的譜線、橫軸、過程與縮放）。",
  uncopied: "無法複製；請直接複製網址列。",
  bad: "分享連結無法讀取，已改用預設設定。",
} as const;
const REGION = { ultraviolet: "紫外線", visible: "可見光", infrared: "紅外線" } as const;
const REFERENCES = [
  ["NIST Handbook of Basic Atomic Spectroscopic Data：氫的強譜線", "https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2.htm"],
  ["NIST CODATA：Rydberg constant", "https://physics.nist.gov/cgi-bin/cuu/Value?ryd"],
  ["NIST CODATA：electron-proton mass ratio", "https://physics.nist.gov/cgi-bin/cuu/Value?mesmp"],
] as const;

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: ReadonlyArray<readonly [T, string]>; onChange: (value: T) => void }) {
  return (
    <div className={styles.choice} role="group" aria-label={label}>
      {options.map(([option, text]) => <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{text}</button>)}
    </div>
  );
}

export default function HydrogenSpectrumLab({ share }: { share?: string | string[] }) {
  const [shared] = useState(() => (typeof share === "string" ? decodeSpectrumShare(share) : null));
  const [state, setState] = useState(shared ?? initialSpectrumState);
  const [notice, setNotice] = useState<keyof typeof NOTICES>(share !== undefined && !shared ? "bad" : "none");
  const [explain, setExplain] = useState(false);
  const [stripRef, { width }] = useSize<HTMLDivElement>();
  const { lower, upper, process, axis } = state;
  const line = spectralLine(upper, lower);
  const next = upper < MAX_UPPER ? spectralLine(upper + 1, lower) : null;
  const limit = photonConvert(seriesLimitEnergy(lower));
  const air = airWavelength(line.wavelength);
  const name = lineName(line);
  const series = SERIES[lower - 1];
  const scale = magnification(state);
  const crowded = width ? crowdedFrom(state, width, CROWDED_PX) : MAX_UPPER;
  const middle = (state.window.min + state.window.max) / 2;

  // Enough digits that neighbouring levels print differently, and that the printed subtraction can be checked.
  const digits = upper > 9 ? 4 : 3;
  const [high, low, photon] = [energyOf(upper), energyOf(lower), line.photonEnergy].map((e) => Number(e.toFixed(digits)));
  const exact = Math.abs(high - low - photon) < 10 ** -digits / 2;
  const nm = (value: number) => value.toFixed(upper > 15 ? 3 : 2);
  const emission = process === "emission";

  /** Puts the present view in the address bar, so that a copied link or the Back button returns to it. */
  const keepInAddress = () => {
    const url = `${location.origin}${location.pathname}?s=${encodeSpectrumShare(state)}`;
    history.replaceState(null, "", url);
    return url;
  };
  const copyLink = async () => {
    const url = keepInAddress();
    try {
      await navigator.clipboard.writeText(url);
      setNotice("shared");
    } catch {
      setNotice("uncopied");
    }
  };
  const reset = () => {
    setState(initialSpectrumState());
    setNotice("none");
    history.replaceState(null, "", location.pathname);
  };

  // Beside the readout where there is room, otherwise after the one-screen workspace.
  const details = (
    <>
      <dl className={styles.facts}>
        <div><dt>與下一條的距離</dt><dd>{next ? `${(line.wavelength - next.wavelength).toFixed(3)} nm` : "—"}</dd></div>
        <div><dt>與<Term k="limit">系限</Term> {limit.toFixed(2)} nm 的距離</dt><dd>{(line.wavelength - limit).toFixed(3)} nm</dd></div>
        <div><dt><Term k="air">空氣中的波長</Term></dt><dd>{air ? `${nm(air)} nm` : `${AIR_RANGE_NM[0]}–${AIR_RANGE_NM[1]} nm 以外不列`}</dd></div>
      </dl>
      <p className={styles.note}>{emission
        ? `電子由 n = ${upper} 降到 n = ${lower}，原子放出一個光子。`
        : `原子吸收一個光子，電子由 n = ${lower} 升到 n = ${upper}。${lower > 1 ? `原子要先處在 n = ${lower}；室溫下的氫原子幾乎都在 n = 1。` : ""}`}</p>
      <p className={styles.note}><Term k="spectrum">譜線</Term>只標示位置；粗細、高度與顏色深淺都不代表<Term k="intensity">強度</Term>。</p>
      <p className={styles.note}><Link href="/chemistry/orbitals" onClick={keepInAddress}>看 n = 1 到 3 的軌域形狀 →</Link></p>
    </>
  );

  return (
    <main className={`lab-c2 ${styles.lab}`} lang="zh-Hant">
      <header className={styles.head}>
        <Link href="/" aria-label="模型目錄"><KakauLabMark compact /></Link>
        <h1>氫原子光譜探索器<small>原型</small></h1>
        <nav aria-label="頁面功能">
          <button type="button" aria-pressed={explain} aria-label="解說" title="解說" onClick={() => setExplain(!explain)}><CircleHelp size={18} aria-hidden /><span>解說</span></button>
          <button type="button" aria-label="分享" title="分享" onClick={() => void copyLink()}><Share2 size={18} aria-hidden /><span>分享</span></button>
          <button type="button" aria-label="重設" title="重設" onClick={reset}><RotateCcw size={18} aria-hidden /></button>
          <ThemeToggle />
        </nav>
      </header>

      <ExplainRoot on={explain} glossary={GLOSSARY}>
      <p className={styles.message} role="status">{NOTICES[notice]}</p>
      {explain && (
        <p className={styles.explainBar}>點有虛線的詞看說明：<Term k="spectrum">譜線</Term><Term k="level">能階</Term><Term k="series">譜系</Term><Term k="limit">系限</Term><Term k="ionised">游離</Term><Term k="emission">放射</Term><Term k="absorption">吸收</Term><Term k="reducedMass">約化質量</Term></p>
      )}

      <div className={styles.workspace}>
        <section className={styles.spectrum} aria-labelledby="spectrum-title">
          <div className={styles.seriesRow}>
            <h2 id="spectrum-title">光譜</h2>
            <div className={styles.series} role="group" aria-label="光譜系列（較低能階）">
              {SERIES.map((entry) => (
                <button key={entry.lower} type="button" aria-pressed={entry.lower === lower} aria-label={`${entry.name}系，較低能階 n = ${entry.lower}`} onClick={() => setState((s) => selectSeries(s, entry.lower))}>
                  <span>{entry.name}</span><small>n = {entry.lower}</small>
                </button>
              ))}
            </div>
          </div>
          <Overview state={state} update={setState} />
          <div className={styles.tools}>
            <Choice<Axis> label="橫軸" value={axis} options={[["wavelength", "真空波長"], ["energy", "光子能量"]]} onChange={(value) => setState((s) => ({ ...s, axis: value }))} />
            <div className={styles.zoom}>
              {crowded < MAX_UPPER - 8
                ? <button type="button" className={styles.limitButton} onClick={() => setState((s) => zoomToLimit(s, crowded))}>放大 n ≥ {crowded}</button>
                : <span className={styles.densest}>n &gt; {MAX_UPPER} 不逐條列出</span>}
              <button type="button" aria-label="縮小" disabled={scale < 1.01} onClick={() => setState((s) => zoomAt(s, 0.5, middle))}><Minus size={18} aria-hidden /></button>
              <button type="button" className={styles.scale} aria-label={`放大 ${scale.toFixed(1)} 倍，回到整個譜系`} disabled={scale < 1.01} onClick={() => setState((s) => ({ ...s, window: seriesWindow(s.lower) }))}>{scale < 1.01 ? "全系" : `×${scale < 10 ? scale.toFixed(1) : scale.toFixed(0)}`}</button>
              <button type="button" aria-label="放大" onClick={() => setState((s) => {
                const { min, max } = s.window;
                return zoomAt(s, 2, line.photonEnergy >= min && line.photonEnergy <= max ? line.photonEnergy : middle);
              })}><Plus size={18} aria-hidden /></button>
            </div>
          </div>
          <div ref={stripRef} className={styles.detailBox}><SpectrumView state={state} update={setState} /></div>
        </section>

        <section className={styles.levelPanel} aria-label="能階圖">
          <LevelView state={state} update={setState} />
        </section>

        <section className={styles.readout} aria-label="選取的躍遷">
          <div className={styles.transition}>
            <h2 data-testid="transition">{name && <span>{name}</span>} n = {emission ? upper : lower} → {emission ? lower : upper}</h2>
            <p>{series.name}系（{series.latin}）・{REGION[line.region]}</p>
          </div>
          <div className={styles.steps}>
            <button type="button" disabled={upper <= lower + 1} onClick={() => setState((s) => selectUpper(s, s.upper - 1))} aria-label={`較低的上能階，n = ${upper - 1}`}>n − 1</button>
            <button type="button" disabled={!next} onClick={() => setState((s) => selectUpper(s, s.upper + 1))} aria-label={`較高的上能階，n = ${upper + 1}`}>n + 1</button>
          </div>
          <Choice<Process> label="過程" value={process} options={[["emission", "放射"], ["absorption", "吸收"]]} onChange={(value) => setState((s) => ({ ...s, process: value }))} />
          <p className={styles.equation} data-testid="equation">
            <span>E<sub>{upper}</sub> − E<sub>{lower}</sub></span> <span>= {signed(high, digits)} − (−{Math.abs(low).toFixed(digits)})</span> <strong>{exact ? "=" : "≈"} {photon.toFixed(digits)} eV</strong>
          </p>
          <dl className={styles.photon}>
            <div><dt><Term k="photon">光子能量</Term> E</dt><dd data-testid="energy">{photon.toFixed(digits)} <small>eV</small></dd></div>
            <div><dt><Term k="frequency">頻率</Term> f = E/h</dt><dd data-testid="frequency">{(line.frequency / 1e12).toFixed(line.frequency > 1e15 ? 0 : 1)} <small>THz</small></dd></div>
            <div><dt><Term k="wavelength">真空波長</Term> λ = c/f</dt><dd data-testid="wavelength">{nm(line.wavelength)} <small>nm</small></dd></div>
          </dl>
          <div className={styles.beside}>{details}</div>
        </section>
      </div>
      <div className={styles.below}>{details}</div>

      <details className={styles.info}>
        <summary>操作方式、科學近似與參考來源</summary>
        <p>開發中版本：科學與教學內容尚未經教師審查。</p>
        <p>操作：在光譜上點選或左右拖曳選譜線；在能階圖上點選或上下拖曳選能階，點左側「全部」換較低能階。觸控板或雙指可縮放光譜，方向鍵逐條移動。</p>
        <p>能量：E<sub>n</sub> = −{BINDING_ENERGY_EV.toFixed(4)} eV / n²，已計入電子與質子的約化質量（R<sub>H</sub> = R<sub>∞</sub> / (1 + m<sub>e</sub>/m<sub>p</sub>)）。原子軌域頁把原子核當成無限重，n = 1 的能量是 −13.606 eV，因此與這裡相差約 0.05%。</p>
        <p>波長：以真空波長為準。空氣中的波長適用於 15 °C、一大氣壓的乾燥空氣，由 NIST 採用的折射率公式換算。</p>
        <p>未計入：精細結構、蘭姆位移、譜線寬度，以及外加電場與磁場的影響。譜線位置與 NIST 觀測值相差約百萬分之十二以內。</p>
        <p>沒有強度：本模型不計算躍遷機率、各能階的原子數與輻射強度，所有譜線畫成相同高度與粗細。顏色是可見光（380–750 nm）的近似顯示；灰白色線代表看不見的光。</p>
        <p>高能階：最多逐條列出 n = {MAX_UPPER}。真實氣體中，這麼高的能階常因碰撞與電場而無法分辨。</p>
        <ul>{REFERENCES.map(([text, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{text}</a></li>)}</ul>
      </details>
      </ExplainRoot>
    </main>
  );
}
