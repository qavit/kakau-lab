// UCM scientific-contract spike (throwaway evidence, not product code). Run: node docs/periodic-motion/ucm-contract-spike.mjs
// UCM task card lists, plus the Model Map equations for the other four models.
import assert from "node:assert/strict";
const close = (a, b, tol = 1e-9, m = "") => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${m} ${a} vs ${b}`);

// ---- UCM: state = {R, omega (signed, rad/s), theta0}; counter-clockwise positive
const ucm = (R, w, th0, t) => {
  const th = th0 + w * t;
  return {
    th,
    r: [R * Math.cos(th), R * Math.sin(th)],
    v: [-R * w * Math.sin(th), R * w * Math.cos(th)],
    a: [-R * w * w * Math.cos(th), -R * w * w * Math.sin(th)],
  };
};
const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
const mag = (u) => Math.hypot(u[0], u[1]);
let n = 0;
for (const R of [0.1, 1, 3.7, 50]) for (const w of [-9, -0.3, 0.001, 0.5, 6.28, 40]) for (const th0 of [0, 1, -2.5]) for (const t of [0, 0.37, 2.9]) {
  const s = ucm(R, w, th0, t);
  close(mag(s.v), Math.abs(w) * R, 1e-12, "v=|w|R");
  close(mag(s.a), w * w * R, 1e-12, "a=w^2R");
  close(mag(s.a), mag(s.v) ** 2 / R, 1e-12, "a=v^2/R");
  assert.ok(Math.abs(dot(s.r, s.v)) < 1e-9 * Math.max(1, R * R * Math.abs(w)), "r.v=0");
  assert.ok(Math.abs(dot(s.v, s.a)) < 1e-9 * Math.max(1, R * R * Math.abs(w) ** 3), "v.a=0");
  // a antiparallel r
  close(s.a[0], -w * w * s.r[0], 1e-12); close(s.a[1], -w * w * s.r[1], 1e-12);
  // period
  const T = (2 * Math.PI) / Math.abs(w); const s2 = ucm(R, w, th0, t + T);
  close(s2.r[0], s.r[0], 1e-6, "T"); close(s2.r[1], s.r[1], 1e-6, "T");
  n++;
}
console.log("UCM identities ok over", n, "states");

// ---- two-instant velocity comparison: dv = v(t2)-v(t1); |dv| = 2 v sin(dtheta/2); direction of dv
// forward finite-difference a_avg = dv/dt -> a as dt->0; relative error is first order (~ w*dt/2)
const R = 2, w = 3, th0 = 0.4, t1 = 0.5;
const s1 = ucm(R, w, th0, t1);
let prevErr = Infinity;
for (const dt of [1, 0.5, 0.25, 0.1, 0.01, 0.001]) {
  const s2 = ucm(R, w, th0, t1 + dt);
  const dv = [s2.v[0] - s1.v[0], s2.v[1] - s1.v[1]];
  close(mag(dv), 2 * R * w * Math.sin((w * dt) / 2), 1e-12, "|dv| chord");
  const aavg = [dv[0] / dt, dv[1] / dt];
  const err = mag([aavg[0] - s1.a[0], aavg[1] - s1.a[1]]) / mag(s1.a);
  assert.ok(err < prevErr, "monotone convergence"); prevErr = err;
  // direction of dv points to the centre of the arc: along -r at the midpoint angle
  const mid = ucm(R, w, th0, t1 + dt / 2);
  const cross = dv[0] * -mid.r[1] + dv[1] * mid.r[0]; // component perpendicular to -r_mid
  assert.ok(Math.abs(cross) < 1e-9 * mag(dv) * R, "dv antiparallel r_mid");
  console.log(`dt=${dt}  rel err of a_avg = ${err.toExponential(2)}`);
}
// degenerate: dt multiple of T -> dv = 0, a_avg=0 (finite difference fails to represent a)
{ const T = 2 * Math.PI / w; const s2 = ucm(R, w, th0, t1 + T); close(mag([s2.v[0]-s1.v[0], s2.v[1]-s1.v[1]]), 0, 1e-9); console.log("dt=T gives dv=0 (aliasing; UI must warn)"); }
// half period: dv = -2v
{ const T = 2 * Math.PI / w; const s2 = ucm(R, w, th0, t1 + T / 2); close(mag([s2.v[0]-s1.v[0], s2.v[1]-s1.v[1]]), 2 * R * w, 1e-9); }

// ---- fixed-speed vs fixed-omega semantics when R changes
const v0 = 6; for (const Rn of [1, 2, 4]) { const wn = v0 / Rn; close(wn * Rn, v0); console.log(`fixed v=${v0}: R=${Rn} -> omega=${wn}, a=${v0*v0/Rn}`); }
for (const Rn of [1, 2, 4]) console.log(`fixed omega=3: R=${Rn} -> v=${3*Rn}, a=${9*Rn}`);

// ---- Model Map spot-checks
const g = 9.80665;
// conical pendulum: tan(th)=v^2/(g r), r = L sin th, T_tension = m g / cos th; omega^2 = g/(L cos th)
{ const L = 1.5, m = 0.2;
  for (const th of [0.05, 0.3, 0.8, 1.2, 1.5]) {
    const w2 = g / (L * Math.cos(th)); const r = L * Math.sin(th); const v = Math.sqrt(w2) * r;
    close(Math.tan(th), v * v / (g * r), 1e-12); close(m * g / Math.cos(th), m * w2 * L, 1e-12, "T=m w^2 L");
  }
  // min omega: omega^2 > g/L (th->0); th->pi/2 requires omega->inf. Given omega<=sqrt(g/L): only th=0 (hanging).
  console.log("conical: omega_min=sqrt(g/L)=", Math.sqrt(g / L).toFixed(4), "rad/s; omega<=that -> no conical solution (hangs)");
}
// disc: static friction required f=m w^2 r  <= mu_s m g  -> r_max = mu g / w^2 ; w_max = sqrt(mu g / r)
{ const mu = 0.4, r = 0.25; const wmax = Math.sqrt(mu * g / r); console.log("disc: omega_max=", wmax.toFixed(3), "f_required at wmax equals f_max (limit), f_required != f_max below"); }
// banked curve (no friction speed): v0^2 = g r tan(th); with friction range
{ const r = 50, th = 0.2, mu = 0.5;
  const vmin = Math.sqrt(g*r*(Math.tan(th)-mu)/(1+mu*Math.tan(th)));  // valid only if tan th > mu, else 0
  const vmaxsq = g*r*(Math.tan(th)+mu)/(1-mu*Math.tan(th));
  const t = Math.tan(th); const vmin_sq = t>=mu ? g*r*(t-mu)/(1+mu*t) : 0;
  console.log("banked: v0=",Math.sqrt(g*r*t).toFixed(2),"vmin=",Math.sqrt(vmin_sq).toFixed(2),"vmax=",Math.sqrt(vmaxsq).toFixed(2), "(mu>=cot th -> vmax unbounded)");
  // friction direction check: at v<v0 friction up-slope, at v>v0 down-slope, v=v0 zero
  const f = (v) => { const m=1; const a=v*v/r; return m*(g*Math.sin(th) - a*Math.cos(th)); }; // + = up-slope friction needed
  assert.ok(f(Math.sqrt(g*r*t)*0.9) > 0 && f(Math.sqrt(g*r*t)*1.1) < 0); close(f(Math.sqrt(g*r*t)), 0, 1e-9);
}
// SHM <-> circular projection: x = A cos(wt+phi); v = -A w sin; a = -w^2 x; E = 1/2 k A^2
{ const A=0.1,k=20,m=0.5,w=Math.sqrt(k/m);
  for (const t of [0,0.13,0.9]) { const th=w*t+0.3; const x=A*Math.cos(th), v=-A*w*Math.sin(th);
    close(0.5*m*v*v+0.5*k*x*x, 0.5*k*A*A, 1e-12); close(-w*w*x, -k/m*x, 1e-12); } }
console.log("ALL SPIKE CHECKS PASSED");
