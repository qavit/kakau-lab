import type { Metadata } from "next";
import CircularMotionWorkspace, { type Variant } from "@/components/CircularMotionWorkspace";
import "../../../lab-c2.css";
import "../../../circular-motion-ws.css";

export const metadata: Metadata = {
  title: "Uniform Circular Motion | workspace candidates | Kakau Lab",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const { v } = await searchParams;
  const variant: Variant = v === "b" || v === "c" ? v : "a";
  return <CircularMotionWorkspace locale="en" variant={variant} />;
}
