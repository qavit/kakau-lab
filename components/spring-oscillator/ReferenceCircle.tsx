import { amplitude, angularFrequency, phaseConstant } from "@/lib/science/springOscillator";
import type { Experiment, Oscillator } from "@/models/spring-oscillator";
import { BLOCK, DASH, Glyph, pxPerMetre } from "./shared";
import { ROW_HEIGHT, Y } from "./SpringStage";

const PAD = 14;

/** Radius (m) and angle of each oscillator's reference circle. A block held by the hand previews the release from rest. */
function phasor(o: Oscillator, t: number) {
  const piece = o.pieces[o.pieces.length - 1];
  if (piece.kind === "held") {
    const x = piece.points[piece.points.length - 1].x;
    return { A: Math.abs(x), angle: x < 0 ? Math.PI : 0 };
  }
  const phi = phaseConstant(piece, piece);
  return phi === null ? { A: 0, angle: 0 } : { A: amplitude(piece, piece), angle: angularFrequency(piece) * (t - piece.t0) + phi };
}

export const circleHeight = (width: number, experiment: Experiment) =>
  2 * (Math.max(...experiment.oscillators.map((o) => phasor(o, experiment.t).A)) * pxPerMetre(width) + PAD);

/** True circles of radius A on the scale of the tracks, so that each point stands exactly below its block. */
export default function ReferenceCircle({ top, width, experiment }: { top: number; width: number; experiment: Experiment }) {
  const cx = width / 2, cy = top + circleHeight(width, experiment) / 2;
  return (
    <g className="spring-circle" data-testid="reference-circle">
      <line className="axis" x1={cx} x2={cx} y1={top} y2={2 * cy - top} />
      <line className="axis" x1={10} x2={width - 10} y1={cy} y2={cy} />
      {experiment.oscillators.map((o, i) => {
        const { A, angle } = phasor(o, experiment.t);
        if (A === 0) return null;
        const r = A * pxPerMetre(width);
        const x = cx + r * Math.cos(angle), y = cy - r * Math.sin(angle);
        return (
          <g key={o.id}>
            <circle className="rim" cx={cx} cy={cy} r={r} strokeDasharray={DASH[o.id]} />
            <line className="radius" x1={cx} x2={x} y1={cy} y2={y} strokeDasharray={DASH[o.id]} />
            <line className="projection" x1={x} x2={x} y1={i * ROW_HEIGHT + Y + BLOCK / 2} y2={y} />
            <Glyph id={o.id} x={x} y={y} size={6} />
          </g>
        );
      })}
    </g>
  );
}
