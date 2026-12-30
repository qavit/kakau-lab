import type { Metadata } from "next";
import RaceExplorer from "@/components/circular-motion/explore/RaceExplorer";
import "../../../lab-c2.css";
import "../explore.css";

export const metadata: Metadata = { title: "兩個一起跑（原型）｜Kakau Lab", robots: { index: false, follow: false } };

export default function Page() {
  return <RaceExplorer />;
}
