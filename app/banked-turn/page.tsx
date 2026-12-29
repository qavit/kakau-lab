import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import BankedTurnLab from "@/components/BankedTurnLab";
import "../lab-c2.css";
import "../spring-oscillator.css";
import "../banked-turn.css";

const title = "傾斜彎道｜Kakau Lab";
const description = "改變彎道的半徑、傾角與車速，看正向力與摩擦力怎麼合起來讓車轉彎。";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/banked-turn",
    languages: { "zh-TW": "/banked-turn", en: "/en/banked-turn", "x-default": "/banked-turn" },
  },
  ...socialMetadata({ title, description, locale: "zh_TW" }),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const params = await searchParams;
  return <BankedTurnLab share={params.s} locale="zh-TW" />;
}
