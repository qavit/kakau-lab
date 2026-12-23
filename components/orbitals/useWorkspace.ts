import { useState, useSyncExternalStore } from "react";

/** Below this width the orbital panel starts closed, so that the 3D view is on the first screen. */
const NARROW = "(max-width: 1023px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export type Panel = "left" | "right";
/** `null`: not chosen yet, follows the screen width. */
type Panels = { left: boolean | null; right: boolean };

/**
 * Which side panels are open. Layout only: it lives apart from the orbital state, so no layout change can
 * reach the samples, the camera or a computation. Focus mode has its own pair, starting closed, and leaving
 * it brings the previous layout back.
 */
export function useWorkspace() {
  const narrow = useSyncExternalStore(subscribe, () => window.matchMedia(NARROW).matches, () => false);
  const [panels, setPanels] = useState<Panels>({ left: null, right: true });
  const [focus, setFocus] = useState<Panels | null>(null);
  const shown = focus ?? panels;
  const left = shown.left ?? !narrow;

  return {
    left,
    right: shown.right,
    focused: focus !== null,
    /** For CSS: "auto" lets a media query decide, so the first paint is right before scripts run. */
    leftAttribute: shown.left === null ? "auto" : left ? "open" : "closed",
    toggle(panel: Panel) {
      const next = { ...shown, [panel]: panel === "left" ? !left : !shown.right };
      if (focus) setFocus(next);
      else setPanels(next);
    },
    setFocused: (focused: boolean) => setFocus(focused ? { left: false, right: false } : null),
  };
}
