import type { Metadata } from "next";
import HydrogenSpectrumLab from "@/components/hydrogen-spectrum/HydrogenSpectrumLab";
import { socialMetadata } from "@/lib/site-metadata";
import "../../../lab-c2.css";
import "../../../spring-oscillator.css";

const title = "Hydrogen Spectrum Explorer | Kakau Lab";
const description = "Choose a spectral line to see its transition, or a level to see its line, and zoom in on lines crowding towards the series limit.";

export const metadata: Metadata = {
  title,
  description,
  // Prototype: reachable by direct URL only, never indexed.
  robots: { index: false, follow: false },
  alternates: {
    canonical: "/en/chemistry/hydrogen-spectrum",
    languages: { "zh-TW": "/chemistry/hydrogen-spectrum", en: "/en/chemistry/hydrogen-spectrum", "x-default": "/chemistry/hydrogen-spectrum" },
  },
  ...socialMetadata({ title, description, locale: "en_US" }),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const { s } = await searchParams;
  return <HydrogenSpectrumLab share={s} locale="en" />;
}
