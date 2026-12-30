import type { Metadata } from "next";
import HydrogenSpectrumLab from "@/components/hydrogen-spectrum/HydrogenSpectrumLab";
import { socialMetadata } from "@/lib/site-metadata";
import "../../lab-c2.css";
import "../../spring-oscillator.css";

const title = "氫原子光譜探索器｜Kakau Lab";
const description = "光譜與能階圖雙向連動：選一條譜線看躍遷，或選一個能階看譜線，並放大觀察譜線向系限聚集。";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: false },
  alternates: {
    canonical: "/chemistry/hydrogen-spectrum",
    languages: { "zh-TW": "/chemistry/hydrogen-spectrum", en: "/en/chemistry/hydrogen-spectrum", "x-default": "/chemistry/hydrogen-spectrum" },
  },
  ...socialMetadata({ title, description, locale: "zh_TW" }),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const { s } = await searchParams;
  return <HydrogenSpectrumLab share={s} locale="zh-TW" />;
}
