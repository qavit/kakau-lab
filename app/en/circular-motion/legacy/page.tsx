import type { Metadata } from "next";
import CircularMotionLab from "@/components/CircularMotionLab";
import "../../../lab-c2.css";
import "../../../circular-motion-c2.css";

// The previous (27bf0c8) layout, kept only for side-by-side comparison until it is retired.
export const metadata: Metadata = { title: "UCM (previous layout) | Kakau Lab", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const params = await searchParams;
  return <CircularMotionLab share={params.s} locale="en" basePath="/circular-motion/legacy" />;
}
