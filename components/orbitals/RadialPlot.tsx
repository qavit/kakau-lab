"use client";

import type { deriveOrbital } from "@/models/orbitals";
import { tickStep } from "./scene";
import styles from "./OrbitalExplorerPoc.module.css";

const W = 560;
const H = 230;
const M = { left: 54, right: 14, top: 26, bottom: 40 };
const BINS = 48;

type Props = { derived: ReturnType<typeof deriveOrbital>; name: string; halfSize: number; positions?: Float32Array };

export default function RadialPlot({ derived, name, halfSize, positions }: Props) {
  const { distribution, distributionPeak, mostProbableRadius, radialNodes } = derived;
  const top = distributionPeak * 1.18;
  const x = (r: number) => M.left + (r / halfSize) * (W - M.left - M.right);
  const y = (value: number) => H - M.bottom - (value / top) * (H - M.top - M.bottom);
  const curve = Array.from({ length: 301 }, (_, i) => (i / 300) * halfSize)
    .map((r, i) => `${i ? "L" : "M"}${x(r).toFixed(1)},${y(distribution(r)).toFixed(1)}`).join("");

  const width = halfSize / BINS;
  const counts = new Array<number>(BINS).fill(0);
  if (positions) {
    for (let i = 0; i < positions.length; i += 3) {
      const bin = Math.floor(Math.hypot(positions[i], positions[i + 1], positions[i + 2]) / width);
      if (bin < BINS) counts[bin] += 1;
    }
  }
  const step = tickStep(halfSize);
  const ticks = Array.from({ length: Math.floor(halfSize / step) + 1 }, (_, i) => i * step);
  const nodeText = radialNodes.length ? `徑向節面在 r = ${radialNodes.map((r) => r.toFixed(2)).join("、")} a₀` : "沒有徑向節面";

  return (
    <svg className={styles.radial} viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`${name} 的徑向機率分布 P(r) = r²R²。最大值在 r = ${mostProbableRadius.toFixed(2)} a₀；${nodeText}。`}>
      {positions && counts.map((count, i) => {
        const value = count / (positions.length / 3) / width;
        return <rect key={i} className={styles.bar} x={x(i * width) + 0.5} width={x(width) - x(0) - 1} y={y(value)} height={Math.max(0, y(0) - y(value))} />;
      })}
      <line className={styles.axis} x1={M.left} x2={W - M.right} y1={y(0)} y2={y(0)} />
      <line className={styles.axis} x1={M.left} x2={M.left} y1={M.top} y2={y(0)} />
      {ticks.map((r) => <text key={r} x={x(r)} y={H - M.bottom + 17} textAnchor="middle">{r}</text>)}
      {[0, distributionPeak].map((value) => <text key={value} x={M.left - 7} y={y(value) + 4} textAnchor="end">{value.toFixed(value ? 3 : 0)}</text>)}
      {radialNodes.filter((r) => r < halfSize).map((r) => <line key={r} className={styles.node} x1={x(r)} x2={x(r)} y1={M.top} y2={y(0)} />)}
      <path className={styles.curve} d={curve} />
      <circle className={styles.peak} cx={x(mostProbableRadius)} cy={y(distributionPeak)} r={4} />
      <text x={(M.left + W - M.right) / 2} y={H - 5} textAnchor="middle">與原子核的距離 r（a₀）</text>
      <text x={8} y={14}>P(r)（a₀⁻¹）</text>
    </svg>
  );
}
