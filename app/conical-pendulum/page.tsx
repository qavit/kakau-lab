import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import ConicalPendulumLab from "@/components/ConicalPendulumLab";
import "../lab-c2.css";
import "../spring-oscillator.css";
import "../conical-pendulum.css";

const title = "圓錐擺｜Kakau Lab";
const description = "把擺球拉開一個角度，看繩子、半徑和轉一圈的時間怎麼一起改變。";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/conical-pendulum",
    languages: { "zh-TW": "/conical-pendulum", en: "/en/conical-pendulum", "x-default": "/conical-pendulum" },
  },
  ...socialMetadata({ title, description, locale: "zh_TW" }),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const params = await searchParams;
  return <ConicalPendulumLab share={params.s} locale="zh-TW" />;
}
