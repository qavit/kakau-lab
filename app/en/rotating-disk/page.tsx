import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import RotatingDiskLab from "@/components/RotatingDiskLab";
import "../../lab-c2.css";
import "../../spring-oscillator.css";
import "../../rotating-disk.css";

const title = "Rotating Disk | Kakau Lab";
const description = "Flick a turntable, place pucks and see when static friction can no longer hold them.";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/en/rotating-disk",
    languages: { "zh-TW": "/rotating-disk", en: "/en/rotating-disk", "x-default": "/rotating-disk" },
  },
  ...socialMetadata({ title, description, locale: "en_US" }),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const params = await searchParams;
  return <RotatingDiskLab share={params.s} locale="en" />;
}
