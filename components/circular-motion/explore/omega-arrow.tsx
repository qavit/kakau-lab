"use client";

import { arcPath, snap } from "./shared";
import { typed } from "./typeset";
import { Q } from "./visual";

/**
 * Angular velocity as an arrow ahead of the particle: it starts on the particle's radius (angle ωt, so it turns at ω)
 * and bends through exactly the angle swept in one second, |ω| rad, in the sense of rotation. Its tip is where the
 * radius will be in 1 s. `r` is the orbit radius.
 */
function OmegaArrowView({ omega, t, r }: { omega: number; t: number; r: number }) {
  const from = omega * t;
  const ra = r * 0.68;
  const size = Math.abs(omega);
  const sense = Math.sign(omega);
  if (size <= 0.02) return <text className="ex-svg-label" x={0} y={-ra} fill={Q.omega} textAnchor="middle">ω = 0</text>;
  const head = Math.min(r * 0.18, ra * size * 0.8);
  const stem = size - (head * 0.7) / ra;
  const tip = from + sense * size;
  const dir = from + sense * (size - head / (2 * ra)) + (sense * Math.PI) / 2;
  const [tx, ty] = [ra * Math.cos(tip), -ra * Math.sin(tip)];
  const [ux, uy] = [Math.cos(dir), -Math.sin(dir)];
  const [bx, by] = [tx - ux * head, ty - uy * head];
  const triangle = `${snap(tx)},${snap(ty)} ${snap(bx - uy * head * 0.6)},${snap(by + ux * head * 0.6)} ${snap(bx + uy * head * 0.6)},${snap(by - ux * head * 0.6)}`;
  const path = arcPath(0, ra, from + Math.min(0, sense * stem), Math.max(0.001, stem));
  const mid = from + (sense * size) / 2;
  return (
    <g>
      <g data-q="w" data-testid="omega-arrow" data-sweep={omega.toFixed(2)}>
        <path d={path} fill="none" stroke="#6b5200" strokeWidth={r * 0.085} strokeLinecap="round" />
        <polygon points={triangle} fill={Q.omega} stroke="#6b5200" strokeWidth={r * 0.018} strokeLinejoin="round" />
        <path d={path} fill="none" stroke={Q.omega} strokeWidth={r * 0.055} strokeLinecap="round" />
      </g>
      <text className="ex-svg-label" x={snap((ra - r * 0.14) * Math.cos(mid))} y={snap(-(ra - r * 0.14) * Math.sin(mid) + r * 0.04)} fill={Q.omega} textAnchor="middle">ω</text>
    </g>
  );
}

export const OmegaArrow = typed(OmegaArrowView);
