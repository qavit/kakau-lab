import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import CircularMotionWorkspace from "@/components/CircularMotionWorkspace";
import "../lab-c2.css";
import "../circular-motion-ws.css";
import "./explore/explore.css";
import LensExplorer from "@/components/circular-motion/explore/LensExplorer";

export const metadata: Metadata = {
  title: "等速圓周運動｜Kakau Lab",
  description: "速率不變卻有加速度：把位置、速度、加速度向量與兩個時刻的速度差放在一起看。",
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/circular-motion",
    languages: { "zh-TW": "/circular-motion", en: "/en/circular-motion", "x-default": "/circular-motion" },
  },
  ...socialMetadata({ title: "等速圓周運動｜Kakau Lab", description: "速率不變為什麼有加速度", locale: "zh_TW" }),
};

export default async function CircularMotionPage({ searchParams }: { searchParams: Promise<{ s?: string | string[]; view?: string | string[] }> }) {
  const params = await searchParams;
  // A shared setup (`s`) has always opened the analysis workspace, and still does.
  if (params.s === undefined && params.view !== "advanced") return <LensExplorer formal />;
  return <CircularMotionWorkspace share={params.s} locale="zh-TW" exploreHref="/circular-motion" />;
}
