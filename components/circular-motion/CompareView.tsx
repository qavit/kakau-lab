import type { InstantComparison } from "@/lib/science/circularMotion";
import Arrow from "./Arrow";
import { UCM_COLORS as C } from "./palette";
import type { UcmCopy } from "./copy";

const SIZE = 280;
const TAIL: [number, number] = [SIZE / 2, SIZE / 2];

/** v(t₁) and v(t₂) moved to a common tail; Δv runs from the tip of v(t₁) to the tip of v(t₂). */
export default function CompareView({ comparison, copy }: { comparison: InstantComparison; copy: UcmCopy }) {
  const speed = Math.hypot(comparison.v1[0], comparison.v1[1]);
  const scale = speed > 0 ? 95 / speed : 0;
  const p = (v: readonly [number, number]): [number, number] => [TAIL[0] + v[0] * scale, TAIL[1] - v[1] * scale];
  const [x1, y1] = p(comparison.v1);
  const [x2, y2] = p(comparison.v2);
  return (
    <svg className="ucm-compare-svg" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={copy.compare.viewLabel}>
      <rect width={SIZE} height={SIZE} fill={C.surface} />
      {speed > 0 && <circle cx={TAIL[0]} cy={TAIL[1]} r={95} fill="none" stroke={C.circle} strokeOpacity="0.4" strokeDasharray="4 4" />}
      <Arrow x1={TAIL[0]} y1={TAIL[1]} x2={x1} y2={y1} color={C.velocity} width={3} label="v₁" />
      <Arrow x1={TAIL[0]} y1={TAIL[1]} x2={x2} y2={y2} color={C.v2} width={3} dash="2 3" label="v₂" />
      <Arrow x1={x1} y1={y1} x2={x2} y2={y2} color={C.dv} width={4} head={11} label="Δv" labelAt="mid" labelOffset={18} awayFrom={TAIL} />
      <circle cx={TAIL[0]} cy={TAIL[1]} r="3.5" fill={C.text} />
    </svg>
  );
}
