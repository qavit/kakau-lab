import type { Metadata } from "next";
import OrbitalLab from "@/components/orbitals/OrbitalLab";
import { socialMetadata } from "@/lib/site-metadata";
import "../../lab-c2.css";

const title = "原子軌域探索器｜Kakau Lab";
const description = "用電子位置的重複取樣，看懂氫原子 1s 到 3d 軌域的形狀、節面與徑向機率分布。";

/** Prototype awaiting science and teaching review: reachable by direct URL only, never indexed. */
export const metadata: Metadata = {
  title,
  description,
  robots: { index: false, follow: false },
  alternates: { canonical: "/chemistry/orbitals" },
  ...socialMetadata({ title, description, locale: "zh_TW" }),
};

export default async function AtomicOrbitalsPage({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const { s } = await searchParams;
  return <OrbitalLab share={s} />;
}
