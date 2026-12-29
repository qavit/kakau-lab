import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import RotatingDiskLab from "@/components/RotatingDiskLab";
import "../lab-c2.css";
import "../spring-oscillator.css";
import "../rotating-disk.css";

const title = "旋轉圓盤｜Kakau Lab";
const description = "撥動轉盤、擺上圓片，看靜摩擦力什麼時候留不住它們。";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/rotating-disk",
    languages: { "zh-TW": "/rotating-disk", en: "/en/rotating-disk", "x-default": "/rotating-disk" },
  },
  ...socialMetadata({ title, description, locale: "zh_TW" }),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const params = await searchParams;
  return <RotatingDiskLab share={params.s} locale="zh-TW" />;
}
