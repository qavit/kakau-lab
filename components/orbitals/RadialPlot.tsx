"use client";

import type { RadialHistogram } from "@/lib/science/orbitals/histogram";
import type { deriveOrbital } from "@/models/orbitals";
import { distributionTop, tickStep } from "./scale";
import styles from "./OrbitalLab.module.css";

const W = 400;
const H = 236;
const M = { left: 48, right: 10, top: 26, bottom: 42 };

type Props = { derived: ReturnType<typeof deriveOrbital>; name: string; halfSize: number; theory: boolean; histogram: RadialHistogram | null };

export default function RadialPlot({ derived, name, halfSize, theory, histogram }: Props) {
  const { distribution, distributionPeak, mostProbableRadius, radialNodes } = derived;
  const top = distributionTop(distributionPeak, histogram ? Math.max(...histogram.density) : 0);
  const x = (r: number) => M.left + (r / halfSize) * (W - M.left - M.right);
  const y = (value: number) => H - M.bottom - (value / top) * (H - M.top - M.bottom);
  const curve = Array.from({ length: 301 }, (_, i) => (i / 300) * halfSize)
    .map((r, i) => `${i ? "L" : "M"}${x(r).toFixed(1)},${y(distribution(r)).toFixed(1)}`).join("");
  const step = tickStep(halfSize);
  const ticks = Array.from({ length: Math.floor(halfSize / step) + 1 }, (_, i) => i * step);
  const nodeText = radialNodes.length ? `徑向節面在 r = ${radialNodes.map((r) => r.toFixed(2)).join("、")} a₀` : "沒有徑向節面";

  return (
    <svg className={styles.radial} viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`${name} 的徑向機率分布。${theory ? `理論曲線的最大值在 r = ${mostProbableRadius.toFixed(2)} a₀；${nodeText}。` : "理論曲線已隱藏。"}`}>
      {histogram && Array.from(histogram.density, (value, i) => (
        <rect key={i} className={styles.bar} x={x(i * histogram.width) + 0.5} width={x(histogram.width) - x(0) - 1} y={y(value)} height={y(0) - y(value)} />
      ))}
      <line className={styles.axis} x1={M.left} x2={W - M.right} y1={y(0)} y2={y(0)} />
      <line className={styles.axis} x1={M.left} x2={M.left} y1={M.top} y2={y(0)} />
      {ticks.map((r) => <text key={r} x={x(r)} y={H - M.bottom + 19} textAnchor="middle">{r}</text>)}
      {[0, top / 2, top].map((value) => <text key={value} x={M.left - 7} y={y(value) + 5} textAnchor="end">{value ? value.toPrecision(2) : "0"}</text>)}
      {theory && (
        <>
          {radialNodes.filter((r) => r < halfSize).map((r) => <line key={r} className={styles.node} x1={x(r)} x2={x(r)} y1={M.top} y2={y(0)} />)}
          <path className={styles.curve} d={curve} />
          <circle className={styles.peak} cx={x(mostProbableRadius)} cy={y(distributionPeak)} r={4} />
        </>
      )}
      <text x={(M.left + W - M.right) / 2} y={H - 5} textAnchor="middle">與原子核的距離 r（a₀）</text>
      <text x={8} y={14}>P(r)（a₀⁻¹）</text>
    </svg>
  );
}
