import { useEffect, useRef } from "react";

/** Calls `onSamples` with whole numbers of new samples at `rate` per second while `running`. */
export function useAccumulation(running: boolean, rate: number, onSamples: (count: number) => void) {
  const callback = useRef(onSamples);
  useEffect(() => { callback.current = onSamples; }, [onSamples]);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let previous: number | null = null;
    let owed = 0;
    const step = (now: number) => {
      // A hidden tab gets no frames; do not take minutes of samples at once when it returns.
      if (previous !== null) owed += (rate * Math.min(now - previous, 100)) / 1000;
      previous = now;
      const whole = Math.floor(owed);
      if (whole > 0) {
        owed -= whole;
        callback.current(whole);
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running, rate]);
}
