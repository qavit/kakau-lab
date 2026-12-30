import { initialUcmState, DEFAULT_LAYERS } from "@/models/circular-motion";
import { encodeUcmShare } from "@/models/circular-motion-serialization";

/** The analysis workspace on the same circle: the existing share format, so no second state format exists. */
export function advancedHref({ radius, omega }: { radius: number; omega: number }, locale: "zh-TW" | "en" = "zh-TW") {
  const base = locale === "en" ? "/en/circular-motion" : "/circular-motion";
  try {
    return `${base}?view=advanced&s=${encodeURIComponent(encodeUcmShare({ ...initialUcmState(), radius, omega }, DEFAULT_LAYERS))}`;
  } catch {
    return `${base}?view=advanced`; // outside what a share link can describe: open with its defaults
  }
}
