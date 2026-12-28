import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import SpringLab from "@/components/SpringLab";
import "../lab-c2.css";
import "../spring.css";

const title = "水平彈簧振子｜Kakau Lab";
const description = "拉一拉、甩一下彈簧上的滑塊，看它自己畫出位移紀錄。";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/spring",
    languages: { "zh-TW": "/spring", en: "/en/spring", "x-default": "/spring" },
  },
  ...socialMetadata({ title, description, locale: "zh_TW" }),
};

export default function Page() {
  return <SpringLab locale="zh-TW" />;
}
