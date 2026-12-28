import type { Metadata } from "next";
import { socialMetadata } from "@/lib/site-metadata";
import SpringOscillatorLab from "@/components/SpringOscillatorLab";
import "../../lab-c2.css";
import "../../spring-oscillator.css";

const title = "Horizontal Spring Oscillator | Kakau Lab";
const description = "Pull or throw a block on a spring and watch it write its own displacement record.";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: true },
  alternates: {
    canonical: "/en/spring-oscillator",
    languages: { "zh-TW": "/spring-oscillator", en: "/en/spring-oscillator", "x-default": "/spring-oscillator" },
  },
  ...socialMetadata({ title, description, locale: "en_US" }),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const params = await searchParams;
  return <SpringOscillatorLab share={params.s} locale="en" />;
}
