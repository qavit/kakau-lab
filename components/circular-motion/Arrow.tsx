import type { ReactNode } from "react";

/** SVG arrow from (x1,y1) to (x2,y2) in screen coordinates. Returns nothing when shorter than a pixel. */
export default function Arrow({ x1, y1, x2, y2, color, width = 2.5, dash, head = 9, label, labelOffset = 12, labelColor }: {
  x1: number; y1: number; x2: number; y2: number; color: string; width?: number; dash?: string; head?: number; label?: ReactNode; labelOffset?: number; labelColor?: string;
}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy);
  if (length < 1) return null;
  const ux = dx / length;
  const uy = dy / length;
  const h = Math.min(head, length * 0.6);
  const bx = x2 - ux * h;
  const by = y2 - uy * h;
  const hw = h * 0.45;
  return (
    <g>
      <line x1={x1} y1={y1} x2={bx} y2={by} stroke={color} strokeWidth={width} strokeDasharray={dash} strokeLinecap="round" />
      <polygon points={`${x2},${y2} ${bx - uy * hw},${by + ux * hw} ${bx + uy * hw},${by - ux * hw}`} fill={color} />
      {label !== undefined && <text x={x2 + ux * labelOffset - uy * 4} y={y2 + uy * labelOffset + ux * 4 + 4} fill={labelColor ?? color} fontSize="15" fontWeight="700" textAnchor="middle" paintOrder="stroke" stroke={UCM_TEXT_HALO} strokeWidth="3">{label}</text>}
    </g>
  );
}
const UCM_TEXT_HALO = "#0d2b41";
