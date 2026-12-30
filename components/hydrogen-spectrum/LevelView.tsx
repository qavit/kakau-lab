"use client";

import { useId } from "react";
import { energyOf, spectralLine } from "@/lib/science/hydrogenSpectrum";
import { MAX_LOWER, MAX_UPPER, listedUpTo, magnification, pointAt, selectSeries, selectUpper, type SpectrumState } from "@/models/hydrogen-spectrum";
import { CROWDED_PX } from "./SpectrumView";
import { useT } from "@/components/circular-motion/explore/locale";
import { Level } from "./math";
import { levelKeys, lineColor, placeLabels, signed, usePointers, useSize, useWheel, type Update } from "./shared";
import styles from "./HydrogenSpectrumLab.module.css";

const LEVELS = Array.from({ length: MAX_UPPER }, (_, i) => i + 1);
const HEAD = 24, FOOT = 14, LABEL = 48;

export default function LevelView({ state, update }: { state: SpectrumState; update: Update }) {
  const [ref, { width, height }] = useSize<SVGSVGElement>();
  const id = useId();
  const tr = useT();
  const { lower, upper, window: view, process } = state;
  const narrow = width < 520;
  const ground = energyOf(lower);
  const top = HEAD, base = height - FOOT;

  /* The whole atom, to the same rules but its own scale: shows which part the main diagram is. */
  const gauge = { x: narrow ? 8 : 18, width: narrow ? 22 : 34 };
  const gaugeY = (energy: number) => top + (energy / energyOf(1)) * (base - top);
  const left = gauge.x + gauge.width + LABEL + (narrow ? 8 : 22);

  /* The same stretch of energy the spectrum shows, once it is zoomed in. */
  const zoomed = magnification(state) > 1.25;
  const lens = { width: zoomed ? (narrow ? Math.max(96, width * 0.27) : width * 0.3) : 0 };
  const lensLeft = width - lens.width - (narrow ? 40 : 126);
  const right = zoomed ? lensLeft - (narrow ? 18 : 48) : width - (narrow ? 52 : 74);
  const y = (energy: number) => top + (energy / ground) * (base - top);
  const lensY = (energy: number) => top + ((ground + view.max - energy) / (view.max - view.min)) * (base - top);
  const lensEnergy = (at: number) => ground + view.max - ((at - top) / (base - top)) * (view.max - view.min);
  const inLens = (energy: number) => energy >= ground + view.min && energy <= ground + view.max;

  const slot = narrow ? 24 : 44;
  // One arrow for each line the spectrum draws (both figures are about as wide), as far as there is room.
  const slots = Math.max(1, Math.min(listedUpTo(state, width, CROWDED_PX) - lower, narrow ? 8 : 12, Math.floor((right - left - 8) / slot)));
  const arrows = Array.from({ length: slots }, (_, i) => lower + 1 + i);
  const selectedFits = upper <= lower + slots;
  const more = lower + slots < MAX_UPPER;
  if (!selectedFits) arrows[slots - 1] = upper;
  const arrowX = (i: number) => left + ((i + 0.5) * (right - left)) / slots;

  const nearest = (energy: number) => {
    // E = −B/n², so n follows directly; the two whole numbers around it are compared in energy.
    if (energy >= energyOf(MAX_UPPER)) return MAX_UPPER;
    const n = Math.max(lower + 1, Math.floor(Math.sqrt(energyOf(1) / energy)));
    return n < MAX_UPPER && Math.abs(energyOf(n + 1) - energy) < Math.abs(energyOf(n) - energy) ? n + 1 : n;
  };
  const pick = (x: number, at: number, moved: boolean) => {
    if (x < gauge.x + gauge.width + 10) {
      if (moved) return;
      const next = LEVELS.slice(0, MAX_LOWER).reduce((best, n) => (Math.abs(gaugeY(energyOf(n)) - at) < Math.abs(gaugeY(energyOf(best)) - at) ? n : best));
      return update((s) => (next === s.lower ? s : selectSeries(s, next)));
    }
    if (zoomed && x > (right + lensLeft) / 2) return update((s) => ({ ...pointAt({ ...s, axis: "energy" }, Math.min(view.max, Math.max(view.min, lensEnergy(at) - ground))), axis: s.axis }));
    const arrow = arrows.findIndex((n, i) => Math.abs(arrowX(i) - x) < slot * 0.36 && at > y(energyOf(n)) + 8);
    if (!moved && arrow >= 0) return update((s) => selectUpper(s, arrows[arrow]));
    update((s) => selectUpper(s, nearest(((at - top) / (base - top)) * ground)));
  };
  const pointers = usePointers(state, update, pick, false);
  useWheel(ref, update, (_x, at, s) => (zoomed ? lensEnergy(at) : ((at - top) / Math.max(1, base - top)) * energyOf(s.lower)) - energyOf(s.lower));

  const order = [lower, upper, ...LEVELS.filter((n) => n > lower && n !== upper)];
  const labels = placeLabels([y(0) - 2, ...order.map((n) => y(energyOf(n)))], 16);
  const lensLevels = [upper, ...LEVELS.filter((n) => n > lower && n !== upper)].filter((n) => inLens(energyOf(n)));
  const lensLabels = placeLabels(lensLevels.map((n) => lensY(energyOf(n))), 16);
  const zeroInLens = Math.max(top, Math.min(base, lensY(0)));
  const gaugeLabels = placeLabels(LEVELS.slice(0, MAX_LOWER).map((n) => gaugeY(energyOf(n))), 15);
  const digits = (n: number) => (n > 9 ? 4 : 3);
  const levelClass = (n: number) => (n === upper || n === lower ? styles.levelOn : styles.level);

  return (
    <svg ref={ref} className={styles.levels} data-testid="levels" {...pointers} onKeyDown={(event) => levelKeys(event, state, update)} tabIndex={0} role="slider"
      aria-label={tr("能階圖：選取較高的能階", "Level diagram: choose the higher level")} aria-orientation="vertical" aria-valuemin={lower + 1} aria-valuemax={MAX_UPPER} aria-valuenow={upper}
      aria-valuetext={tr(`n = ${upper}，能量 ${signed(energyOf(upper), digits(upper))} eV；較低能階 n = ${lower}`, `n = ${upper}, energy ${signed(energyOf(upper), digits(upper))} eV; lower level n = ${lower}`)}>
      {width > 0 && <>
        <defs><pattern id={`${id}h`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line y2="8" className={styles.hatchLight} /></pattern></defs>

        <g data-testid="gauge">
          <rect x={gauge.x - 4} y={gaugeY(0) - 3} width={gauge.width + 8} height={gaugeY(ground) - gaugeY(0) + 6} rx={4} className={styles.gaugeBox} />
          {LEVELS.slice(0, 12).map((n) => <line key={n} x1={gauge.x} x2={gauge.x + gauge.width} y1={gaugeY(energyOf(n))} y2={gaugeY(energyOf(n))} className={levelClass(n)} />)}
          {LEVELS.slice(0, MAX_LOWER).map((n, i) => gaugeLabels.has(i) && n < 3 && <text key={n} x={gauge.x + gauge.width / 2} y={gaugeY(energyOf(n)) - 5} className={n === lower ? styles.gaugeOn : styles.tick}><tspan className="sx-sym">n</tspan>={n}</text>)}
          <text x={gauge.x + gauge.width / 2} y={12} className={styles.tick}>{tr("全部", "All")}</text>
        </g>

        <rect x={left} y={2} width={right - left} height={top - 2} fill={`url(#${id}h)`} />
        <text x={(left + right) / 2} y={16} className={styles.continuum}>{right - left < 210 ? tr("游離", "Free") : tr("游離：電子脫離原子，能量連續", narrow ? "Ionised: any energy" : "Ionised: electron free, any energy")}</text>
        <line x1={left} x2={right} y1={y(0)} y2={y(0)} className={styles.zero} />
        {order.map((n) => <line key={n} x1={left} x2={right} y1={y(energyOf(n))} y2={y(energyOf(n))} className={levelClass(n)} data-level={n} />)}
        {labels.has(0) && <text x={left - 6} y={y(0) + 2} className={styles.levelLimit}><tspan className="sx-sym">n</tspan> → ∞</text>}
        {!zoomed && <text x={right + 6} y={y(0) + 2} className={styles.energy}>0 eV</text>}
        {order.map((n, i) => labels.has(i + 1) && <g key={n}>
          <text x={left - 6} y={y(energyOf(n)) + 4.5} className={n === upper || n === lower ? styles.levelNameOn : styles.levelName}><Level n={n} /></text>
          {!zoomed && <text x={right + 6} y={y(energyOf(n)) + 4.5} className={styles.energy}>{signed(energyOf(n), digits(n))}</text>}
        </g>)}

        {zoomed && <g data-testid="lens">
          <path d={`M${right} ${Math.max(top, y(ground + view.max))}L${lensLeft} ${top}V${base}L${right} ${y(ground + view.min)}Z`} className={styles.lensLink} />
          <rect x={lensLeft} y={top} width={lens.width} height={base - top} className={styles.lens} />
          {zeroInLens > top && <rect x={lensLeft} y={top} width={lens.width} height={zeroInLens - top} fill={`url(#${id}h)`} />}
          {inLens(0) && <><line x1={lensLeft} x2={lensLeft + lens.width} y1={zeroInLens} y2={zeroInLens} className={styles.zero} /></>}
          {inLens(energyOf(MAX_UPPER)) && <rect x={lensLeft} y={zeroInLens} width={lens.width} height={Math.max(0, lensY(energyOf(MAX_UPPER)) - zeroInLens)} className={styles.lensRest} />}
          {lensLevels.map((n, i) => <g key={n}>
            <line x1={lensLeft} x2={lensLeft + lens.width} y1={lensY(energyOf(n))} y2={lensY(energyOf(n))} className={levelClass(n)} />
            {lensLabels.has(i) && <text x={lensLeft + lens.width + 5} y={lensY(energyOf(n)) + 4.5} className={n === upper ? styles.lensNameOn : styles.lensName}>{narrow ? n : <><Level n={n} />{`　${signed(energyOf(n), 4)}`}</>}</text>}
          </g>)}
          <text x={lensLeft + lens.width / 2} y={14} className={styles.tick}>{tr("放大", "zoom")} ×{magnification(state).toFixed(magnification(state) < 10 ? 1 : 0)}</text>
        </g>}

        {arrows.map((n, i) => {
          const on = n === upper;
          const x = arrowX(i), high = y(energyOf(n)), low = y(ground);
          const [from, to] = process === "emission" ? [high, low - 2] : [low, high + 1];
          const head = Math.min(on ? 11 : 7, Math.abs(to - from)), way = Math.sign(to - from);
          const color = lineColor(spectralLine(n, lower).wavelength);
          return (
            <g key={n} className={on ? styles.arrowOn : styles.arrow} style={color ? { ["--photon" as string]: color } : undefined} data-arrow={n} data-on={on || undefined}>
              {on && <line x1={x} x2={x} y1={high} y2={low} className={styles.arrowHalo} />}
              <line x1={x} x2={x} y1={from} y2={to - way * head * 0.8} />
              <path d={`M${x} ${to}l${head * 0.55} ${-way * head}h${-head * 1.1}Z`} />
            </g>
          );
        })}
        {more && <text x={selectedFits || slots < 2 ? (arrowX(slots - 1) + right) / 2 : (arrowX(slots - 2) + arrowX(slots - 1)) / 2} y={(y(ground) + y(0)) / 2} className={styles.continuum}>⋯</text>}
      </>}
    </svg>
  );
}
