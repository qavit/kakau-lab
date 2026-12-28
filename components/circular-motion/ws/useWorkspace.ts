"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { compareInstants, dtForT2Angle, nearestTimeAtAngle, ucmKinematics, ucmPeriod } from "@/lib/science/circularMotion";
import * as M from "@/models/circular-motion";
import * as L from "@/models/circular-motion-learning";
import { decodeUcmShare, type UcmShareInput } from "@/models/circular-motion-serialization";
import type { Marker, PaneState } from "./Panes";

/** The one state behind every view: both spaces, the enlarged view, the phone inset and the guided task read it. */
export function useWorkspace(share: UcmShareInput) {
  const initial = useMemo(() => decodeUcmShare(share), [share]);
  const [state, setState] = useState<M.UcmState>(initial.state);
  const [layers, setLayers] = useState<M.UcmLayers>(initial.layers);
  const [session, setSession] = useState<L.UcmSession | null>(null);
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

  // Whatever changed Δt (button, slider, either handle, keyboard), the guided task records it while observing.
  const [seenDt, setSeenDt] = useState(state.dt);
  if (seenDt !== state.dt) { setSeenDt(state.dt); if (session) setSession(L.observeCompare(session, state.dt)); }

  const evidence = L.evidencePolicy(session);
  const setup = M.setupOf(state);
  const comp = useMemo(() => compareInstants(setup, state.t1, state.dt), [setup.radius, setup.omega, setup.theta0, state.t1, state.dt]); // eslint-disable-line react-hooks/exhaustive-deps
  const period = ucmPeriod(setup);
  const kin = ucmKinematics(setup, state.time);

  const startTask = useCallback(() => {
    setSession(L.newSession());
    setState(L.activityState());
    setLayers({ ...M.DEFAULT_LAYERS });
  }, []);
  const leaveTask = useCallback(() => { setSession(null); setState((s) => M.resetExperiment(s)); }, []);

  const setDt = useCallback((dt: number) => patch((s) => M.setCompare(s, { dt })), [patch]);
  const pane: PaneState = {
    active: sel.hover ?? sel.focus, onSelect,
    setup, time: state.time, comp, layers,
    showAcceleration: evidence.showAcceleration, showComparison: evidence.allowComparison,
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
  return { state, patch, layers, setLayers, session, setSession, evidence, startTask, leaveTask, shareError: initial.error, setup, comp, period, kin, pane, setDt };
}
export type Workspace = ReturnType<typeof useWorkspace>;
