import { useEffect, useRef, useState } from "react";
import { computeOrbital, type OrbitalRequest, type OrbitalResult } from "./compute";

type Answer = { key: string; result: OrbitalResult; source: "worker" | "main" };

/**
 * Runs the request in a worker and returns the newest answer. A busy worker is terminated when a newer
 * request arrives, so fast switching never queues stale work. Falls back to the main thread when a
 * worker cannot start.
 */
export function useOrbitalResult(request: OrbitalRequest) {
  const key = JSON.stringify(request);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    const parsed = JSON.parse(key) as OrbitalRequest;
    let current = true;
    const onMainThread = () => {
      if (current) setAnswer({ key, result: computeOrbital(parsed), source: "main" });
    };
    if (busyRef.current) {
      workerRef.current?.terminate();
      workerRef.current = null;
      busyRef.current = false;
    }
    let fallback = 0;
    try {
      const worker = (workerRef.current ??= new Worker(new URL("./orbital.worker.ts", import.meta.url), { type: "module" }));
      worker.onmessage = ({ data }: MessageEvent<Omit<Answer, "source">>) => {
        busyRef.current = false;
        if (current && data.key === key) setAnswer({ ...data, source: "worker" });
      };
      worker.onerror = () => {
        busyRef.current = false;
        workerRef.current = null;
        worker.terminate();
        onMainThread();
      };
      busyRef.current = true;
      worker.postMessage({ key, request: parsed });
    } catch {
      fallback = window.setTimeout(onMainThread);
    }
    return () => {
      current = false;
      window.clearTimeout(fallback);
    };
  }, [key]);

  useEffect(() => () => {
    workerRef.current?.terminate();
    workerRef.current = null;
    busyRef.current = false;
  }, []);

  return { answer, pending: answer?.key !== key };
}
