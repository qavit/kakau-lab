"use client";

import { TAU, arcPath, snap } from "./shared";
import { typed } from "./typeset";
import { Q } from "./visual";

/**
 * Angular velocity as a turning disc. The disc (its white gap and hub) turns at ω; the arrow, from a radius, turns
 * through exactly the angle swept in one second, |ω| rad, in the sense of rotation.
 */
function OmegaDiscView({ omega, t, r }: { omega: number; t: number; r: number }) {
  const turned = omega * t;
  const at = (radius: number, a: number) => `${snap(radius * Math.cos(a))} ${snap(-radius * Math.sin(a))}`;
  const gap = Math.PI + turned;
  const ra = r * 0.6;
  const hub = r * 0.17;
  const size = Math.abs(omega);
  const sense = Math.sign(omega);
  const head = Math.min(r * 0.26, ra * size * 0.8);
  const stem = size - (head * 0.7) / ra;
  const tipAngle = sense * size;
  const dir = sense * (size - head / (2 * ra)) + (sense * Math.PI) / 2;
  const [tx, ty] = [ra * Math.cos(tipAngle), -ra * Math.sin(tipAngle)];
  const [ux, uy] = [Math.cos(dir), -Math.sin(dir)];
  const [bx, by] = [tx - ux * head, ty - uy * head];
  const triangle = `${snap(tx)},${snap(ty)} ${snap(bx - uy * head * 0.6)},${snap(by + ux * head * 0.6)} ${snap(bx + uy * head * 0.6)},${snap(by - ux * head * 0.6)}`;
  const shaft = (color: string, width: number) => (
    <g fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round">
      <line x1={0} y1={0} x2={snap(ra)} y2={0} />
      {stem > 0.005 && <path d={arcPath(0, ra, Math.min(0, sense * stem), stem)} />}
    </g>
  );
  return (
    <g>
      <circle cx={0} cy={0} r={r} fill={`${Q.angle}3d`} stroke={Q.radius} strokeWidth={r * 0.025} />
      <path data-testid="disc-gap" d={`M 0 0 L ${at(r, gap - 0.17)} A ${r} ${r} 0 0 0 ${at(r, gap + 0.17)} Z`} fill={Q.radius} />
      {size > 0.02 && (
        <g data-testid="omega-arrow" data-sweep={omega.toFixed(2)}>
          {shaft("#7a3d00", r * 0.13)}
          <polygon points={triangle} fill={Q.angle} stroke="#7a3d00" strokeWidth={r * 0.025} strokeLinejoin="round" />
          {shaft(Q.angle, r * 0.08)}
        </g>
      )}
      <circle cx={0} cy={0} r={hub} fill="#2f3b45" stroke={Q.radius} strokeWidth={r * 0.025} />
      {Array.from({ length: 6 }, (_, k) => {
        const a = turned + (k * TAU) / 6;
        return <circle key={k} cx={snap(hub * 0.6 * Math.cos(a))} cy={snap(-hub * 0.6 * Math.sin(a))} r={hub * 0.14} fill={k === 0 ? Q.radius : Q.guide} />;
      })}
      <text className="ex-svg-label" x={0} y={-r * 0.76} fill={Q.radius} textAnchor="middle">ω</text>
    </g>
  );
}

export const OmegaDisc = typed(OmegaDiscView);
