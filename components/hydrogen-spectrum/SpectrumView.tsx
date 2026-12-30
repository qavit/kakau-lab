"use client";

import { useId } from "react";
import { niceTicks } from "@/components/hydrogen/spectrum";
import { photonConvert, seriesLimitEnergy, spectralLine, type SpectralLine } from "@/lib/science/hydrogenSpectrum";
import {
  MAX_UPPER, SERIES, fromFraction, lineName, listedUpTo, nearestUpper, pointAt, selectSeries, selectUpper, seriesLines, toFraction, type SpectrumState,
} from "@/models/hydrogen-spectrum";
import { useT } from "@/components/circular-motion/explore/locale";
import { Level } from "./math";
import { HUES, levelKeys, lineColor, placeLabels, regionName, usePointers, useSize, useWheel, type Update } from "./shared";
import styles from "./HydrogenSpectrumLab.module.css";

const ALL = SERIES.map(({ lower }) => seriesLines(lower));
const REGIONS = [["ultraviolet", 0, 380], ["visible", 380, 750], ["infrared", 750, Infinity]] as const;
/** Lines, bands and gradients take their hue from `--photon`, so that greyscale can replace all of them in the stylesheet. */
const photon = (color: string | null) => (color ? { ["--photon" as string]: color } : undefined);
/** Closer than this, lines are drawn as one band. */
export const CROWDED_PX = 2.5;

/* ---- All series at once, on a logarithmic wavelength axis ---- */
const LOG = [Math.log(84), Math.log(8200)] as const;
const overviewX = (nm: number, width: number) => ((Math.log(nm) - LOG[0]) / (LOG[1] - LOG[0])) * width;
const OVERVIEW_TICKS = [[100, "100 nm"], [200, "200"], [400, "400"], [750, "750"], [2000, "2 µm"], [5000, "5 µm"]] as const;

export function Overview({ state, update }: { state: SpectrumState; update: Update }) {
  const [ref, { width, height }] = useSize<SVGSVGElement>();
  const strip = height - 16;
  const pick = (x: number) => {
    let best: SpectralLine = ALL[0][0];
    for (const line of ALL.flat()) if (Math.abs(overviewX(line.wavelength, width) - x) < Math.abs(overviewX(best.wavelength, width) - x)) best = line;
    update((s) => (best.lower === s.lower ? selectUpper(s, best.upper) : selectSeries(s, best.lower, best.upper)));
  };
  const box = [state.window.max, state.window.min].map((e) => overviewX(photonConvert(e), width));
  const boxWidth = Math.max(6, box[1] - box[0]);
  return (
    <svg ref={ref} className={styles.overview} aria-hidden="true" data-testid="overview" onClick={(event) => pick(event.clientX - event.currentTarget.getBoundingClientRect().left)}>
      {width > 0 && <>
        <rect width={width} height={strip} rx={4} className={styles.dark} />
        <rect x={overviewX(380, width)} width={overviewX(750, width) - overviewX(380, width)} height={strip} className={styles.visibleBand} />
        {ALL.flat().map((line) => (
          <line key={`${line.upper}-${line.lower}`} x1={overviewX(line.wavelength, width)} x2={overviewX(line.wavelength, width)} y1={0} y2={strip}
            className={line.lower === state.lower ? styles.ownLine : styles.elseLine} style={photon(lineColor(line.wavelength))} strokeOpacity={line.upper > 12 ? 0.35 : 1} />
        ))}
        <rect x={(box[0] + box[1] - boxWidth) / 2} y={1} width={boxWidth} height={strip - 2} rx={3} className={styles.windowBox} />
        {OVERVIEW_TICKS.map(([nm, text]) => <text key={nm} x={Math.max(22, overviewX(nm, width))} y={height - 3} className={styles.tick}>{text}</text>)}
      </>}
    </svg>
  );
}

/* ---- One series, or part of it ---- */
const TOP = 38, BOTTOM = 38;

