import type { ReactNode } from "react";

/** SVG arrow from (x1,y1) to (x2,y2) in screen coordinates. Returns nothing when shorter than a pixel. */
export default function Arrow({ x1, y1, x2, y2, color, width = 2.5, dash, head = 9, label, labelOffset = 12, labelColor, labelAt = "tip", awayFrom }: {
  x1: number; y1: number; x2: number; y2: number; color: string; width?: number; dash?: string; head?: number; label?: ReactNode; labelOffset?: number; labelColor?: string; labelAt?: "tip" | "mid"; awayFrom?: [number, number];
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
      {label !== undefined && (() => {
        let lx = x2 + ux * labelOffset - uy * 4;
        let ly = y2 + uy * labelOffset + ux * 4 + 4;
        if (labelAt === "mid") {
          // Beside the middle of the shaft, on the side away from `awayFrom`, so it cannot sit on another tip label.
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          let nx = -uy;
          let ny = ux;
          if (awayFrom && (mx - awayFrom[0]) * nx + (my - awayFrom[1]) * ny < 0) { nx = -nx; ny = -ny; }
          lx = mx + nx * labelOffset;
          ly = my + ny * labelOffset + 5;
        }
        return <text x={lx} y={ly} fill={labelColor ?? color} fontSize="15" fontWeight="700" textAnchor="middle" paintOrder="stroke" stroke={UCM_TEXT_HALO} strokeWidth="3">{label}</text>;
      })()}
    </g>
  );
}
const UCM_TEXT_HALO = "#0d2b41";
