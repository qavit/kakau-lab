"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { compareInstants, ucmKinematics, ucmPeriod } from "@/lib/science/circularMotion";
import * as M from "@/models/circular-motion";
import type { PaneState } from "./Panes";

const TAU = Math.PI * 2;
const mod = (x: number, m: number) => ((x % m) + m) % m;

export type WsLayers = { v: boolean; a: boolean; arc: boolean; r: boolean };

/** One state for every candidate: the candidates differ in arrangement, never in physics or state. */
export function useWorkspace() {
  const [state, setState] = useState<M.UcmState>(() => M.initialUcmState());
  const [layers, setLayers] = useState<WsLayers>({ v: true, a: true, arc: true, r: true });
  const patch = useCallback((fn: (s: M.UcmState) => M.UcmState) => setState((s) => fn(s)), []);

  useEffect(() => {
    if (!state.playing) return;
    let last = performance.now(); let id = 0;
    const tick = (now: number) => { const sec = Math.min((now - last) / 1000, 0.1); last = now; setState((s) => M.advanceClock(s, sec)); id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [state.playing]);

  const setup = M.setupOf(state);
  const comp = useMemo(() => compareInstants(setup, state.t1, state.dt), [setup.radius, setup.omega, setup.theta0, state.t1, state.dt]); // eslint-disable-line react-hooks/exhaustive-deps
  const period = ucmPeriod(setup);
  const kin = ucmKinematics(setup, state.time);
  const sgn = state.omega < 0 ? -1 : 1;
  const w = Math.abs(state.omega);

  const setDt = useCallback((dt: number) => patch((s) => M.setCompare(s, { dt })), [patch]);
  const pane: PaneState = {
    setup, time: state.time, comp, layers,
    onDt: setDt,
    onT1: (t1) => patch((s) => M.setCompare(s, { t1 })),
    onTheta: (theta) => patch((s) => ({ ...s, theta0: theta - s.omega * s.time })),
    onParticleAngle: (phi) => patch((s) => ({ ...s, theta0: phi - s.omega * s.time })),
    onT1Angle: (phi) => patch((s) => (s.omega === 0 ? s : M.setCompare(s, { t1: mod((s.omega < 0 ? -1 : 1) * (phi - s.theta0), TAU) / Math.abs(s.omega) }))),
    onT2Angle: (phi) => patch((s) => {
      if (s.omega === 0) return s;
      const th1 = s.theta0 + s.omega * s.t1;
      return M.setCompare(s, { dt: mod((s.omega < 0 ? -1 : 1) * (phi - th1), TAU) / Math.abs(s.omega) });
    }),
  };
  void sgn; void w;
  return { state, patch, layers, setLayers, setup, comp, period, kin, pane, setDt };
}
export type Workspace = ReturnType<typeof useWorkspace>;
