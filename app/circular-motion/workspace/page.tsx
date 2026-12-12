import type { Metadata } from "next";
import CircularMotionWorkspace, { type Variant } from "@/components/CircularMotionWorkspace";
import "../../lab-c2.css";
import "../../circular-motion-ws.css";

export const metadata: Metadata = {
  title: "等速圓周運動｜工作區候選｜Kakau Lab",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const { v } = await searchParams;
  const variant: Variant = v === "b" || v === "c" ? v : "a";
  return <CircularMotionWorkspace locale="zh-TW" variant={variant} />;
}
