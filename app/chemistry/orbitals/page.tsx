import type { Metadata } from "next";
import OrbitalLab from "@/components/orbitals/OrbitalLab";
import "../../lab-c2.css";

/** Awaiting science and teaching review: noindex and absent from the registry, catalog and sitemap. */
export const metadata: Metadata = {
  title: "原子軌域探索器｜Kakau Lab",
  description: "用電子位置的重複取樣，看懂氫原子 1s 到 3d 軌域的形狀、節面與徑向機率分布。",
  robots: { index: false, follow: false },
};

export default function AtomicOrbitalsPage() {
  return <OrbitalLab />;
}
