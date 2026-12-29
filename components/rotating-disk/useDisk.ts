"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePlayLoop } from "@/components/periodic/TimeBar";
import { DISK } from "@/lib/science/rotatingDisk";
import { advance, createDisk, type DiskSetup, type DiskState } from "@/models/rotating-disk";

const HISTORY = 400; // one entry per frame or step, a few seconds to walk back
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
      if (past.current[past.current.length - 1] !== s) { past.current.push(s); if (past.current.length > HISTORY) past.current.shift(); }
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
    /** A change made by hand: not part of time, so the history starts again. */
    edit: useCallback((change: (s: DiskState) => DiskState) => { past.current = []; setState(change); }, []),
    stepForward: () => { setPlaying(false); run(Math.round(STEP_SECONDS / DISK.dt)); },
    stepBack: () => {
      setPlaying(false);
      setState((s) => {
        const want = s.steps - Math.round(STEP_SECONDS / DISK.dt);
        let found = s;
        while (past.current.length && found.steps > want) found = past.current.pop()!;
        return found;
      });
    },
    load: useCallback((next: DiskSetup, play: boolean) => { past.current = []; setState(createDisk(next)); setPlaying(play && !window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []),
  };
}
export type Disk = ReturnType<typeof useDisk>;
