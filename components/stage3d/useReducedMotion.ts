"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (notify: () => void) => {
  const q = window.matchMedia(QUERY);
  q.addEventListener("change", notify);
  return () => q.removeEventListener("change", notify);
};
export const useReducedMotion = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
