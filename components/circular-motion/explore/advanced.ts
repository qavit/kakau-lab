import { initialUcmState, DEFAULT_LAYERS } from "@/models/circular-motion";
import { encodeUcmShare } from "@/models/circular-motion-serialization";

/** The analysis workspace on the same circle: the existing share format, so no second state format exists. */
export function advancedHref({ radius, omega }: { radius: number; omega: number }) {
  try {
    return `/circular-motion?view=advanced&s=${encodeURIComponent(encodeUcmShare({ ...initialUcmState(), radius, omega }, DEFAULT_LAYERS))}`;
  } catch {
    return "/circular-motion?view=advanced"; // outside what a share link can describe: open with its defaults
  }
}