export default function SpectrumView({ state, update }: { state: SpectrumState; update: Update }) {
  const [ref, { width, height }] = useSize<SVGSVGElement>();
  const id = useId();
  const tr = useT();
  const { lower, upper, axis, window: view, process } = state;
  const absorption = process === "absorption";
  const xOf = (energy: number) => toFraction(energy, view, axis) * width;
  const visible = (x: number) => x >= -1 && x <= width + 1;
  const selected = spectralLine(upper, lower);
  const limit = seriesLimitEnergy(lower);
  const listed = listedUpTo(state, width, CROWDED_PX);
  const lines = ALL[lower - 1].filter((line) => line.upper <= listed || line.upper === upper);
  // Neighbouring series share this stretch of the infrared, so they are shown too, dimmed.
  const others = ALL.filter((_, i) => i !== lower - 1).flat().filter((line) => line.upper <= 14 && visible(xOf(line.photonEnergy)));

  const pick = (x: number, _y: number, moved: boolean) => {
    if (!moved) {
      const own = Math.abs(xOf(spectralLine(nearestUpper(fromFraction(x / width, view, axis), state), lower).photonEnergy) - x);
      const other = others.map((line) => ({ line, d: Math.abs(xOf(line.photonEnergy) - x) })).sort((a, b) => a.d - b.d)[0];
      if (other && other.d < 7 && other.d < own) return update((s) => selectSeries(s, other.line.lower, other.line.upper));
    }
    update((s) => pointAt(s, fromFraction(Math.min(1, Math.max(0, x / width)), s.window, s.axis)));
  };
  const pointers = usePointers(state, update, pick, true);
  useWheel(ref, update, (x, _y, s) => fromFraction(x / Math.max(1, width), s.window, s.axis));

  const bottom = height - BOTTOM;
  const [left, right] = axis === "wavelength" ? [photonConvert(view.max), photonConvert(view.min)] : [view.max, view.min];
  const ticks = width ? niceTicks(Math.min(left, right), Math.max(left, right), Math.max(3, width / 110)) : [];
  const step = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : 1;
  const decimals = Math.max(0, Math.ceil(-Math.log10(step) - 1e-9));
  const valueDigits = Math.min(4, Math.max(axis === "wavelength" ? 1 : 3, decimals + 1));
  const value = (line: { wavelength: number; photonEnergy: number }) => (axis === "wavelength" ? line.wavelength : line.photonEnergy).toFixed(valueDigits);

  // Photon energy grows to the left; said on the axis, because axes usually grow to the right.
  const unit = axis === "wavelength" ? "nm" : tr("← 增加　eV", "← higher   eV");
  const unitRoom = axis === "wavelength" ? 44 : 100;
  const half = 30;
  const inLabels = (x: number) => Math.min(width - half, Math.max(half, x));
  const labels = [
    { key: "selected", x: xOf(selected.photonEnergy), name: <Level n={upper} />, text: value(selected), kind: styles.labelOn },
    { key: "limit", x: xOf(limit), name: <>{tr("系限", "limit")}</>, text: value({ wavelength: photonConvert(limit), photonEnergy: limit }), kind: styles.labelLimit },
    ...lines.filter((line) => line.upper !== upper).map((line) => ({ key: String(line.upper), x: xOf(line.photonEnergy), name: <Level n={line.upper} />, text: value(line), kind: styles.label })),
  ].filter((label) => visible(label.x)).map((label) => ({ ...label, x: inLabels(label.x) }));
  const shown = placeLabels(labels.map((label) => label.x), axis === "wavelength" && valueDigits < 3 ? 64 : 72);

  const selectedX = xOf(selected.photonEnergy);
  const outside = selectedX < -1 ? "left" : selectedX > width + 1 ? "right" : null;
  const name = lineName(selected) ?? `n = ${upper}`;
  const limitX = Math.min(width, Math.max(0, xOf(limit)));
  // The band starts where the first line that is not drawn would be.
  const bandX = listed < MAX_UPPER ? Math.min(width, Math.max(0, xOf(spectralLine(listed + 1, lower).photonEnergy))) : limitX;
  const stops = Array.from({ length: 49 }, (_, i) => ({ at: i / 48, color: lineColor(photonConvert(fromFraction(i / 48, view, axis))) }));

  return (
    <div className={styles.detail}>
      <svg ref={ref} className={styles.strip} data-testid="spectrum" {...pointers} onKeyDown={(event) => levelKeys(event, state, update)} tabIndex={0} role="slider"
        aria-label={tr("光譜：選取譜線", "Spectrum: choose a line")} aria-orientation="horizontal" aria-valuemin={lower + 1} aria-valuemax={MAX_UPPER} aria-valuenow={upper}
        aria-valuetext={tr(`${name}，n = ${upper} 與 n = ${lower} 之間，真空波長 ${selected.wavelength.toFixed(2)} nm`, `${name}, between n = ${upper} and n = ${lower}, vacuum wavelength ${selected.wavelength.toFixed(2)} nm`)}>
        {width > 0 && <>
          <defs>
            <linearGradient id={`${id}g`}>{stops.map(({ at, color }) => <stop key={at} offset={at} className={styles.stop} style={photon(color)} />)}</linearGradient>
            <pattern id={`${id}h`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line y2="8" className={styles.hatch} /></pattern>
            <clipPath id={`${id}c`}><rect y={TOP} width={width} height={Math.max(0, bottom - TOP)} rx={6} /></clipPath>
          </defs>
          <g clipPath={`url(#${id}c)`}>
            <rect y={TOP} width={width} height={bottom - TOP} className={styles.dark} style={absorption ? { fill: `url(#${id}g)` } : undefined} />
            {absorption && <rect y={TOP} width={limitX} height={bottom - TOP} className={styles.shade} />}
            <rect y={TOP} width={limitX} height={bottom - TOP} fill={`url(#${id}h)`} />
            {others.map((line) => { const x = xOf(line.photonEnergy); return <line key={`${line.lower}-${line.upper}`} x1={x} x2={x} y1={TOP} y2={bottom} className={styles.otherLine} data-absorption={absorption || undefined} />; })}
            {bandX > limitX && <rect x={limitX} width={bandX - limitX} y={TOP} height={bottom - TOP} className={styles.band} style={photon(lineColor(photonConvert(limit)))} data-absorption={absorption || undefined} data-testid="band" />}
            {lines.map((line) => { const x = xOf(line.photonEnergy); return visible(x) && <line key={line.upper} x1={x} x2={x} y1={TOP} y2={bottom} strokeWidth={2} className={styles.line} style={photon(lineColor(line.wavelength))} data-absorption={absorption || undefined} data-line={line.upper} />; })}
            {visible(xOf(limit)) && <line x1={xOf(limit)} x2={xOf(limit)} y1={TOP} y2={bottom} className={styles.limitLine} />}
          </g>
          {!outside && <g className={styles.marker} data-testid="spectrum-marker" data-x={selectedX}>
            <rect x={selectedX - 6} y={TOP - 3} width={12} height={bottom - TOP + 6} rx={4} />
            <path d={`M${selectedX - 9} ${TOP - 3}h18M${selectedX - 9} ${bottom + 3}h18`} className={styles.caps} />
          </g>}
          {labels.map((label, i) => shown.has(i) && (
            <text key={label.key} className={label.kind} x={label.x} y={14}><tspan>{label.name}</tspan><tspan x={label.x} dy={16}>{label.text}</tspan></text>
          ))}
          {ticks.map((tick) => { const x = xOf(axis === "wavelength" ? photonConvert(tick) : tick); return <g key={tick}><line x1={x} x2={x} y1={bottom} y2={bottom + 5} className={styles.tickMark} />{x > 16 && x < width - unitRoom && <text x={x} y={bottom + 18} className={styles.tick}>{tick.toFixed(decimals)}</text>}</g>; })}
          <text x={width} y={bottom + 18} className={styles.unit}>{unit}</text>
          {REGIONS.map(([region, from, to]) => {
            const a = Math.max(0, from === 0 ? 0 : xOf(photonConvert(from))), b = Math.min(width, to === Infinity ? width : xOf(photonConvert(to)));
            return b > a && <g key={region}><line x1={a + 1} x2={b - 1} y1={bottom + 24} y2={bottom + 24} className={styles.regionLine} data-region={region} />{b - a > 64 && <text x={(a + b) / 2} y={height - 1} className={styles.tick} data-region={region}>{regionName(region, tr)}</text>}</g>;
          })}
          {/* Greyscale only: the colour words stand in for the hues. */}
          <g className={styles.hues} data-testid="hues">{HUES.map(({ from, to, zh, en }) => {
            const a = Math.max(0, xOf(photonConvert(from))), b = Math.min(width, xOf(photonConvert(to))), word = tr<string>(zh, en);
            return b - a > word.length * tr(13, 7) + 8 && <g key={from}><line x1={b - 1} x2={b - 1} y1={bottom + 21} y2={bottom + 27} className={styles.tickMark} /><text x={(a + b) / 2} y={height - 1} className={styles.tick}>{word}</text></g>;
          })}</g>
        </>}
      </svg>
      {outside && <button type="button" className={`sx-btn ${styles.offscreen}`} data-side={outside} onClick={() => update((s) => selectUpper(s, s.upper))}>{outside === "left" ? tr(`← 回到 ${name}`, `← Back to ${name}`) : tr(`回到 ${name} →`, `Back to ${name} →`)}</button>}
    </div>
  );
}

