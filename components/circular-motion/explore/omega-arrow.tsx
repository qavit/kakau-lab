"use client";

import { arcPath, snap } from "./shared";
import { typed } from "./typeset";
import { Q } from "./visual";

/**
 * Angular velocity as an arrow. It starts along the present radius (angle ωt, so it turns at ω) and bends through
 * exactly the angle swept in one second, |ω| rad, in the sense of rotation: the tip is where the radius will be in 1 s.
 */
function OmegaArrowView({ omega, t, r }: { omega: number; t: number; r: number }) {
  const from = omega * t;
  const ra = r * 0.75;
  const size = Math.abs(omega);
  const sense = Math.sign(omega);
  const head = Math.min(r * 0.28, ra * size * 0.8);
  const stem = size - (head * 0.7) / ra;
  const tip = from + sense * size;
  const dir = from + sense * (size - head / (2 * ra)) + (sense * Math.PI) / 2;
  const [tx, ty] = [ra * Math.cos(tip), -ra * Math.sin(tip)];
  const [ux, uy] = [Math.cos(dir), -Math.sin(dir)];
  const [bx, by] = [tx - ux * head, ty - uy * head];
  const triangle = `${snap(tx)},${snap(ty)} ${snap(bx - uy * head * 0.6)},${snap(by + ux * head * 0.6)} ${snap(bx + uy * head * 0.6)},${snap(by - ux * head * 0.6)}`;
  const shaft = (color: string, width: number) => (
    <g fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round">
      <line x1={0} y1={0} x2={snap(ra * Math.cos(from))} y2={snap(-ra * Math.sin(from))} />
      {stem > 0.005 && <path d={arcPath(0, ra, from + Math.min(0, sense * stem), stem)} />}
    </g>
  );
  return (
    <g>
      {size > 0.02 && (
        <g data-testid="omega-arrow" data-sweep={omega.toFixed(2)}>
          {shaft("#7a3d00", r * 0.13)}
          <polygon points={triangle} fill={Q.angle} stroke="#7a3d00" strokeWidth={r * 0.025} strokeLinejoin="round" />
          {shaft(Q.angle, r * 0.08)}
        </g>
      )}
      <text className="ex-svg-label" x={0} y={-r * 0.9} fill={Q.radius} textAnchor="middle">{size > 0.02 ? "ω" : "ω = 0"}</text>
    </g>
  );
}

export const OmegaArrow = typed(OmegaArrowView);
