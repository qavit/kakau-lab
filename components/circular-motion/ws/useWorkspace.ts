"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { compareInstants, dtForT2Angle, nearestTimeAtAngle, ucmKinematics, ucmPeriod } from "@/lib/science/circularMotion";
import * as M from "@/models/circular-motion";
import type { Marker, PaneState } from "./Panes";

export type WsLayers = { v: boolean; a: boolean; arc: boolean; r: boolean };

/** One state for every candidate: the candidates differ in arrangement, never in physics or state. */
export function useWorkspace() {
  const [state, setState] = useState<M.UcmState>(() => M.initialUcmState());
  const [layers, setLayers] = useState<WsLayers>({ v: true, a: true, arc: true, r: true });
  // Selection shared by both panes: a marker hovered or focused in one space is emphasised in the other. Hover wins.
  const [sel, setSel] = useState<{ focus: Marker | null; hover: Marker | null }>({ focus: null, hover: null });
  const onSelect = useCallback((marker: Marker, kind: "focus" | "hover", on: boolean) => {
    setSel((cur) => (on ? (cur[kind] === marker ? cur : { ...cur, [kind]: marker }) : cur[kind] === marker ? { ...cur, [kind]: null } : cur));
  }, []);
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
    active: sel.hover ?? sel.focus, onSelect,
    setup, time: state.time, comp, layers,
    onDt: setDt,
    onT1: (t1) => patch((s) => M.setCompare(s, { t1 })),
    onTheta: (theta) => patch((s) => ({ ...s, theta0: theta - s.omega * s.time })),
    onParticleAngle: (phi) => patch((s) => ({ ...s, theta0: phi - s.omega * s.time })),
    // The nearest solution keeps the turn count: pressing a handle must not move it, and a drag may pass one full turn.
    onT1Angle: (phi) => patch((s) => {
      const p = ucmPeriod(M.setupOf(s)); const t = nearestTimeAtAngle(M.setupOf(s), s.t1, phi);
      return t === null || p === null ? s : M.setCompare(s, { t1: M.foldIntoRange(t, p, 0, M.UCM_TIME_MAX) });
    }),
    onT2Angle: (phi) => patch((s) => {
      const p = ucmPeriod(M.setupOf(s)); const dt = dtForT2Angle(M.setupOf(s), s.t1, phi, s.dt);
      return dt === null || p === null ? s : M.setCompare(s, { dt: M.foldIntoRange(dt, p, M.UCM_DT.min, M.UCM_DT.max) });
    }),
  };
  void sgn; void w;
  return { state, patch, layers, setLayers, setup, comp, period, kin, pane, setDt };
}
export type Workspace = ReturnType<typeof useWorkspace>;
