"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePlayLoop } from "@/components/periodic/TimeBar";
import { DISK } from "@/lib/science/rotatingDisk";
import { advance, createDisk, remember, rewind, type DiskSetup, type DiskState } from "@/models/rotating-disk";

export const STEP_SECONDS = 0.05;

/** The clock around the deterministic model: wall time only decides how many fixed steps are taken. */
export function useDisk(setup: DiskSetup, startPlaying: boolean) {
  const [state, setState] = useState<DiskState>(() => createDisk(setup));
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const past = useRef<DiskState[]>([]);
  useEffect(() => {
    if (!startPlaying || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = requestAnimationFrame(() => setPlaying(true));
    return () => cancelAnimationFrame(id);
  }, [startPlaying]);

  const run = useCallback((count: number) => {
    setState((s) => {
      const moving = s.omega !== s.target || s.omega !== 0 || s.pucks.some((p) => p.state === "slide");
      remember(past.current, s); // one entry per frame or step, a few seconds to walk back
      // A disk at rest with nothing moving still has a clock, but nothing worth recording.
      return moving ? advance(s, count) : { ...s, steps: s.steps + count, alpha: 0 };
    });
  }, []);

  const owed = useRef(0);
  usePlayLoop(playing, (elapsed) => {
    owed.current += (Math.min(0.1, elapsed) * rate) / DISK.dt;
    const count = Math.floor(owed.current);
    owed.current -= count;
    if (count > 0) run(count);
  }, () => setPlaying(false));

  return {
    state, playing, rate, setRate, setPlaying,
    /** A change made by hand. Stepping back goes to before it, so the history is kept. */
    edit: useCallback((change: (s: DiskState) => DiskState) => setState(change), []),
    /** A change that sets the clock back to zero: the history starts again. */
    restartWith: useCallback((change: (s: DiskState) => DiskState) => { past.current = []; setState(change); }, []),
    stepForward: () => { setPlaying(false); run(Math.round(STEP_SECONDS / DISK.dt)); },
    stepBack: () => {
      setPlaying(false);
      setState((s) => rewind(past.current, s, Math.round(STEP_SECONDS / DISK.dt)));
    },
    load: useCallback((next: DiskSetup, play: boolean) => { past.current = []; setState(createDisk(next)); setPlaying(play && !window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []),
  };
}
export type Disk = ReturnType<typeof useDisk>;
