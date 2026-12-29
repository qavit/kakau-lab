import type { Metadata } from "next";
import LensExplorer from "@/components/circular-motion/explore/LensExplorer";
import "../../../lab-c2.css";
import "../explore.css";

export const metadata: Metadata = { title: "一顆球，五種看法（原型）｜Kakau Lab", robots: { index: false, follow: false } };

export default function Page() {
  return <LensExplorer />;
}
