"use client";

// Ported from UCM (feat/circular-motion-ucm, b48f8df + working tree of 2026-12-29):
// components/circular-motion/explore/locale.tsx. Keep behaviour in step; see docs/audits.
import { createContext, useContext } from "react";
import type { Locale } from "@/lib/i18n";

/* The explorer's wording sits beside what it names, as a pair: a changed sentence shows its translation missing in the
 * same line. Science and state stay free of language. */
export const LocaleCtx = createContext<Locale>("zh-TW");
export const useLocale = () => useContext(LocaleCtx);
export type Pick = <T>(zh: T, en: T) => T;
const zhPick: Pick = (zh) => zh;
const enPick: Pick = (_, en) => en;
export const useT = (): Pick => (useLocale() === "en" ? enPick : zhPick);
