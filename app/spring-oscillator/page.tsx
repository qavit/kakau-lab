import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import SpringOscillatorLab from "@/components/SpringOscillatorLab";
import "../lab-c2.css";
import "../spring-oscillator.css";

const title = "水平彈簧振子｜Kakau Lab";
const description = "拉一拉、甩一下彈簧上的滑塊，看它自己畫出位移紀錄。";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/spring-oscillator",
    languages: { "zh-TW": "/spring-oscillator", en: "/en/spring-oscillator", "x-default": "/spring-oscillator" },
  },
  ...socialMetadata({ title, description, locale: "zh_TW" }),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const params = await searchParams;
  return <SpringOscillatorLab share={params.s} locale="zh-TW" />;
}
