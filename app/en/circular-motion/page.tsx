import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import CircularMotionWorkspace from "@/components/CircularMotionWorkspace";
import "../../lab-c2.css";
import "../../circular-motion-ws.css";
import "../../circular-motion/explore/explore.css";
import LensExplorer from "@/components/circular-motion/explore/LensExplorer";

export const metadata: Metadata = {
  title: "Uniform Circular Motion | Kakau Lab",
  description: "Constant speed, yet an acceleration: see the position, velocity and acceleration vectors together with the change in velocity between two instants.",
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/en/circular-motion",
    languages: { "zh-TW": "/circular-motion", en: "/en/circular-motion", "x-default": "/circular-motion" },
  },
  ...socialMetadata({ title: "Uniform Circular Motion | Kakau Lab", description: "Why constant speed still means an acceleration", locale: "en_US" }),
};

export default async function EnglishCircularMotionPage({ searchParams }: { searchParams: Promise<{ s?: string | string[]; view?: string | string[] }> }) {
  const params = await searchParams;
  // A shared setup (`s`) has always opened the analysis workspace, and still does.
  if (params.s === undefined && params.view !== "advanced") return <LensExplorer formal locale="en" />;
  return <CircularMotionWorkspace share={params.s} locale="en" exploreHref="/en/circular-motion" />;
}
