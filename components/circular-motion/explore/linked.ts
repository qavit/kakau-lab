"use client";

import { useEffect } from "react";

/**
 * Formula ↔ figure ↔ control: anything marked `data-q` lights up everything else with the same mark. Pointing or
 * focusing does it; on a touch screen a tap keeps it until something else is tapped. The mark is written on the page
 * root and styled in CSS, so no component re-renders.
 */
export function useLinkedHighlight() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".ex");
    if (!root) return;
    let sticky: string | null = null;
    const q = (e: Event) => (e.target as Element | null)?.closest?.("[data-q]")?.getAttribute("data-q") ?? null;
    const show = (name: string | null) => (name ? root.setAttribute("data-hl", name) : root.removeAttribute("data-hl"));
    const over = (e: PointerEvent) => { if (e.pointerType === "mouse") show(q(e) ?? sticky); };
    const focus = (e: FocusEvent) => show(q(e) ?? sticky);
    const blur = () => show(sticky);
    const tap = (e: PointerEvent) => { if (e.pointerType !== "mouse") { sticky = q(e); show(sticky); } };
    root.addEventListener("pointerover", over);
    root.addEventListener("focusin", focus);
    root.addEventListener("focusout", blur);
    root.addEventListener("pointerdown", tap);
    return () => {
      root.removeEventListener("pointerover", over);
      root.removeEventListener("focusin", focus);
      root.removeEventListener("focusout", blur);
      root.removeEventListener("pointerdown", tap);
      show(null);
    };
  }, []);
}
